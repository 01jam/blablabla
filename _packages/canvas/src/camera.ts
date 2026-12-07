import type { Point } from "./geometry";

const MIN_ZOOM = 0.02;
const MAX_ZOOM = 256;

/** Vista sul mondo: `(x, y)` è il punto del mondo nell'angolo in alto a sinistra dello schermo. */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;

  toScreen(p: Point): Point {
    return { x: (p.x - this.x) * this.zoom, y: (p.y - this.y) * this.zoom };
  }

  toWorld(p: Point): Point {
    return { x: p.x / this.zoom + this.x, y: p.y / this.zoom + this.y };
  }

  /** Sposta la vista di un delta in pixel dello schermo. */
  panBy(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
  }

  /** Zoom tenendo fermo il punto del mondo sotto `screen`. */
  zoomAt(screen: Point, factor: number): void {
    const anchor = this.toWorld(screen);
    this.zoom = Math.min(Math.max(this.zoom * factor, MIN_ZOOM), MAX_ZOOM);
    this.x = anchor.x - screen.x / this.zoom;
    this.y = anchor.y - screen.y / this.zoom;
  }
}
