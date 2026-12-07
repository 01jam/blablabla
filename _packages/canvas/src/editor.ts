import {
  ancestorsOf,
  currentPage,
  flexLayoutOf,
  isFlex,
  parseLength,
  relativeTo,
  resolve,
  type GroupNode,
  type Page,
  type ProjectStore,
  type ResolvedNode,
  type SceneNode,
  type Transform,
} from "@csuite/document";
import { Application, Container } from "pixi.js";
import { Camera } from "./camera";
import { boundsOf, corners, hitTest, intersects, rectFromPoints, toLocal, toWorld, type Point, type Rect } from "./geometry";
import { CROSS_CURSOR, DUPLICATE_CURSOR, GRAB_CURSOR, GRABBING_CURSOR } from "./cursors";
import { cursorFor, handleAt } from "./handles";
import { resizedMany, rotatedMany, selectionBox } from "./selection";
import { Overlay } from "./overlay";
import { Scene } from "./scene";
import { FONT_FAMILY, fontSizeOf, loadFont, measured } from "./text";
import { createNode, DEFAULT_SIZE, lineThrough, moved, resized, rotated, spanned, withFixedSize, type Tool } from "./transforms";

/** Pixel dello schermo entro cui un click prende un nodo. */
const HIT_TOLERANCE = 4;
/** Sotto questa distanza in pixel un trascinamento conta come click. */
const DRAG_THRESHOLD = 3;
/** Delta massimo della rotella per un evento di zoom: e^(0.2) ≈ +22% a scatto. */
const MAX_ZOOM_DELTA = 20;
/** Passo della griglia a puntini, in unità del mondo. */
const GRID_STEP = 20;
/** Sotto questo passo in pixel i puntini si diradano, raddoppiando il passo. */
const MIN_GRID_SCREEN_STEP = 12;
/** Oltre, la texture di un testo grande diventerebbe enorme. */
const MAX_TEXT_RESOLUTION = 8;

type Gesture =
  | { kind: "none" }
  | { kind: "pan"; last: Point }
  | {
      kind: "create";
      id: string;
      start: Point;
      startScreen: Point;
      dragged: boolean;
    }
  /** Con `duplicate` (Alt) al primo spostamento vero si muovono copie degli originali, che restano dove sono. */
  | { kind: "move"; start: Point; startScreen: Point; originals: ResolvedNode[]; duplicate: boolean }
  | { kind: "reorder"; id: string; parent: GroupNode }
  | { kind: "marquee"; start: Point; base: string[] }
  | { kind: "resize"; original: ResolvedNode; hx: -1 | 0 | 1; hy: -1 | 0 | 1 }
  | { kind: "rotate"; original: ResolvedNode; start: Point }
  | { kind: "endpoint"; original: ResolvedNode; end: "start" | "end" }
  | {
      kind: "resizeMany";
      originals: ResolvedNode[];
      hx: -1 | 0 | 1;
      hy: -1 | 0 | 1;
    }
  | { kind: "rotateMany"; originals: ResolvedNode[]; start: Point };

export interface EditorOptions {
  /** L'editor torna da solo allo strumento di selezione dopo aver creato un nodo. */
  onToolChange: (tool: Tool) => void;
}

/**
 * Il canvas: monta Pixi dentro `host`, disegna il progetto dello store e traduce
 * puntatore, rotella e tastiera in modifiche dello store.
 */
export class Editor {
  private app = new Application();
  private camera = new Camera();
  private world = new Container();
  private scene = new Scene();
  private overlay = new Overlay();
  private tool: Tool = "select";
  private gesture: Gesture = { kind: "none" };
  private hovered: string | null = null;
  private marquee: Rect | null = null;
  private spaceDown = false;
  /** Alt premuto: trascinare un elemento lo duplica, e il cursore lo dice. */
  private altDown = false;
  private lastScreen: Point | null = null;
  private textEditor: { id: string; element: HTMLTextAreaElement } | null = null;
  private ready = false;
  private destroyed = false;
  private disposers: (() => void)[] = [];
  private cache: { nodes: SceneNode[]; resolved: ResolvedNode[] } | null = null;

  constructor(
    private host: HTMLElement,
    private store: ProjectStore,
    private options: EditorOptions,
  ) {}

  async init(): Promise<void> {
    await loadFont();
    await this.app.init({
      resizeTo: this.host,
      // Trasparente: sotto si vede lo sfondo dell'app.
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio || 1,
    });
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    this.ready = true;
    this.host.appendChild(this.app.canvas);
    this.world.addChild(this.scene.root);
    this.app.stage.addChild(this.world, this.overlay.graphics);

    const canvas = this.app.canvas;
    this.listen(canvas, "pointerdown", this.onPointerDown);
    this.listen(canvas, "pointermove", this.onPointerMove);
    this.listen(canvas, "pointerup", this.onPointerUp);
    this.listen(canvas, "pointerleave", () => this.setHovered(null));
    this.listen(canvas, "dblclick", this.onDoubleClick);
    this.listen(canvas, "wheel", this.onWheel, { passive: false });
    this.listen(window, "keydown", this.onKey);
    this.listen(window, "keyup", this.onKey);
    // Lasciando la finestra (Alt+Tab) il keyup di Alt non arriva.
    this.listen(window, "blur", () => this.setAltDown(false));
    this.disposers.push(this.store.subscribe(() => this.render()));
    this.render();
  }

  destroy(): void {
    this.destroyed = true;
    if (!this.ready) return;
    this.textEditor?.element.remove();
    this.disposers.forEach((dispose) => dispose());
    this.app.destroy(true, { children: true });
  }

  setTool(tool: Tool): void {
    this.tool = tool;
    this.setHovered(null);
    this.updateCursor();
  }

  private listen<K extends keyof HTMLElementEventMap>(
    target: HTMLElement | Window,
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ): void {
    const listener = handler as EventListener;
    target.addEventListener(type, listener, options);
    this.disposers.push(() => target.removeEventListener(type, listener, options));
  }

  private render(): void {
    if (!this.ready) return;
    const state = this.store.getState();
    const { selection, hovered } = state;
    const page = currentPage(state);
    const { zoom } = this.camera;
    const resolved = this.resolved();
    this.scene.sync(page.nodes);
    this.scene.setTextResolution((window.devicePixelRatio || 1) * Math.min(Math.max(zoom, 1), MAX_TEXT_RESOLUTION));
    this.world.position.set(-this.camera.x * zoom, -this.camera.y * zoom);
    this.world.scale.set(zoom);
    this.drawPage(page);
    this.overlay.draw(this.camera, {
      selected: resolved.filter((r) => selection.includes(r.node.id)).map((r) => r.world),
      hovered: resolved.find((r) => r.node.id === (this.hovered ?? hovered) && !r.hidden)?.world ?? null,
      marquee: this.marquee,
    });
    if (this.textEditor) this.placeTextEditor();
  }

  /**
   * Sfondo e griglia della pagina, sul contenitore sotto il canvas trasparente:
   * la griglia è un gradiente CSS ripetuto, allineato ai multipli del passo nel
   * mondo, che non costa nulla da ridisegnare a ogni movimento della vista.
   */
  private drawPage(page: Page): void {
    const { style } = this.host;
    style.backgroundColor = page.background ?? "";
    if (!page.grid.visible) {
      style.backgroundImage = "";
      return;
    }
    const { x, y, zoom } = this.camera;
    let step = GRID_STEP * zoom;
    while (step < MIN_GRID_SCREEN_STEP) step *= 2;
    // Il gradiente mette il puntino al centro della cella: la si sposta di mezzo passo.
    style.backgroundImage = `radial-gradient(circle, ${page.grid.color} 1px, transparent 1.5px)`;
    style.backgroundSize = `${step}px ${step}px`;
    style.backgroundPosition = `${-x * zoom - step / 2}px ${-y * zoom - step / 2}px`;
  }

  /** I nodi con le coordinate del mondo, ricalcolati solo quando il progetto cambia. */
  private resolved(): ResolvedNode[] {
    const { nodes } = currentPage(this.store.getState());
    if (this.cache?.nodes !== nodes) this.cache = { nodes, resolved: resolve({ nodes }) };
    return this.cache.resolved;
  }

  private resolvedOf(id: string): ResolvedNode | undefined {
    return this.resolved().find((r) => r.node.id === id);
  }

  /** Nodi selezionati che le maniglie di una selezione multipla trasformano: i non bloccati. */
  private transformable(): ResolvedNode[] {
    const { selection } = this.store.getState();
    return selection.length > 1 ? this.resolved().filter((r) => selection.includes(r.node.id) && !r.locked) : [];
  }

  /** Riporta nodi espressi nel mondo nelle coordinate del loro gruppo e li salva. */
  private commit(entries: { world: SceneNode; parentTransform: Transform }[]): void {
    this.store.replace(
      entries.map(({ world, parentTransform }) => ({
        ...world,
        ...relativeTo(parentTransform, world),
      })),
    );
  }

  /** Il nodo più in alto sotto il punto, fra quelli visibili e non bloccati. */
  private hitAt(world: Point): ResolvedNode | undefined {
    const resolved = this.resolved();
    const tolerance = HIT_TOLERANCE / this.camera.zoom;
    for (let i = resolved.length - 1; i >= 0; i--) {
      const r = resolved[i];
      if (!r.hidden && !r.locked && hitTest(r.world, world, tolerance)) return r;
    }
    return undefined;
  }

  /**
   * Cosa seleziona un click sul nodo `hit`: il suo antenato di livello più alto,
   * a meno di essere già dentro un gruppo (perché vi è selezionato qualcosa): lì
   * si selezionano i figli. Con `deep` il nodo stesso.
   */
  private targetOf(hit: ResolvedNode, deep: boolean): string {
    if (deep) return hit.node.id;
    const { nodes } = currentPage(this.store.getState());
    const chain = [...(ancestorsOf(nodes, hit.node.id) ?? []).map((a) => a.id), hit.node.id];
    const entered = new Set(this.store.getState().selection.flatMap((id) => (ancestorsOf(nodes, id) ?? []).map((a) => a.id)));
    let depth = 0;
    while (depth < chain.length - 1 && entered.has(chain[depth])) depth++;
    return chain[depth];
  }

  // --- puntatore -----------------------------------------------------------

  private screenPoint(event: MouseEvent): Point {
    const box = this.app.canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  private onPointerDown = (event: PointerEvent): void => {
    // Senza, il mousedown toglierebbe il focus al campo del testo appena aperto.
    event.preventDefault();
    if (this.textEditor) this.textEditor.element.blur();
    const screen = this.screenPoint(event);
    const world = this.camera.toWorld(screen);
    const panning = event.button === 1 || (event.button === 0 && (this.spaceDown || this.tool === "hand"));
    if (!panning && event.button !== 0) return;
    this.app.canvas.setPointerCapture(event.pointerId);
    // Quello che il gesto cambia, fino al rilascio, si annulla in un passo solo.
    this.store.beginGesture();

    if (panning) {
      this.gesture = { kind: "pan", last: screen };
      this.app.canvas.style.cursor = GRABBING_CURSOR;
      return;
    }
    switch (this.tool) {
      case "rectangle":
      case "ellipse":
      case "line": {
        const node = createNode(this.tool, world, currentPage(this.store.getState()));
        this.store.add(node);
        this.gesture = {
          kind: "create",
          id: node.id,
          start: world,
          startScreen: screen,
          dragged: false,
        };
        return;
      }
      case "text": {
        const node = createNode("text", world, currentPage(this.store.getState()));
        this.store.add(node);
        this.options.onToolChange("select");
        this.startTextEdit(node.id);
        return;
      }
      case "select":
        this.selectDown(screen, world, event.shiftKey, event.ctrlKey || event.metaKey, event.altKey);
        return;
      case "hand":
        return;
      default: {
        const exhaustive: never = this.tool;
        return exhaustive;
      }
    }
  };

  private selectDown(screen: Point, world: Point, shift: boolean, deep: boolean, alt: boolean): void {
    const { selection } = this.store.getState();
    const single = selection.length === 1 ? this.resolvedOf(selection[0]) : undefined;
    const many = this.transformable();
    const manyHandle = many.length > 1 ? handleAt(selectionBox(many.map((r) => r.world)), this.camera, screen) : null;
    if (manyHandle?.kind === "resize") {
      this.gesture = {
        kind: "resizeMany",
        originals: many,
        hx: manyHandle.hx,
        hy: manyHandle.hy,
      };
      return;
    }
    if (manyHandle?.kind === "rotate") {
      this.gesture = { kind: "rotateMany", originals: many, start: world };
      return;
    }
    const handle = single && !single.locked ? handleAt(single.world, this.camera, screen) : null;
    if (single && handle) {
      switch (handle.kind) {
        case "resize":
          this.gesture = {
            kind: "resize",
            original: single,
            hx: handle.hx,
            hy: handle.hy,
          };
          return;
        case "rotate":
          this.gesture = { kind: "rotate", original: single, start: world };
          return;
        case "endpoint":
          this.gesture = {
            kind: "endpoint",
            original: single,
            end: handle.end,
          };
          return;
        default: {
          const exhaustive: never = handle;
          return exhaustive;
        }
      }
    }

    const hit = this.hitAt(world);
    if (hit) {
      const id = this.targetOf(hit, deep);
      let next = selection;
      if (shift) next = selection.includes(id) ? selection.filter((other) => other !== id) : [...selection, id];
      else if (!selection.includes(id)) next = [id];
      this.store.select(next);
      const moving = this.resolved().filter((r) => next.includes(r.node.id) && !r.locked);
      // Dentro un gruppo flex la posizione la decide il layout: trascinare riordina.
      const inFlex = (r: ResolvedNode) => !!r.parent && isFlex(r.parent);
      const flexParent = moving.length === 1 && inFlex(moving[0]) ? moving[0].parent : null;
      this.gesture = flexParent
        ? { kind: "reorder", id: moving[0].node.id, parent: flexParent }
        : { kind: "move", start: world, startScreen: screen, originals: moving.filter((r) => !inFlex(r)), duplicate: alt };
      return;
    }
    const base = shift ? selection : [];
    this.store.select(base);
    this.gesture = { kind: "marquee", start: world, base };
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.lastScreen = this.screenPoint(event);
    this.altDown = event.altKey;
    this.drag(this.lastScreen, event.shiftKey);
  };

  /** Applica il gesto in corso al puntatore in `screen`; Shift vincola le proporzioni, o la rotazione a passi di 45°. */
  private drag(screen: Point, shift: boolean): void {
    const world = this.camera.toWorld(screen);
    const gesture = this.gesture;
    switch (gesture.kind) {
      case "none":
        this.hover(screen, world);
        return;
      case "pan":
        this.camera.panBy(screen.x - gesture.last.x, screen.y - gesture.last.y);
        gesture.last = screen;
        this.render();
        return;
      case "create": {
        const node = this.store.getNode(gesture.id);
        if (!node) return;
        gesture.dragged ||= Math.hypot(screen.x - gesture.startScreen.x, screen.y - gesture.startScreen.y) > DRAG_THRESHOLD;
        if (gesture.dragged) this.store.replace([spanned(node, gesture.start, world, shift)]);
        return;
      }
      case "move": {
        if (gesture.duplicate) {
          if (Math.hypot(screen.x - gesture.startScreen.x, screen.y - gesture.startScreen.y) <= DRAG_THRESHOLD) return;
          const copies = new Set(this.store.duplicate(gesture.originals.map((r) => r.node.id)));
          gesture.originals = this.resolved().filter((r) => copies.has(r.node.id));
          gesture.duplicate = false;
        }
        const dx = world.x - gesture.start.x;
        const dy = world.y - gesture.start.y;
        this.commit(
          gesture.originals.map((r) => ({
            world: moved(r.world, dx, dy),
            parentTransform: r.parentTransform,
          })),
        );
        return;
      }
      case "reorder":
        this.reorder(gesture.id, gesture.parent, world);
        return;
      case "marquee": {
        this.marquee = rectFromPoints(gesture.start, world);
        const marquee = this.marquee;
        // Il rettangolo prende i nodi di primo livello, come un click.
        const inside = this.resolved()
          .filter((r) => r.depth === 0 && !r.hidden && !r.locked && intersects(boundsOf(corners(r.world)), marquee))
          .map((r) => r.node.id);
        this.store.select([...new Set([...gesture.base, ...inside])]);
        return;
      }
      case "resize": {
        const { original, hx, hy } = gesture;
        let next = resized(original.world, hx, hy, world, shift);
        if (next.type === "group") next = withFixedSize(next, hx, hy);
        this.commit([{ world: next, parentTransform: original.parentTransform }]);
        return;
      }
      case "rotate":
        this.commit([
          {
            world: rotated(gesture.original.world, gesture.start, world, shift),
            parentTransform: gesture.original.parentTransform,
          },
        ]);
        return;
      case "resizeMany": {
        const next = resizedMany(
          gesture.originals.map((r) => r.world),
          gesture.hx,
          gesture.hy,
          world,
          shift,
        );
        this.commit(
          gesture.originals.map((r, i) => ({
            world: next[i],
            parentTransform: r.parentTransform,
          })),
        );
        return;
      }
      case "rotateMany": {
        const next = rotatedMany(
          gesture.originals.map((r) => r.world),
          gesture.start,
          world,
          shift,
        );
        this.commit(
          gesture.originals.map((r, i) => ({
            world: next[i],
            parentTransform: r.parentTransform,
          })),
        );
        return;
      }
      case "endpoint": {
        const { world: line, parentTransform } = gesture.original;
        if (line.type !== "line") return;
        const start = { x: line.x, y: line.y };
        const end = toWorld(line, { x: line.width, y: 0 });
        const next = gesture.end === "start" ? lineThrough(line, world, end) : lineThrough(line, start, world);
        this.commit([{ world: next, parentTransform }]);
        return;
      }
      default: {
        const exhaustive: never = gesture;
        return exhaustive;
      }
    }
  }

  private onPointerUp = (event: PointerEvent): void => {
    const gesture = this.gesture;
    this.gesture = { kind: "none" };
    if (this.app.canvas.hasPointerCapture(event.pointerId)) this.app.canvas.releasePointerCapture(event.pointerId);
    if (gesture.kind === "create") {
      const node = this.store.getNode(gesture.id);
      if (node && !gesture.dragged) {
        const { start } = gesture;
        const corner = {
          x: start.x + DEFAULT_SIZE,
          y: node.type === "line" ? start.y : start.y + DEFAULT_SIZE,
        };
        this.store.replace([spanned(node, start, corner)]);
      }
      this.options.onToolChange("select");
    }
    if (gesture.kind === "marquee") {
      this.marquee = null;
      this.render();
    }
    this.store.endGesture();
    this.updateCursor(this.screenPoint(event));
  };

  private hover(screen: Point, world: Point): void {
    if (this.tool !== "select") return;
    const hit = this.hitAt(world);
    this.setHovered(hit ? this.targetOf(hit, false) : null);
    this.updateCursor(screen);
  }

  private setHovered(id: string | null): void {
    if (id === this.hovered) return;
    this.hovered = id;
    this.render();
  }

  private updateCursor(screen?: Point): void {
    if (!this.ready) return;
    const canvas = this.app.canvas;
    if (this.spaceDown || this.tool === "hand") {
      canvas.style.cursor = GRAB_CURSOR;
    } else if (this.tool !== "select") {
      canvas.style.cursor = CROSS_CURSOR;
    } else {
      const { selection } = this.store.getState();
      const single = selection.length === 1 ? this.resolvedOf(selection[0]) : undefined;
      const many = this.transformable();
      const target = many.length > 1 ? selectionBox(many.map((r) => r.world)) : single && !single.locked ? single.world : null;
      const handle = target && screen ? handleAt(target, this.camera, screen) : null;
      canvas.style.cursor = !handle && this.altDown && this.hovered ? DUPLICATE_CURSOR : cursorFor(handle);
    }
  }

  private setAltDown(down: boolean): void {
    if (down === this.altDown) return;
    this.altDown = down;
    // Durante un gesto il cursore resta quello con cui è cominciato.
    if (this.gesture.kind === "none") this.updateCursor(this.lastScreen ?? undefined);
  }

  private onDoubleClick = (event: MouseEvent): void => {
    if (this.tool !== "select") return;
    const hit = this.hitAt(this.camera.toWorld(this.screenPoint(event)));
    if (!hit) return;
    // Il doppio click scende di un livello verso il nodo sotto il puntatore; sul
    // nodo stesso, se è un testo, apre la modifica.
    const { nodes } = currentPage(this.store.getState());
    const chain = [...(ancestorsOf(nodes, hit.node.id) ?? []).map((a) => a.id), hit.node.id];
    const { selection } = this.store.getState();
    const depth = chain.findLastIndex((id) => selection.includes(id));
    if (depth === chain.length - 1) {
      if (hit.node.type === "text") this.startTextEdit(hit.node.id);
    } else {
      this.store.select([chain[depth + 1]]);
    }
  };

  /** Sposta `id` fra i figli del gruppo flex secondo la posizione del puntatore lungo la direzione. */
  private reorder(id: string, parent: GroupNode, world: Point): void {
    const frame = this.resolvedOf(parent.id)?.world;
    if (!frame || frame.type !== "group") return;
    const row = flexLayoutOf(frame).direction === "row";
    const local = toLocal(frame, world);
    const pointer = row ? local.x : local.y;
    const current = frame.children.findIndex((child) => child.id === id);
    const others = frame.children.filter((child) => child.id !== id);
    const target = others.filter((child) => (row ? child.x + child.width / 2 : child.y + child.height / 2) < pointer).length;
    if (target === current) return;
    this.store.move([id], parent.id, target >= current ? target + 1 : target);
  }

  // --- rotella e tastiera ------------------------------------------------------

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    const dx = event.deltaX * scale;
    const dy = event.deltaY * scale;
    if (event.ctrlKey || event.metaKey) {
      // Il pinch dei trackpad arriva come rotella con ctrl, a piccoli delta; uno scatto
      // della rotella del mouse ne dà uno grande (~100): lo si limita, così ogni scatto
      // zooma di circa il 20% invece di quasi triplicare.
      const step = Math.max(-MAX_ZOOM_DELTA, Math.min(MAX_ZOOM_DELTA, dy));
      this.camera.zoomAt(this.screenPoint(event), Math.exp(-step * 0.01));
    } else if (event.shiftKey && dx === 0) {
      this.camera.panBy(-dy, 0);
    } else {
      this.camera.panBy(-dx, -dy);
    }
    this.render();
  };

  private onKey = (event: KeyboardEvent): void => {
    if (isTyping(event.target)) return;
    if (event.key === "Shift" && this.gesture.kind !== "none" && this.lastScreen) {
      // Premere o lasciare Shift a puntatore fermo aggiorna subito la forma.
      this.drag(this.lastScreen, event.type === "keydown");
      return;
    }
    if (event.key === "Alt") {
      // Senza, in alcuni sistemi Alt lasciato da solo porta il focus al menu della finestra.
      event.preventDefault();
      this.setAltDown(event.type === "keydown");
      return;
    }
    if (event.code !== "Space") return;
    event.preventDefault();
    const down = event.type === "keydown";
    if (down === this.spaceDown) return;
    this.spaceDown = down;
    this.updateCursor();
  };

  // --- modifica del testo ------------------------------------------------------

  /** Apre un campo HTML sopra il testo, che resta nascosto nel canvas finché si scrive. */
  private startTextEdit(id: string): void {
    const element = document.createElement("textarea");
    const node = this.store.getNode(id);
    if (node?.type !== "text") return;
    element.value = node.text;
    element.spellcheck = false;
    Object.assign(element.style, {
      position: "absolute",
      margin: "0",
      padding: "0",
      border: "none",
      outline: "1px solid #0d99ff",
      background: "transparent",
      resize: "none",
      overflow: "hidden",
      whiteSpace: "pre",
      transformOrigin: "0 0",
      fontFamily: FONT_FAMILY,
    });
    element.addEventListener("input", () => {
      const current = this.store.getNode(id);
      if (current?.type === "text") this.store.replace([measured({ ...current, text: element.value })]);
    });
    element.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Escape" || (event.key === "Enter" && (event.metaKey || event.ctrlKey))) element.blur();
    });
    element.addEventListener("blur", () => this.finishTextEdit());

    this.textEditor = { id, element };
    this.host.appendChild(element);
    this.scene.hide(id);
    this.store.select([id]);
    this.render();
    requestAnimationFrame(() => {
      element.focus();
      element.select();
    });
  }

  private finishTextEdit(): void {
    if (!this.textEditor) return;
    const { id, element } = this.textEditor;
    this.textEditor = null;
    element.remove();
    this.scene.hide(null);
    const node = this.store.getNode(id);
    if (node?.type === "text" && !node.text.trim()) this.store.remove([id]);
    else this.render();
  }

  private placeTextEditor(): void {
    if (!this.textEditor) return;
    const node = this.resolvedOf(this.textEditor.id)?.world;
    if (node?.type !== "text") return;
    const { zoom } = this.camera;
    const origin = this.camera.toScreen({ x: node.x, y: node.y });
    const lines = node.text.split("\n").length;
    Object.assign(this.textEditor.element.style, {
      left: `${origin.x}px`,
      top: `${origin.y}px`,
      width: `${Math.max(node.width * zoom, 8) + 2}px`,
      height: `${node.height * zoom}px`,
      fontSize: `${fontSizeOf(node) * zoom}px`,
      lineHeight: `${(node.height / lines) * zoom}px`,
      color: node.style.color ?? "#000000",
      fontWeight: node.style["font-weight"] ?? "400",
      letterSpacing: `${(parseLength(node.style["letter-spacing"]) ?? 0) * zoom}px`,
      textAlign: node.style["text-align"] ?? "left",
      textTransform: node.style["text-transform"] ?? "none",
      transform: `rotate(${node.rotation}rad)`,
    });
  }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}
