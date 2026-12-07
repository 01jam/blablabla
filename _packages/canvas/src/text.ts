import { toPixiPaint } from "./paint";
import { parseLength, parseNumber, type TextNode } from "@csuite/document";
import "@fontsource-variable/inter";
import { CanvasTextMetrics, TextStyle } from "pixi.js";

/** Inter è incluso nel package: i testi hanno le stesse misure su ogni sistema. */
export const FONT_FAMILY = "'Inter Variable', sans-serif";

/** Va atteso prima di misurare o disegnare testi, o userebbero il font di ripiego. */
export function loadFont(): Promise<unknown> {
  return document.fonts.load(`16px ${FONT_FAMILY}`);
}

/** Default del CSS per un testo senza `font-size`. */
const DEFAULT_FONT_SIZE = 16;

export function fontSizeOf(node: Pick<TextNode, "style">): number {
  return parseLength(node.style["font-size"]) ?? DEFAULT_FONT_SIZE;
}

/** Lo stile Pixi dalle proprietà CSS del testo. `font-family` ricade su Inter. */
export function textStyle(node: Pick<TextNode, "style">): TextStyle {
  const { style } = node;
  const fontSize = fontSizeOf(node);
  const lineHeight = style["line-height"]?.trim();
  const multiplier = parseNumber(lineHeight);
  const align = style["text-align"];
  return new TextStyle({
    fontFamily: style["font-family"] ? `${style["font-family"]}, ${FONT_FAMILY}` : FONT_FAMILY,
    fontSize,
    fontWeight: (style["font-weight"] ?? "400") as TextStyle["fontWeight"],
    lineHeight: multiplier !== undefined ? multiplier * fontSize : parseLength(lineHeight),
    letterSpacing: parseLength(style["letter-spacing"]) ?? 0,
    align: align === "center" || align === "right" ? align : "left",
    fill: toPixiPaint(style.color ?? "#000000") ?? 0x000000,
  });
}

/** Il testo come si vede, dopo `text-transform`. */
export function displayText(node: Pick<TextNode, "text" | "style">): string {
  switch (node.style["text-transform"]) {
    case "uppercase":
      return node.text.toUpperCase();
    case "lowercase":
      return node.text.toLowerCase();
    case "capitalize":
      return node.text.replace(/(^|\s)(\S)/g, (_, space: string, letter: string) => space + letter.toUpperCase());
    default:
      return node.text;
  }
}

const sizes = new Map<string, { width: number; height: number }>();

/** Misura del testo renderizzato, con cache per testo e stile. */
export function textSize(node: Pick<TextNode, "text" | "style">): { width: number; height: number } {
  const key = JSON.stringify([node.text, node.style]);
  let size = sizes.get(key);
  if (!size) {
    // Il testo vuoto misurerebbe 0×0 e non si potrebbe più cliccare.
    const metrics = CanvasTextMetrics.measureText(displayText(node) || " ", textStyle(node));
    size = { width: metrics.width, height: metrics.height };
    if (sizes.size > 5000) sizes.clear();
    sizes.set(key, size);
  }
  return size;
}

/** Il nodo con `width` e `height` allineati al testo renderizzato. */
export function measured(node: TextNode): TextNode {
  return { ...node, ...textSize(node) };
}
