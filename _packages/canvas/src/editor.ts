import type { LineNode, ProjectStore, SceneNode, TextNode } from "@csuite/document";
import { Application, Container } from "pixi.js";
import { Camera } from "./camera";
import { boundsOf, corners, intersects, rectFromPoints, toWorld, topmostAt, type Point, type Rect } from "./geometry";
import { cursorFor, handleAt } from "./handles";
import { Overlay } from "./overlay";
import { Scene } from "./scene";
import { FONT_FAMILY, loadFont, measured } from "./text";
import { createNode, DEFAULT_SIZE, lineThrough, moved, resized, rotated, spanned, type Tool } from "./transforms";

/** Pixel dello schermo entro cui un click prende un nodo. */
const HIT_TOLERANCE = 4;
/** Sotto questa distanza in pixel un trascinamento conta come click. */
const DRAG_THRESHOLD = 3;
/** Oltre, la texture di un testo grande diventerebbe enorme. */
const MAX_TEXT_RESOLUTION = 8;

type Gesture =
  | { kind: "none" }
  | { kind: "pan"; last: Point }
  | { kind: "create"; id: string; start: Point; startScreen: Point; dragged: boolean }
  | { kind: "move"; start: Point; originals: SceneNode[] }
  | { kind: "marquee"; start: Point; base: string[] }
  | { kind: "resize"; original: SceneNode; hx: -1 | 0 | 1; hy: -1 | 0 | 1 }
  | { kind: "rotate"; original: SceneNode; start: Point }
  | { kind: "endpoint"; original: LineNode; end: "start" | "end" };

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
  private lastScreen: Point | null = null;
  private textEditor: { id: string; element: HTMLTextAreaElement } | null = null;
  private ready = false;
  private destroyed = false;
  private disposers: (() => void)[] = [];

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
    const { project, selection } = this.store.getState();
    const { zoom } = this.camera;
    this.scene.sync(project.nodes);
    this.scene.setTextResolution((window.devicePixelRatio || 1) * Math.min(Math.max(zoom, 1), MAX_TEXT_RESOLUTION));
    this.world.position.set(-this.camera.x * zoom, -this.camera.y * zoom);
    this.world.scale.set(zoom);
    this.overlay.draw(this.camera, {
      selected: project.nodes.filter((node) => selection.includes(node.id)),
      hovered: project.nodes.find((node) => node.id === this.hovered) ?? null,
      marquee: this.marquee,
    });
    if (this.textEditor) this.placeTextEditor();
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

    if (panning) {
      this.gesture = { kind: "pan", last: screen };
      this.app.canvas.style.cursor = "grabbing";
      return;
    }
    switch (this.tool) {
      case "rectangle":
      case "ellipse":
      case "line": {
        const node = createNode(this.tool, world, this.store.getState().project);
        this.store.add(node);
        this.gesture = { kind: "create", id: node.id, start: world, startScreen: screen, dragged: false };
        return;
      }
      case "text": {
        const node = createNode("text", world, this.store.getState().project);
        this.store.add(node);
        this.options.onToolChange("select");
        this.startTextEdit(node.id);
        return;
      }
      case "select":
        this.selectDown(screen, world, event.shiftKey);
        return;
      case "hand":
        return;
      default: {
        const exhaustive: never = this.tool;
        return exhaustive;
      }
    }
  };

  private selectDown(screen: Point, world: Point, shift: boolean): void {
    const { project, selection } = this.store.getState();
    const single = selection.length === 1 ? this.store.getNode(selection[0]) : undefined;
    const handle = single ? handleAt(single, this.camera, screen) : null;
    if (single && handle) {
      switch (handle.kind) {
        case "resize":
          this.gesture = { kind: "resize", original: single, hx: handle.hx, hy: handle.hy };
          return;
        case "rotate":
          this.gesture = { kind: "rotate", original: single, start: world };
          return;
        case "endpoint":
          if (single.type === "line") this.gesture = { kind: "endpoint", original: single, end: handle.end };
          return;
        default: {
          const exhaustive: never = handle;
          return exhaustive;
        }
      }
    }

    const hit = topmostAt(project.nodes, world, HIT_TOLERANCE / this.camera.zoom);
    if (hit) {
      let next = selection;
      if (shift) next = selection.includes(hit.id) ? selection.filter((id) => id !== hit.id) : [...selection, hit.id];
      else if (!selection.includes(hit.id)) next = [hit.id];
      this.store.select(next);
      this.gesture = { kind: "move", start: world, originals: project.nodes.filter((node) => next.includes(node.id)) };
      return;
    }
    const base = shift ? selection : [];
    this.store.select(base);
    this.gesture = { kind: "marquee", start: world, base };
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.lastScreen = this.screenPoint(event);
    this.drag(this.lastScreen, event.shiftKey);
  };

  /** Applica il gesto in corso al puntatore in `screen`; Shift vincola le proporzioni. */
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
        const dx = world.x - gesture.start.x;
        const dy = world.y - gesture.start.y;
        this.store.replace(gesture.originals.map((node) => moved(node, dx, dy)));
        return;
      }
      case "marquee": {
        this.marquee = rectFromPoints(gesture.start, world);
        const marquee = this.marquee;
        const inside = this.store
          .getState()
          .project.nodes.filter((node) => intersects(boundsOf(corners(node)), marquee))
          .map((node) => node.id);
        this.store.select([...new Set([...gesture.base, ...inside])]);
        return;
      }
      case "resize":
        this.store.replace([resized(gesture.original, gesture.hx, gesture.hy, world, shift)]);
        return;
      case "rotate":
        this.store.replace([rotated(gesture.original, gesture.start, world)]);
        return;
      case "endpoint": {
        const { original } = gesture;
        const start = { x: original.x, y: original.y };
        const end = toWorld(original, { x: original.width, y: 0 });
        const line = gesture.end === "start" ? lineThrough(original, world, end) : lineThrough(original, start, world);
        this.store.replace([line]);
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
        const corner = { x: start.x + DEFAULT_SIZE, y: node.type === "line" ? start.y : start.y + DEFAULT_SIZE };
        this.store.replace([spanned(node, start, corner)]);
      }
      this.options.onToolChange("select");
    }
    if (gesture.kind === "marquee") {
      this.marquee = null;
      this.render();
    }
    this.updateCursor(this.screenPoint(event));
  };

  private hover(screen: Point, world: Point): void {
    if (this.tool !== "select") return;
    const { project } = this.store.getState();
    this.setHovered(topmostAt(project.nodes, world, HIT_TOLERANCE / this.camera.zoom)?.id ?? null);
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
      canvas.style.cursor = "grab";
    } else if (this.tool !== "select") {
      canvas.style.cursor = "crosshair";
    } else {
      const { selection } = this.store.getState();
      const single = selection.length === 1 ? this.store.getNode(selection[0]) : undefined;
      canvas.style.cursor = cursorFor(single && screen ? handleAt(single, this.camera, screen) : null);
    }
  }

  private onDoubleClick = (event: MouseEvent): void => {
    if (this.tool !== "select") return;
    const world = this.camera.toWorld(this.screenPoint(event));
    const hit = topmostAt(this.store.getState().project.nodes, world, HIT_TOLERANCE / this.camera.zoom);
    if (hit?.type === "text") this.startTextEdit(hit.id);
  };

  // --- rotella e tastiera ------------------------------------------------------

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    const dx = event.deltaX * scale;
    const dy = event.deltaY * scale;
    if (event.ctrlKey || event.metaKey) {
      // Il pinch dei trackpad arriva come rotella con ctrl.
      this.camera.zoomAt(this.screenPoint(event), Math.exp(-dy * 0.01));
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
    const node = this.store.getNode(this.textEditor.id) as TextNode | undefined;
    if (!node) return;
    const { zoom } = this.camera;
    const origin = this.camera.toScreen({ x: node.x, y: node.y });
    const lines = node.text.split("\n").length;
    Object.assign(this.textEditor.element.style, {
      left: `${origin.x}px`,
      top: `${origin.y}px`,
      width: `${Math.max(node.width * zoom, 8) + 2}px`,
      height: `${node.height * zoom}px`,
      fontSize: `${node.fontSize * zoom}px`,
      lineHeight: `${(node.height / lines) * zoom}px`,
      color: node.fill,
      transform: `rotate(${node.rotation}rad)`,
    });
  }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}
