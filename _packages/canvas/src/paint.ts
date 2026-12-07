/** Colore pronto per Pixi: RGB in un numero e alfa da 0 a 1. */
export interface PixiPaint {
  color: number;
  alpha: number;
}

/** Parole che `CSS.supports` accetta come colore ma che non dicono quale. */
const NOT_A_COLOR = new Set(["inherit", "initial", "unset", "revert", "revert-layer", "currentcolor"]);

/**
 * Vero per ogni colore che il CSS accetta: esadecimali, nomi, `rgb()`, `rgba()`,
 * `hsl()`, `hwb()`, `lab()`, `oklch()`, `color()`, `color-mix()`…
 */
export function isCssColor(value: string): boolean {
  const trimmed = value.trim();
  return !!trimmed && !NOT_A_COLOR.has(trimmed.toLowerCase()) && CSS.supports("color", trimmed);
}

const cache = new Map<string, PixiPaint | null>();
let context: CanvasRenderingContext2D | null = null;

/**
 * Converte qualunque colore CSS (esadecimali, nomi, `rgb()`, `hsl()`, `oklch()`,
 * `color-mix()`…) disegnando un pixel e leggendolo: è il browser a interpretarlo,
 * quindi vale tutto ciò che il CSS accetta. `null` se non è un colore.
 */
export function toPixiPaint(css: string): PixiPaint | null {
  const key = css.trim();
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  let result: PixiPaint | null = null;
  if (isCssColor(key)) {
    context ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (context) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = key;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      // Il pixel è premoltiplicato solo nel canvas: getImageData restituisce RGB pieni.
      result = { color: (r << 16) | (g << 8) | b, alpha: a / 255 };
    }
  }
  cache.set(key, result);
  return result;
}
