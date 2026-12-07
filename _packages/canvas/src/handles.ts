import { ARROW_CURSOR, CROSS_CURSOR, EW_RESIZE_CURSOR, NESW_RESIZE_CURSOR, NS_RESIZE_CURSOR, NWSE_RESIZE_CURSOR, ROTATE_CURSOR } from "./cursors";
import type { SceneNode } from "@csuite/document";
import type { Camera } from "./camera";
import { toWorld, type Point } from "./geometry";

export type Handle =
  | { kind: "resize"; hx: -1 | 0 | 1; hy: -1 | 0 | 1 }
  | { kind: "rotate" }
  | { kind: "endpoint"; end: "start" | "end" };

/** Distanza in pixel fra il bordo superiore e la maniglia di rotazione. */
const ROTATE_OFFSET = 24;
/** Raggio in pixel entro cui una maniglia si prende col puntatore. */
const GRAB_RADIUS = 7;

const RESIZE_DIRECTIONS: [-1 | 0 | 1, -1 | 0 | 1][] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
];

/** Maniglie di un nodo selezionato da solo, con la loro posizione sullo schermo. */
export function handlesOf(node: SceneNode, camera: Camera): { handle: Handle; screen: Point }[] {
  const at = (x: number, y: number) => camera.toScreen(toWorld(node, { x, y }));
  if (node.type === "line") {
    return [
      { handle: { kind: "endpoint", end: "start" }, screen: at(0, 0) },
      { handle: { kind: "endpoint", end: "end" }, screen: at(node.width, 0) },
    ];
  }
  const resize = RESIZE_DIRECTIONS.map(([hx, hy]) => ({
    handle: { kind: "resize", hx, hy } as Handle,
    screen: at(((hx + 1) / 2) * node.width, ((hy + 1) / 2) * node.height),
  }));
  const top = at(node.width / 2, 0);
  const rotate = {
    handle: { kind: "rotate" } as Handle,
    screen: { x: top.x + Math.sin(node.rotation) * ROTATE_OFFSET, y: top.y - Math.cos(node.rotation) * ROTATE_OFFSET },
  };
  return [...resize, rotate];
}

export function handleAt(node: SceneNode, camera: Camera, screen: Point): Handle | null {
  const hit = handlesOf(node, camera).find((h) => Math.hypot(h.screen.x - screen.x, h.screen.y - screen.y) <= GRAB_RADIUS);
  return hit?.handle ?? null;
}

export function cursorFor(handle: Handle | null): string {
  if (!handle) return ARROW_CURSOR;
  switch (handle.kind) {
    case "rotate":
      return ROTATE_CURSOR;
    case "endpoint":
      return CROSS_CURSOR;
    case "resize":
      if (handle.hx === 0) return NS_RESIZE_CURSOR;
      if (handle.hy === 0) return EW_RESIZE_CURSOR;
      return handle.hx === handle.hy ? NWSE_RESIZE_CURSOR : NESW_RESIZE_CURSOR;
    default: {
      const exhaustive: never = handle;
      return exhaustive;
    }
  }
}
