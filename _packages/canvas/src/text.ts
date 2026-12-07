import { toPixiPaint } from "./paint";
import type { TextNode } from "@csuite/document";
import "@fontsource-variable/inter";
import { CanvasTextMetrics, TextStyle } from "pixi.js";

/** Inter è incluso nel package: i testi hanno le stesse misure su ogni sistema. */
export const FONT_FAMILY = "'Inter Variable', sans-serif";

/** Va atteso prima di misurare o disegnare testi, o userebbero il font di ripiego. */
export function loadFont(): Promise<unknown> {
  return document.fonts.load(`16px ${FONT_FAMILY}`);
}

export function textStyle(node: Pick<TextNode, "fontSize" | "fill">): TextStyle {
  return new TextStyle({ fontFamily: FONT_FAMILY, fontSize: node.fontSize, fill: toPixiPaint(node.fill) ?? 0x000000 });
}

/** Il nodo con `width` e `height` allineati al testo renderizzato. */
export function measured(node: TextNode): TextNode {
  // Il testo vuoto misurerebbe 0×0 e non si potrebbe più cliccare.
  const metrics = CanvasTextMetrics.measureText(node.text || " ", textStyle(node));
  return { ...node, width: metrics.width, height: metrics.height };
}
