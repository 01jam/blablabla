/**
 * I cursori del canvas, uguali su ogni sistema: quelli del tema Yaru di Ubuntu
 * (CC BY-SA 4.0, vedi `yaru-cursors.LICENSE.md`), più la rotazione, che Yaru non ha,
 * disegnata da noi nel suo stile. Ognuno ha il cursore di sistema come riserva.
 */
import { YARU, type CursorImage } from "./yaru-cursors";

const SHADOW = `<filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1" stdDeviation="0.8" flood-opacity="0.35"/></filter>`;

const svgCursor = (body: string, hotspot: [number, number], fallback: string): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><defs>${SHADOW}</defs><g filter="url(#s)">${body}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspot[0]} ${hotspot[1]}, ${fallback}`;
};

/**
 * Un cursore Yaru, a 24 px come il cursore di sistema, col cursore di sistema come
 * riserva. Niente image-set: WebKitGTK mostrerebbe l'immagine 2x a misura piena,
 * più grande del cursore di sistema.
 */
function yaru(image: CursorImage, fallback: string): string {
  const [x, y] = image.hotspot;
  return `url("${image.x1}") ${x} ${y}, ${fallback}`;
}

export const ARROW_CURSOR = yaru(YARU.arrow, "default");
/** Duplicazione (Alt su un elemento): la freccia, e dietro la stessa coi colori invertiti. */
export const DUPLICATE_CURSOR = yaru(YARU.duplicate, "copy");
/** Disegno (strumenti forma e linea, estremi delle linee). */
export const CROSS_CURSOR = yaru(YARU.crosshair, "crosshair");
export const GRAB_CURSOR = yaru(YARU.grab, "grab");
export const GRABBING_CURSOR = yaru(YARU.grabbing, "grabbing");
export const NS_RESIZE_CURSOR = yaru(YARU.nsResize, "ns-resize");
export const EW_RESIZE_CURSOR = yaru(YARU.ewResize, "ew-resize");
export const NWSE_RESIZE_CURSOR = yaru(YARU.nwseResize, "nwse-resize");
export const NESW_RESIZE_CURSOR = yaru(YARU.neswResize, "nesw-resize");

const ROTATE_ARC = "M17.6 14.1 A6 6 0 1 0 6.4 14.1";
const ROTATE_HEAD = "M2.9 12.6 L9.9 12.6 L6.4 18.6 Z";

/** Rotazione (sulla maniglia): un arco con la freccia in senso antiorario. */
export const ROTATE_CURSOR = svgCursor(
  `<path d="${ROTATE_ARC}" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>` +
    `<path d="${ROTATE_HEAD}" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="${ROTATE_ARC}" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="${ROTATE_HEAD}" fill="#000"/>`,
  [12, 12],
  "grab",
);
