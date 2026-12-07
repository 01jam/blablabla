import { NODE_DEFAULTS, nextName, type LineNode, type Project, type SceneNode } from "@csuite/document";
import { toLocal, toWorld, type Point } from "./geometry";
import { measured } from "./text";

export type Tool = "select" | "hand" | "rectangle" | "ellipse" | "line" | "text";
export type CreationTool = Extract<Tool, "rectangle" | "ellipse" | "line" | "text">;

/** Lato dei nodi creati con un click invece che trascinando. */
export const DEFAULT_SIZE = 100;
const MIN_FONT_SIZE = 1;

/** Nodo nuovo, a dimensione zero, con l'origine in `at`. */
export function createNode(tool: CreationTool, at: Point, project: Project): SceneNode {
  const base = { ...NODE_DEFAULTS, id: crypto.randomUUID(), name: nextName(project, tool), x: at.x, y: at.y, width: 0, height: 0 };
  switch (tool) {
    case "rectangle":
    case "ellipse":
      return { ...base, type: tool, fill: "#d9d9d9", stroke: null, strokeWidth: 1 };
    case "line":
      return { ...base, type: "line", stroke: "#000000", strokeWidth: 1 };
    case "text":
      return measured({ ...base, type: "text", text: "", fontSize: 24, fill: "#000000" });
    default: {
      const exhaustive: never = tool;
      return exhaustive;
    }
  }
}

/**
 * Il nodo con il box teso fra due punti del mondo, come quando lo si disegna.
 * Con `square` il box è un quadrato, di lato pari allo spostamento maggiore.
 */
export function spanned(node: SceneNode, a: Point, b: Point, square = false): SceneNode {
  if (node.type === "line") return lineThrough(node, a, b);
  if (square) {
    const side = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    b = { x: a.x + signOf(b.x - a.x) * side, y: a.y + signOf(b.y - a.y) * side };
  }
  return {
    ...node,
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
    rotation: 0,
  };
}

export function lineThrough(node: LineNode, start: Point, end: Point): LineNode {
  return {
    ...node,
    x: start.x,
    y: start.y,
    width: Math.hypot(end.x - start.x, end.y - start.y),
    height: 0,
    rotation: Math.atan2(end.y - start.y, end.x - start.x),
  };
}

export function moved(node: SceneNode, dx: number, dy: number): SceneNode {
  return { ...node, x: node.x + dx, y: node.y + dy };
}

/**
 * Ridimensiona `original` trascinando la maniglia `(hx, hy)` fino a `p`, con il
 * lato opposto fermo. Oltre il lato opposto il box si ribalta. Con `keepRatio`
 * il box mantiene le proporzioni di `original`: dalle maniglie dei lati l'altra
 * dimensione cresce attorno al centro. Un testo scala sempre la dimensione del
 * font invece del box.
 */
export function resized(original: SceneNode, hx: -1 | 0 | 1, hy: -1 | 0 | 1, p: Point, keepRatio = false): SceneNode {
  const local = toLocal(original, p);
  let left = 0;
  let top = 0;
  let right = original.width;
  let bottom = original.height;
  if (hx < 0) left = local.x;
  if (hx > 0) right = local.x;
  if (hy < 0) top = local.y;
  if (hy > 0) bottom = local.y;
  if (keepRatio && original.width > 0 && original.height > 0) {
    ({ left, top, right, bottom } = withRatio(original, hx, hy, { left, top, right, bottom }));
  }
  const origin = toWorld(original, { x: Math.min(left, right), y: Math.min(top, bottom) });
  const width = Math.abs(right - left);
  const height = Math.abs(bottom - top);

  if (original.type === "text") {
    const scale = hy !== 0 ? height / (original.height || 1) : width / (original.width || 1);
    const fontSize = Math.max(MIN_FONT_SIZE, original.fontSize * scale);
    return measured({ ...original, x: origin.x, y: origin.y, fontSize });
  }
  return { ...original, x: origin.x, y: origin.y, width, height };
}

/** Ruota `original` attorno al suo centro dell'angolo fra `start` e `p`. */
export function rotated(original: SceneNode, start: Point, p: Point): SceneNode {
  const half = { x: original.width / 2, y: original.height / 2 };
  const center = toWorld(original, half);
  const delta = Math.atan2(p.y - center.y, p.x - center.x) - Math.atan2(start.y - center.y, start.x - center.x);
  const rotation = original.rotation + delta;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return {
    ...original,
    rotation,
    x: center.x - (half.x * cos - half.y * sin),
    y: center.y - (half.x * sin + half.y * cos),
  };
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** `box` riportato alle proporzioni di `original`, tenendo fermo il lato opposto alla maniglia. */
function withRatio(original: SceneNode, hx: -1 | 0 | 1, hy: -1 | 0 | 1, box: Box): Box {
  const w0 = original.width;
  const h0 = original.height;
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const scale = hx === 0 ? Math.abs(height) / h0 : hy === 0 ? Math.abs(width) / w0 : Math.max(Math.abs(width) / w0, Math.abs(height) / h0);
  const next = { ...box };

  if (hx === 0) {
    next.left = w0 / 2 - (w0 * scale) / 2;
    next.right = next.left + w0 * scale;
  } else if (hx > 0) next.right = box.left + signOf(width) * w0 * scale;
  else next.left = box.right - signOf(width) * w0 * scale;

  if (hy === 0) {
    next.top = h0 / 2 - (h0 * scale) / 2;
    next.bottom = next.top + h0 * scale;
  } else if (hy > 0) next.bottom = box.top + signOf(height) * h0 * scale;
  else next.top = box.bottom - signOf(height) * h0 * scale;

  return next;
}

/** Come `Math.sign`, ma 0 conta come positivo. */
function signOf(value: number): 1 | -1 {
  return value < 0 ? -1 : 1;
}
