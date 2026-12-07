import { parseBorder, parseLength, parseNumber, parseShadow, type SceneNode } from "@csuite/document";
import { BlurFilter, Container, Graphics, Text } from "pixi.js";
import { toPixiPaint } from "./paint";
import { displayText, textStyle } from "./text";

/**
 * Rettangoli, ellissi e gruppi: ombra, sfondo e bordo sotto, poi (solo nei
 * gruppi) i figli, ritagliati dalla forma con `overflow: hidden`.
 */
class BoxDisplay extends Container {
  readonly shadow = new Graphics();
  readonly background = new Graphics();
  readonly content = new Container();
  readonly clip = new Graphics();

  constructor() {
    super();
    this.addChild(this.shadow, this.background, this.content, this.clip);
  }

  /** I figli ancora vivi sono già stati spostati altrove; quelli morti li distrugge la scena. */
  override destroy(): void {
    this.content.removeChildren();
    super.destroy({ children: true });
  }
}

type Display = Graphics | Text | BoxDisplay;

interface Item {
  type: SceneNode["type"];
  /** Il nodo senza figli serializzato: si ridisegna solo se cambia. */
  signature: string;
  display: Display;
  opacity: number;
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
      if (item) item.display.alpha = itemId === id ? 0 : item.opacity;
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
      item.display.alpha = node.id === this.hidden ? 0 : item.opacity;
      if (node.type === "group" && item.display instanceof BoxDisplay) this.syncChildren(node.children, item.display.content, alive);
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
      const display = node.type === "text" ? new Text({ resolution: this.textResolution }) : node.type === "line" ? new Graphics() : new BoxDisplay();
      item = { type: node.type, signature: "", display, opacity: 1 };
      this.items.set(node.id, item);
    }
    if (item.signature !== signature) {
      draw(node, item.display);
      item.signature = signature;
      item.opacity = Math.min(1, Math.max(0, parseNumber(node.style.opacity) ?? 1));
    }
    return item;
  }
}

function signatureOf(node: SceneNode): string {
  if (node.type !== "group") return JSON.stringify(node);
  const { children: _children, ...rest } = node;
  return JSON.stringify(rest);
}

function draw(node: SceneNode, display: Display): void {
  display.position.set(node.x, node.y);
  display.rotation = node.rotation;
  if (display instanceof Text) {
    if (node.type !== "text") return;
    display.text = displayText(node);
    display.style = textStyle(node);
    return;
  }
  if (display instanceof BoxDisplay) {
    drawBox(node, display);
    return;
  }
  const g = display.clear();
  if (node.type === "line") {
    g.moveTo(0, 0).lineTo(node.width, 0);
    const paint = node.style.stroke ? toPixiPaint(node.style.stroke) : null;
    if (paint) g.stroke({ width: parseLength(node.style["stroke-width"]) ?? 1, ...paint });
  }
}

/** Raggio di `border-radius`: px, o percentuale del lato minore. */
function radiusOf(node: SceneNode): number {
  const value = node.style["border-radius"]?.trim();
  if (!value) return 0;
  const percent = /^(\d+\.?\d*)%$/.exec(value);
  const half = Math.min(node.width, node.height) / 2;
  const radius = percent ? (Number(percent[1]) / 100) * Math.min(node.width, node.height) : (parseLength(value) ?? 0);
  return Math.max(0, Math.min(radius, half));
}

/** La forma del nodo, allargata di `grow` per lato. */
function shape(g: Graphics, node: SceneNode, grow = 0, offset = { x: 0, y: 0 }): Graphics {
  const width = node.width + grow * 2;
  const height = node.height + grow * 2;
  const x = offset.x - grow;
  const y = offset.y - grow;
  if (node.type === "ellipse") return g.ellipse(x + width / 2, y + height / 2, width / 2, height / 2);
  const radius = radiusOf(node);
  return radius > 0 ? g.roundRect(x, y, width, height, radius + grow) : g.rect(x, y, width, height);
}

function drawBox(node: SceneNode, display: BoxDisplay): void {
  const { style } = node;
  const background = display.background.clear();
  const fill = style.background ? toPixiPaint(style.background) : null;
  const border = parseBorder(style.border);
  const borderPaint = border && border.style !== "none" && border.width > 0 ? toPixiPaint(border.color) : null;
  if (fill || borderPaint) {
    shape(background, node);
    if (fill) background.fill(fill);
    // Il bordo sta dentro il box, come con `box-sizing: border-box`.
    if (borderPaint && border) background.stroke({ width: border.width, alignment: 1, ...borderPaint });
  }

  const shadow = parseShadow(style["box-shadow"]);
  const shadowPaint = shadow ? toPixiPaint(shadow.color) : null;
  display.shadow.clear();
  display.shadow.filters = [];
  if (shadow && shadowPaint) {
    shape(display.shadow, node, shadow.spread, { x: shadow.x, y: shadow.y }).fill(shadowPaint);
    if (shadow.blur > 0) display.shadow.filters = [new BlurFilter({ strength: shadow.blur / 2, quality: 4 })];
  }

  display.clip.clear();
  if (node.type === "group" && style.overflow === "hidden") {
    shape(display.clip, node).fill(0xffffff);
    display.content.mask = display.clip;
  } else {
    display.content.mask = null;
  }
}
