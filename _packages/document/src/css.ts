import type { NodeType, SceneNode } from "./model";

/**
 * Le proprietà CSS che un elemento può avere, coi nomi e i valori del CSS: lo
 * stile di un nodo è CSS valido, 1:1. Le shorthand (`padding`, `border`) sono una
 * proprietà sola; le loro longhand non si offrono a parte.
 */
export type CssProperty =
  // Box
  | "width"
  | "height"
  | "min-width"
  | "max-width"
  | "min-height"
  | "max-height"
  | "padding"
  | "margin"
  | "overflow"
  // Aspetto
  | "background"
  | "border"
  | "border-radius"
  | "opacity"
  | "box-shadow"
  | "stroke"
  | "stroke-width"
  // Testo
  | "color"
  | "font-family"
  | "font-size"
  | "font-weight"
  | "line-height"
  | "letter-spacing"
  | "text-align"
  | "text-transform"
  // Layout
  | "display"
  | "flex-direction"
  | "flex-wrap"
  | "gap"
  | "row-gap"
  | "justify-content"
  | "align-items"
  | "flex-grow"
  | "align-self";

export type Style = Partial<Record<CssProperty, string>>;

export type CssFamily = "box" | "appearance" | "text" | "layout";

export const CSS_FAMILY_LABELS: Record<CssFamily, string> = {
  box: "Box",
  appearance: "Aspetto",
  text: "Testo",
  layout: "Layout",
};

/** Come si modifica il valore nel pannello, e come lo convalida un collegamento. */
export type CssEditor =
  | { kind: "length" }
  | { kind: "number"; min?: number; max?: number; step?: number }
  | { kind: "color" }
  | { kind: "select"; options: string[] }
  | { kind: "sides" }
  | { kind: "border" }
  | { kind: "shadow" }
  | { kind: "text" };

/** In che contenitore vale: `any` ovunque, `flex-child` solo dentro un gruppo flex. */
type Where = "any" | "flex-child";

export interface CssPropertyDef {
  name: CssProperty;
  family: CssFamily;
  /** I tipi di elemento su cui ha senso. */
  types: NodeType[];
  where?: Where;
  editor: CssEditor;
  /** Il valore con cui la proprietà si aggiunge. */
  initial: string;
  /**
   * Sta dentro una card del pannello invece che in una card sua, e non si offre in
   * "Aggiungi proprietà": `size` è la card sempre presente delle misure, `display`
   * quella che accende il tipo del gruppo.
   */
  card?: "size" | "display";
  /** Il valore del CSS quando la proprietà manca, per le card che la mostrano comunque. */
  cssDefault?: string;
}

const BOXES: NodeType[] = ["rectangle", "ellipse", "group"];
const ALL: NodeType[] = ["rectangle", "ellipse", "line", "text", "group"];
const FLEX_ALIGN = ["flex-start", "center", "flex-end", "stretch"];

/** In questo ordine le card stanno nel pannello. */
export const CSS_PROPERTIES: CssPropertyDef[] = [
  {
    name: "width",
    family: "box",
    types: ["group"],
    editor: { kind: "length" },
    initial: "auto",
    card: "size",
  },
  {
    name: "height",
    family: "box",
    types: ["group"],
    editor: { kind: "length" },
    initial: "auto",
    card: "size",
  },
  {
    name: "min-width",
    family: "box",
    types: ["group"],
    editor: { kind: "length" },
    initial: "0px",
  },
  {
    name: "max-width",
    family: "box",
    types: ["group"],
    editor: { kind: "length" },
    initial: "none",
  },
  {
    name: "min-height",
    family: "box",
    types: ["group"],
    editor: { kind: "length" },
    initial: "0px",
  },
  {
    name: "max-height",
    family: "box",
    types: ["group"],
    editor: { kind: "length" },
    initial: "none",
  },
  {
    name: "padding",
    family: "box",
    types: ["group"],
    editor: { kind: "sides" },
    initial: "0px",
  },
  {
    name: "margin",
    family: "box",
    types: ALL,
    where: "flex-child",
    editor: { kind: "sides" },
    initial: "0px",
  },
  {
    name: "overflow",
    family: "box",
    types: ["group"],
    editor: { kind: "select", options: ["visible", "hidden"] },
    initial: "hidden",
  },

  {
    name: "background",
    family: "appearance",
    types: BOXES,
    editor: { kind: "color" },
    initial: "#d9d9d9",
  },
  {
    name: "border",
    family: "appearance",
    types: BOXES,
    editor: { kind: "border" },
    initial: "1px solid #000000",
  },
  {
    name: "border-radius",
    family: "appearance",
    types: ["rectangle", "group"],
    editor: { kind: "length" },
    initial: "8px",
  },
  {
    name: "opacity",
    family: "appearance",
    types: ALL,
    editor: { kind: "number", min: 0, max: 1, step: 0.05 },
    initial: "1",
  },
  {
    name: "box-shadow",
    family: "appearance",
    types: BOXES,
    editor: { kind: "shadow" },
    initial: "0px 4px 12px 0px rgba(0, 0, 0, 0.25)",
  },
  {
    name: "stroke",
    family: "appearance",
    types: ["line"],
    editor: { kind: "color" },
    initial: "#000000",
  },
  {
    name: "stroke-width",
    family: "appearance",
    types: ["line"],
    editor: { kind: "length" },
    initial: "1px",
  },

  {
    name: "color",
    family: "text",
    types: ["text"],
    editor: { kind: "color" },
    initial: "#000000",
  },
  {
    name: "font-family",
    family: "text",
    types: ["text"],
    editor: { kind: "text" },
    initial: "Inter",
  },
  {
    name: "font-size",
    family: "text",
    types: ["text"],
    editor: { kind: "length" },
    initial: "24px",
  },
  {
    name: "font-weight",
    family: "text",
    types: ["text"],
    editor: {
      kind: "select",
      options: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
    },
    initial: "400",
  },
  {
    name: "line-height",
    family: "text",
    types: ["text"],
    editor: { kind: "number", min: 0, step: 0.1 },
    initial: "1.2",
  },
  {
    name: "letter-spacing",
    family: "text",
    types: ["text"],
    editor: { kind: "length" },
    initial: "0px",
  },
  {
    name: "text-align",
    family: "text",
    types: ["text"],
    editor: { kind: "select", options: ["left", "center", "right"] },
    initial: "left",
  },
  {
    name: "text-transform",
    family: "text",
    types: ["text"],
    editor: {
      kind: "select",
      options: ["none", "uppercase", "lowercase", "capitalize"],
    },
    initial: "uppercase",
  },

  {
    name: "display",
    family: "layout",
    types: ["group"],
    editor: { kind: "select", options: ["block", "flex"] },
    initial: "flex",
    card: "display",
    cssDefault: "block",
  },
  {
    name: "flex-direction",
    family: "layout",
    types: ["group"],
    editor: { kind: "select", options: ["row", "column"] },
    initial: "row",
    card: "display",
    cssDefault: "row",
  },
  {
    name: "flex-wrap",
    family: "layout",
    types: ["group"],
    editor: { kind: "select", options: ["nowrap", "wrap"] },
    initial: "wrap",
    card: "display",
    cssDefault: "nowrap",
  },
  {
    name: "gap",
    family: "layout",
    types: ["group"],
    editor: { kind: "length" },
    initial: "8px",
    card: "display",
    cssDefault: "0px",
  },
  {
    name: "row-gap",
    family: "layout",
    types: ["group"],
    editor: { kind: "length" },
    initial: "8px",
    card: "display",
    cssDefault: "0px",
  },
  {
    name: "justify-content",
    family: "layout",
    types: ["group"],
    editor: {
      kind: "select",
      options: ["flex-start", "center", "flex-end", "space-between"],
    },
    initial: "flex-start",
    card: "display",
    cssDefault: "flex-start",
  },
  {
    name: "align-items",
    family: "layout",
    types: ["group"],
    editor: { kind: "select", options: FLEX_ALIGN },
    initial: "stretch",
    card: "display",
    cssDefault: "stretch",
  },
  {
    name: "flex-grow",
    family: "layout",
    types: ALL,
    where: "flex-child",
    editor: { kind: "number", min: 0, step: 1 },
    initial: "1",
  },
  {
    name: "align-self",
    family: "layout",
    types: ALL,
    where: "flex-child",
    editor: { kind: "select", options: ["auto", ...FLEX_ALIGN] },
    initial: "auto",
  },
];

const BY_NAME = new Map(CSS_PROPERTIES.map((def) => [def.name, def]));

export const cssProperty = (name: CssProperty): CssPropertyDef => BY_NAME.get(name)!;

/** Le proprietà della card `display`, nell'ordine in cui la card le mostra. */
export const DISPLAY_PROPERTIES = CSS_PROPERTIES.filter((def) => def.card === "display");

/** Le proprietà che valgono sul nodo, dato il suo genitore: anche quelle che stanno in una card del pannello. */
export function applicableProperties(node: SceneNode, parent: SceneNode | null): CssPropertyDef[] {
  const inFlex = parent?.type === "group" && isFlex(parent);
  return CSS_PROPERTIES.filter((def) => def.types.includes(node.type) && (def.where !== "flex-child" || inFlex));
}

// --- lettura dei valori -------------------------------------------------------

/** `16px`, `16`, `-2.5px`: una lunghezza in px. Altre unità e `auto` non lo sono. */
export function parseLength(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const match = /^(-?(?:\d+\.?\d*|\.\d+))(?:px)?$/i.exec(value.trim());
  return match ? Number(match[1]) : undefined;
}

export function parseNumber(value: string | undefined): number | undefined {
  if (value === undefined || !value.trim()) return undefined;
  const number = Number(value.trim());
  return Number.isFinite(number) ? number : undefined;
}

export interface Sides {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Da uno a quattro valori, come in CSS: `8px` · `8px 16px` · `8px 16px 4px` · `8px 16px 4px 2px`. */
export function parseSides(value: string | undefined): Sides | undefined {
  if (value === undefined) return undefined;
  const parts = value.trim().split(/\s+/).map(parseLength);
  if (!parts.length || parts.length > 4 || parts.some((part) => part === undefined)) return undefined;
  const [top, right = top, bottom = top, left = right] = parts as number[];
  return { top, right, bottom, left };
}

/** La forma più corta che il CSS accetta per i quattro lati. */
export function formatSides({ top, right, bottom, left }: Sides): string {
  if (left === right) {
    if (top === bottom) return top === right ? `${top}px` : `${top}px ${right}px`;
    return `${top}px ${right}px ${bottom}px`;
  }
  return `${top}px ${right}px ${bottom}px ${left}px`;
}

export const BORDER_STYLES = ["solid", "dashed", "dotted", "none"] as const;

export interface Border {
  width: number;
  style: string;
  color: string;
}

/** `1px solid #000`: spessore, stile e colore, in qualunque ordine. Il colore è ciò che resta. */
export function parseBorder(value: string | undefined): Border | undefined {
  if (value === undefined || !value.trim()) return undefined;
  if (value.trim() === "none") return { width: 0, style: "none", color: "transparent" };
  let width = 1;
  let style = "solid";
  const rest: string[] = [];
  for (const token of tokens(value)) {
    const length = parseLength(token);
    if (length !== undefined) width = length;
    else if ((BORDER_STYLES as readonly string[]).includes(token)) style = token;
    else rest.push(token);
  }
  return { width, style, color: rest.join(" ") || "currentcolor" };
}

export const formatBorder = ({ width, style, color }: Border): string => `${width}px ${style} ${color}`;

export interface Shadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
}

/** `x y [blur [spread]] colore`, una sola ombra; `inset` non c'è. */
export function parseShadow(value: string | undefined): Shadow | undefined {
  if (value === undefined || !value.trim() || value.trim() === "none") return undefined;
  const lengths: number[] = [];
  const rest: string[] = [];
  for (const token of tokens(value)) {
    const length = parseLength(token);
    if (length !== undefined && !rest.length) lengths.push(length);
    else rest.push(token);
  }
  if (lengths.length < 2) return undefined;
  const [x, y, blur = 0, spread = 0] = lengths;
  return { x, y, blur, spread, color: rest.join(" ") || "rgba(0, 0, 0, 0.25)" };
}

export const formatShadow = ({ x, y, blur, spread, color }: Shadow): string => `${x}px ${y}px ${blur}px ${spread}px ${color}`;

/** Spezia sugli spazi, ma non dentro le parentesi: `rgba(0, 0, 0, 0.5)` resta un token. */
function tokens(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of value.trim()) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (/\s/.test(char) && depth === 0) {
      if (current) out.push(current);
      current = "";
    } else current += char;
  }
  if (current) out.push(current);
  return out;
}

/** Se `value` va bene per la proprietà. I colori li giudica `isColor`, che sa il CSS. */
export function isValidFor(name: CssProperty, value: string, isColor: (value: string) => boolean): boolean {
  const { editor } = cssProperty(name);
  switch (editor.kind) {
    case "length":
      return parseLength(value) !== undefined || ["auto", "none"].includes(value.trim());
    case "number":
      return parseNumber(value) !== undefined;
    case "color":
      return isColor(value);
    case "select":
      return editor.options.includes(value.trim());
    case "sides":
      return parseSides(value) !== undefined;
    case "border":
      return parseBorder(value) !== undefined;
    case "shadow":
      return parseShadow(value) !== undefined || value.trim() === "none";
    case "text":
      return !!value.trim();
    default: {
      const exhaustive: never = editor;
      return exhaustive;
    }
  }
}

// --- lo stile come lo usano layout e disegno ----------------------------------

export const isFlex = (node: SceneNode): boolean => node.style.display === "flex";

export type Sizing = "hug" | "fixed";

/** Per asse: un gruppo con `width`/`height` in px ha quella misura, altrimenti abbraccia il contenuto. */
export function sizingOf(node: SceneNode): { width: Sizing; height: Sizing } {
  return {
    width: parseLength(node.style.width) !== undefined ? "fixed" : "hug",
    height: parseLength(node.style.height) !== undefined ? "fixed" : "hug",
  };
}

export type FlexAlign = "start" | "center" | "end" | "stretch";
export type FlexJustify = "start" | "center" | "end" | "space-between";

export interface FlexLayout {
  direction: "row" | "column";
  wrap: boolean;
  gap: number;
  rowGap: number;
  padding: Sides;
  justify: FlexJustify;
  align: FlexAlign;
}

const ALIGN: Record<string, FlexAlign> = {
  "flex-start": "start",
  start: "start",
  center: "center",
  "flex-end": "end",
  end: "end",
  stretch: "stretch",
};
const JUSTIFY: Record<string, FlexJustify> = {
  "flex-start": "start",
  start: "start",
  center: "center",
  "flex-end": "end",
  end: "end",
  "space-between": "space-between",
};
const NO_SIDES: Sides = { top: 0, right: 0, bottom: 0, left: 0 };

/** I parametri flex di un gruppo, coi default del CSS (`align-items: stretch`). */
export function flexLayoutOf(node: SceneNode): FlexLayout {
  const { style } = node;
  const gap = parseLength(style.gap) ?? 0;
  return {
    direction: style["flex-direction"] === "column" ? "column" : "row",
    wrap: style["flex-wrap"] === "wrap",
    gap,
    rowGap: parseLength(style["row-gap"]) ?? gap,
    padding: parseSides(style.padding) ?? NO_SIDES,
    justify: JUSTIFY[style["justify-content"] ?? ""] ?? "start",
    align: ALIGN[style["align-items"] ?? ""] ?? "stretch",
  };
}

export interface FlexItem {
  grow: number;
  alignSelf: FlexAlign | "auto";
  margin: Sides;
}

export function flexItemOf(node: SceneNode): FlexItem {
  const { style } = node;
  return {
    grow: Math.max(0, parseNumber(style["flex-grow"]) ?? 0),
    alignSelf: ALIGN[style["align-self"] ?? ""] ?? "auto",
    margin: parseSides(style.margin) ?? NO_SIDES,
  };
}

/** Limiti di misura di un gruppo (`min-*`, `max-*`). */
export function sizeLimitsOf(node: SceneNode): {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
} {
  const { style } = node;
  return {
    minWidth: parseLength(style["min-width"]) ?? 0,
    maxWidth: parseLength(style["max-width"]) ?? Infinity,
    minHeight: parseLength(style["min-height"]) ?? 0,
    maxHeight: parseLength(style["max-height"]) ?? Infinity,
  };
}
