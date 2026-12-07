import { NODE_DEFAULTS, type ShapeNode, type SceneNode } from "@csuite/document";
import { nodesBounds, toWorld, type Point } from "./geometry";
import { fontSizeOf, measured } from "./text";
import { lineThrough, resized, rotated, withFixedSize, withFontSize } from "./transforms";

/**
 * Il box di una selezione multipla, come rettangolo nel mondo allineato agli
 * assi: ha le maniglie di un nodo solo, e ridimensionarlo o ruotarlo trasforma
 * tutti i nodi selezionati.
 */
export function selectionBox(nodes: SceneNode[]): ShapeNode {
  const b = nodesBounds(nodes);
  return {
    ...NODE_DEFAULTS,
    id: "selection",
    name: "",
    type: "rectangle",
    x: b.minX,
    y: b.minY,
    width: b.maxX - b.minX,
    height: b.maxY - b.minY,
  };
}

/** Riposiziona `node` perché il centro del suo box locale cada in `center`, senza cambiarne rotazione e misure. */
function withCenter<T extends SceneNode>(node: T, center: Point): T {
  const cos = Math.cos(node.rotation);
  const sin = Math.sin(node.rotation);
  const hx = node.width / 2;
  const hy = node.height / 2;
  return {
    ...node,
    x: center.x - (hx * cos - hy * sin),
    y: center.y - (hx * sin + hy * cos),
  };
}

/**
 * Ridimensiona i nodi (nel mondo) come il loro box trascinato dalla maniglia
 * `(hx, hy)` fino a `p`. Forme e gruppi non ruotati scalano il box, le linee i
 * loro estremi, i testi la dimensione del font; i nodi ruotati si spostano col
 * box ma tengono le misure, che scalate a parte su due assi li deformerebbero.
 */
export function resizedMany(nodes: SceneNode[], hx: -1 | 0 | 1, hy: -1 | 0 | 1, p: Point, keepRatio: boolean): SceneNode[] {
  const box = selectionBox(nodes);
  const next = resized(box, hx, hy, p, keepRatio);
  const sx = box.width ? next.width / box.width : 1;
  const sy = box.height ? next.height / box.height : 1;
  const map = (q: Point): Point => ({
    x: next.x + (q.x - box.x) * sx,
    y: next.y + (q.y - box.y) * sy,
  });

  return nodes.map((node) => {
    const center = map(toWorld(node, { x: node.width / 2, y: node.height / 2 }));
    switch (node.type) {
      case "line":
        return lineThrough(node, map(toWorld(node, { x: 0, y: 0 })), map(toWorld(node, { x: node.width, y: 0 })));
      case "text": {
        const scale = hy !== 0 ? sy : sx;
        return withCenter(
          measured({
            ...node,
            style: withFontSize(node, fontSizeOf(node) * scale),
          }),
          center,
        );
      }
      case "rectangle":
      case "ellipse":
      case "group": {
        if (node.rotation !== 0) return withCenter(node, center);
        const origin = map({ x: node.x, y: node.y });
        const scaled = {
          ...node,
          x: origin.x,
          y: origin.y,
          width: node.width * sx,
          height: node.height * sy,
        };
        // Come per un gruppo da solo: ridimensionarlo a mano ne fissa la dimensione sugli assi toccati.
        return scaled.type === "group" ? withFixedSize(scaled, hx, hy) : scaled;
      }
      default: {
        const exhaustive: never = node;
        return exhaustive;
      }
    }
  });
}

/** Ruota i nodi (nel mondo) attorno al centro del loro box, dell'angolo fra `start` e `p`; con `snap` a passi di 45°. */
export function rotatedMany(nodes: SceneNode[], start: Point, p: Point, snap = false): SceneNode[] {
  const box = selectionBox(nodes);
  const delta = rotated(box, start, p, snap).rotation;
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cos = Math.cos(delta);
  const sin = Math.sin(delta);
  return nodes.map((node) => {
    const dx = node.x - c.x;
    const dy = node.y - c.y;
    return {
      ...node,
      rotation: node.rotation + delta,
      x: c.x + dx * cos - dy * sin,
      y: c.y + dx * sin + dy * cos,
    };
  });
}
