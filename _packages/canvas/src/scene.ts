import type { SceneNode } from "@csuite/document";
import { Container, Graphics, Text } from "pixi.js";
import { textStyle } from "./text";

interface Item {
  node: SceneNode;
  display: Graphics | Text;
}

/** Tiene un oggetto Pixi per nodo, ridisegnando solo i nodi cambiati. */
export class Scene {
  readonly root = new Container();
  private items = new Map<string, Item>();
  private hidden: string | null = null;
  private textResolution = 1;

  sync(nodes: SceneNode[]): void {
    const alive = new Set<string>();
    const ordered: (Graphics | Text)[] = [];
    for (const node of nodes) {
      alive.add(node.id);
      let item = this.items.get(node.id);
      if (!item || item.node.type !== node.type) {
        item?.display.destroy();
        item = { node, display: node.type === "text" ? new Text({ resolution: this.textResolution }) : new Graphics() };
        this.items.set(node.id, item);
        draw(node, item.display);
      } else if (item.node !== node) {
        draw(node, item.display);
      }
      item.node = node;
      item.display.visible = node.id !== this.hidden;
      ordered.push(item.display);
    }
    for (const [id, item] of this.items) {
      if (!alive.has(id)) {
        item.display.destroy();
        this.items.delete(id);
      }
    }
    this.root.removeChildren();
    if (ordered.length) this.root.addChild(...ordered);
  }

  /** Nasconde un nodo, per esempio mentre il suo testo si modifica in un campo HTML. */
  hide(id: string | null): void {
    this.hidden = id;
    for (const [itemId, item] of this.items) item.display.visible = itemId !== id;
  }

  /** Risoluzione dei testi, da alzare con lo zoom perché restino nitidi. */
  setTextResolution(resolution: number): void {
    if (resolution === this.textResolution) return;
    this.textResolution = resolution;
    for (const item of this.items.values()) {
      if (item.display instanceof Text) item.display.resolution = resolution;
    }
  }
}

function draw(node: SceneNode, display: Graphics | Text): void {
  display.position.set(node.x, node.y);
  display.rotation = node.rotation;
  if (display instanceof Text) {
    if (node.type !== "text") return;
    display.text = node.text;
    display.style = textStyle(node);
    return;
  }
  const g = display.clear();
  switch (node.type) {
    case "rectangle":
    case "ellipse":
      if (node.type === "rectangle") g.rect(0, 0, node.width, node.height);
      else g.ellipse(node.width / 2, node.height / 2, node.width / 2, node.height / 2);
      if (node.fill) g.fill(node.fill);
      if (node.stroke) g.stroke({ width: node.strokeWidth, color: node.stroke });
      break;
    case "line":
      g.moveTo(0, 0).lineTo(node.width, 0).stroke({ width: node.strokeWidth, color: node.stroke });
      break;
    case "text":
      break;
    default: {
      const exhaustive: never = node;
      return exhaustive;
    }
  }
}
