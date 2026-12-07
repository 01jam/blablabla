import type { SceneNode } from "@csuite/document";
import { Graphics } from "pixi.js";
import type { Camera } from "./camera";
import { corners, nodesBounds, type Point, type Rect } from "./geometry";
import { handlesOf } from "./handles";
import { selectionBox } from "./selection";

export const ACCENT = 0x0d99ff;
const HANDLE_SIZE = 8;

export interface OverlayState {
  selected: SceneNode[];
  hovered: SceneNode | null;
  /** Rettangolo di selezione in coordinate del mondo. */
  marquee: Rect | null;
}

/** Contorni, maniglie e rettangolo di selezione, disegnati in pixel dello schermo. */
export class Overlay {
  readonly graphics = new Graphics();

  draw(camera: Camera, { selected, hovered, marquee }: OverlayState): void {
    const g = this.graphics.clear();
    if (hovered && !selected.includes(hovered)) this.outline(camera, hovered, 1.5);
    for (const node of selected) this.outline(camera, node, 1);

    if (selected.length > 1) {
      const b = nodesBounds(selected);
      const a = camera.toScreen({ x: b.minX, y: b.minY });
      const z = camera.toScreen({ x: b.maxX, y: b.maxY });
      g.rect(a.x, a.y, z.x - a.x, z.y - a.y).stroke({ width: 1, color: ACCENT });
    }

    // Una selezione multipla ha le maniglie del suo box, come un nodo solo.
    const target = selected.length === 1 ? selected[0] : selected.length > 1 ? selectionBox(selected) : null;
    if (target) {
      const handles = handlesOf(target, camera);
      const rotate = handles.find((h) => h.handle.kind === "rotate");
      if (rotate) {
        const top = handles.find((h) => h.handle.kind === "resize" && h.handle.hx === 0 && h.handle.hy === -1)!;
        g.moveTo(top.screen.x, top.screen.y).lineTo(rotate.screen.x, rotate.screen.y).stroke({ width: 1, color: ACCENT });
      }
      for (const { handle, screen } of handles) {
        if (handle.kind === "rotate" || handle.kind === "endpoint") {
          g.circle(screen.x, screen.y, HANDLE_SIZE / 2);
        } else {
          g.rect(screen.x - HANDLE_SIZE / 2, screen.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
        }
        g.fill(0xffffff).stroke({ width: 1, color: ACCENT });
      }
    }

    if (marquee) {
      const a = camera.toScreen({ x: marquee.minX, y: marquee.minY });
      const z = camera.toScreen({ x: marquee.maxX, y: marquee.maxY });
      g.rect(a.x, a.y, z.x - a.x, z.y - a.y).fill({ color: ACCENT, alpha: 0.08 }).stroke({ width: 1, color: ACCENT });
    }
  }

  private outline(camera: Camera, node: SceneNode, width: number): void {
    const points: Point[] = corners(node).map((p) => camera.toScreen(p));
    if (node.type === "line") {
      this.graphics.moveTo(points[0].x, points[0].y).lineTo(points[1].x, points[1].y);
    } else {
      this.graphics.poly(points.flatMap((p) => [p.x, p.y]));
    }
    this.graphics.stroke({ width, color: ACCENT });
  }
}
