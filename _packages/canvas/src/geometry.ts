import { parseLength, type SceneNode } from "@csuite/document";

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Da coordinate del mondo al box locale del nodo. */
export function toLocal(node: SceneNode, p: Point): Point {
  const dx = p.x - node.x;
  const dy = p.y - node.y;
  const cos = Math.cos(node.rotation);
  const sin = Math.sin(node.rotation);
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

/** Dal box locale del nodo a coordinate del mondo. */
export function toWorld(node: SceneNode, p: Point): Point {
  const cos = Math.cos(node.rotation);
  const sin = Math.sin(node.rotation);
  return { x: node.x + p.x * cos - p.y * sin, y: node.y + p.x * sin + p.y * cos };
}

/** Angoli del box nel mondo, in senso orario da quello in alto a sinistra. */
export function corners(node: SceneNode): Point[] {
  return [
    { x: 0, y: 0 },
    { x: node.width, y: 0 },
    { x: node.width, y: node.height },
    { x: 0, y: node.height },
  ].map((p) => toWorld(node, p));
}

export function boundsOf(points: Point[]): Rect {
  return {
    minX: Math.min(...points.map((p) => p.x)),
    minY: Math.min(...points.map((p) => p.y)),
    maxX: Math.max(...points.map((p) => p.x)),
    maxY: Math.max(...points.map((p) => p.y)),
  };
}

export function nodesBounds(nodes: SceneNode[]): Rect {
  return boundsOf(nodes.flatMap(corners));
}

export function rectFromPoints(a: Point, b: Point): Rect {
  return boundsOf([a, b]);
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

/** `tolerance` in unità del mondo: serve a prendere linee sottili. */
export function hitTest(node: SceneNode, p: Point, tolerance: number): boolean {
  const local = toLocal(node, p);
  switch (node.type) {
    case "group":
      // Un gruppo senza aspetto si prende solo dai figli.
      if (!node.style.background && !node.style.border) return false;
      return local.x >= 0 && local.x <= node.width && local.y >= 0 && local.y <= node.height;
    case "rectangle":
    case "text":
      return (
        local.x >= -tolerance &&
        local.x <= node.width + tolerance &&
        local.y >= -tolerance &&
        local.y <= node.height + tolerance
      );
    case "ellipse": {
      const rx = node.width / 2 + tolerance;
      const ry = node.height / 2 + tolerance;
      const nx = (local.x - node.width / 2) / rx;
      const ny = (local.y - node.height / 2) / ry;
      return nx * nx + ny * ny <= 1;
    }
    case "line": {
      const x = Math.min(Math.max(local.x, 0), node.width);
      return Math.hypot(local.x - x, local.y) <= tolerance + (parseLength(node.style["stroke-width"]) ?? 1) / 2;
    }
    default: {
      const exhaustive: never = node;
      return exhaustive;
    }
  }
}
