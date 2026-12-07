import type { GroupNode, SceneNode } from "@csuite/document";
import { Container, Graphics, Text } from "pixi.js";
import { toPixiPaint } from "./paint";
import { textStyle } from "./text";

interface Item {
  type: SceneNode["type"];
  /** Il nodo senza figli serializzato: si ridisegna solo se cambia. */
  signature: string;
  display: Graphics | Text | GroupDisplay;
}

/** Un gruppo: il suo aspetto (fill, stroke) sotto, i figli sopra. */
class GroupDisplay extends Container {
  readonly background = new Graphics();
  readonly content = new Container();

  constructor() {
    super();
    this.addChild(this.background, this.content);
  }

  /** I figli ancora vivi sono già stati spostati altrove; quelli morti li distrugge la scena. */
  override destroy(): void {
    this.content.removeChildren();
    super.destroy({ children: true });
  }
}

/** Tiene un oggetto Pixi per nodo, annidati come l'albero dei nodi. */
export class Scene {
  readonly root = new Container();
  private items = new Map<string, Item>();
  private hidden: string | null = null;
  private textResolution = 1;

  sync(nodes: SceneNode[]): void {
    const alive = new Set<string>();
    this.syncChildren(nodes, this.root, alive);
    for (const [id, item] of this.items) {
      if (!alive.has(id)) {
        item.display.destroy();
        this.items.delete(id);
      }
    }
  }

  /** Nasconde un nodo, per esempio mentre il suo testo si modifica in un campo HTML. */
  hide(id: string | null): void {
    const previous = this.hidden;
    this.hidden = id;
    for (const itemId of [previous, id]) {
      const item = itemId ? this.items.get(itemId) : undefined;
      if (item) item.display.alpha = itemId === id ? 0 : 1;
    }
  }

  /** Risoluzione dei testi, da alzare con lo zoom perché restino nitidi. */
  setTextResolution(resolution: number): void {
    if (resolution === this.textResolution) return;
    this.textResolution = resolution;
    for (const item of this.items.values()) {
      if (item.display instanceof Text) item.display.resolution = resolution;
    }
  }

  private syncChildren(nodes: SceneNode[], container: Container, alive: Set<string>): void {
    const ordered = nodes.map((node) => {
      alive.add(node.id);
      const item = this.itemFor(node);
      item.display.visible = node.visible;
      item.display.alpha = node.id === this.hidden ? 0 : 1;
      if (node.type === "group" && item.display instanceof GroupDisplay) this.syncChildren(node.children, item.display.content, alive);
      return item.display;
    });
    const current = container.children;
    if (current.length !== ordered.length || ordered.some((display, i) => current[i] !== display)) {
      container.removeChildren();
      if (ordered.length) container.addChild(...ordered);
    }
  }

  private itemFor(node: SceneNode): Item {
    const signature = signatureOf(node);
    let item = this.items.get(node.id);
    if (!item || item.type !== node.type) {
      item?.display.destroy();
      const display = node.type === "text" ? new Text({ resolution: this.textResolution }) : node.type === "group" ? new GroupDisplay() : new Graphics();
      item = { type: node.type, signature: "", display };
      this.items.set(node.id, item);
    }
    if (item.signature !== signature) {
      draw(node, item.display);
      item.signature = signature;
    }
    return item;
  }
}

function signatureOf(node: SceneNode): string {
  if (node.type !== "group") return JSON.stringify(node);
  const { children: _children, ...rest } = node;
  return JSON.stringify(rest);
}

function draw(node: SceneNode, display: Graphics | Text | GroupDisplay): void {
  display.position.set(node.x, node.y);
  display.rotation = node.rotation;
  if (display instanceof Text) {
    if (node.type !== "text") return;
    display.text = node.text;
    display.style = textStyle(node);
    return;
  }
  if (display instanceof GroupDisplay) {
    if (node.type === "group") drawGroup(node, display.background.clear());
    return;
  }
  const g = display.clear();
  switch (node.type) {
    case "rectangle":
    case "ellipse":
      if (node.type === "rectangle") g.rect(0, 0, node.width, node.height);
      else g.ellipse(node.width / 2, node.height / 2, node.width / 2, node.height / 2);
      fill(g, node.fill);
      stroke(g, node.stroke, node.strokeWidth);
      break;
    case "line":
      g.moveTo(0, 0).lineTo(node.width, 0);
      stroke(g, node.stroke, node.strokeWidth);
      break;
    case "text":
    case "group":
      break;
    default: {
      const exhaustive: never = node;
      return exhaustive;
    }
  }
}

function drawGroup(node: GroupNode, g: Graphics): void {
  if (!node.fill && !node.stroke) return;
  const radius = Math.min(node.cornerRadius, node.width / 2, node.height / 2);
  g.roundRect(0, 0, node.width, node.height, Math.max(0, radius));
  fill(g, node.fill);
  stroke(g, node.stroke, node.strokeWidth);
}

/** I colori sono testo CSS (anche da una variabile): Pixi riceve numero e alfa. */
function fill(g: Graphics, css: string | null): void {
  const paint = css ? toPixiPaint(css) : null;
  if (paint) g.fill(paint);
}

function stroke(g: Graphics, css: string | null, width: number): void {
  const paint = css ? toPixiPaint(css) : null;
  if (paint) g.stroke({ width, ...paint });
}
