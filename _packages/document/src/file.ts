import { decode, encode } from "@msgpack/msgpack";
import type { Style } from "./css";
import type { History } from "./history";
import { NODE_DEFAULTS, PAGE_DEFAULTS, type Page, type Project, type SceneNode } from "./model";
import { normalizePresetName, normalizeVariableName } from "./variables";

/**
 * File `.csuite`: 4 byte magic `CSUI`, versione del formato come uint16
 * big-endian, poi il `Project` serializzato in MessagePack.
 */
export const FILE_EXTENSION = "csuite";
/**
 * 1: nodi piatti. 2: gruppi, `visible`, `locked`, `grow`, `alignSelf`. 3:
 * `presets`, `variables`, `presets` e `bindings` dei nodi. 4: aspetto e layout in
 * `style`, come proprietà CSS; `pages`, le pagine, ognuna coi suoi nodi, sfondo e
 * griglia (i file con `nodes` e `page` alla radice sono una pagina sola); `value`
 * (valore base) delle variabili, vuoto se manca; `history`, la cronologia dei
 * passi, facoltativa.
 */
export const FORMAT_VERSION = 4;

const MAGIC = [0x43, 0x53, 0x55, 0x49];
const HEADER_LENGTH = MAGIC.length + 2;

/** Il progetto, con la sua cronologia se la si passa. */
export function encodeProject(project: Project, history?: History): Uint8Array {
  const body = encode(history ? { ...project, history } : project);
  const bytes = new Uint8Array(HEADER_LENGTH + body.length);
  bytes.set(MAGIC, 0);
  new DataView(bytes.buffer).setUint16(MAGIC.length, FORMAT_VERSION);
  bytes.set(body, HEADER_LENGTH);
  return bytes;
}

export class InvalidProjectFileError extends Error {}

export function decodeProject(bytes: Uint8Array): Project {
  return decodeFile(bytes).project;
}

/** Il progetto e la cronologia del file, `null` se non ne ha una o non è leggibile: il progetto conta di più. */
export function decodeFile(bytes: Uint8Array): { project: Project; history: History | null } {
  if (bytes.length < HEADER_LENGTH || MAGIC.some((byte, i) => bytes[i] !== byte)) {
    throw new InvalidProjectFileError("Il file non è un progetto csuite.");
  }
  const version = new DataView(bytes.buffer, bytes.byteOffset).getUint16(MAGIC.length);
  if (version > FORMAT_VERSION) {
    throw new InvalidProjectFileError(`Il file usa la versione ${version} del formato, più recente di questa app.`);
  }
  const body = decode(bytes.subarray(HEADER_LENGTH)) as RawProject & { history?: History };
  if (!isProject(body)) {
    throw new InvalidProjectFileError("Il file è danneggiato.");
  }
  return { project: normalized(body, version), history: historyOf(body.history, version) };
}

function historyOf(history: History | undefined, version: number): History | null {
  const steps = history?.steps;
  if (!Array.isArray(steps) || !steps.length || !Number.isInteger(history!.index) || !steps[history!.index]) return null;
  if (steps.some((step) => !step || !isProject(step.project) || typeof step.at !== "number")) return null;
  return {
    index: history!.index,
    steps: steps.map((step) => ({ project: normalized(step.project as RawProject, version), selection: step.selection ?? [], at: step.at })),
  };
}

/** Il progetto come può stare nel file: con le pagine, o (formati precedenti) con nodi e pagina alla radice. */
type RawProject = Partial<Project> & { nodes?: SceneNode[]; page?: Partial<Pick<Page, "background" | "grid">> };

const isProject = (body: unknown): body is RawProject => {
  const raw = body as RawProject | undefined;
  return !!raw && (Array.isArray(raw.pages) ? raw.pages.length > 0 && raw.pages.every((page) => Array.isArray(page?.nodes)) : Array.isArray(raw.nodes));
};

/** Id della pagina unica dei file senza pagine: fisso, così è lo stesso in tutti i passi della cronologia. */
const LEGACY_PAGE_ID = "pagina-1";

/** Il progetto letto dal file, coi campi che le versioni precedenti non avevano. */
function normalized(project: RawProject, version: number): Project {
  const pages: Partial<Page>[] = project.pages ?? [{ ...project.page, id: LEGACY_PAGE_ID, name: "Pagina 1", nodes: project.nodes ?? [] }];
  return {
    pages: pages.map((page, i) => ({
      id: page.id ?? `pagina-${i + 1}`,
      name: page.name ?? `Pagina ${i + 1}`,
      nodes: (page.nodes ?? []).map((node) => withDefaults(version < 4 ? toCss(node as unknown as LegacyNode) : node)),
      background: page.background ?? PAGE_DEFAULTS.background,
      grid: { ...PAGE_DEFAULTS.grid, ...page.grid },
    })),
    presets: (project.presets ?? []).map((preset) => ({ ...preset, name: normalizePresetName(preset.name) })),
    variables: (project.variables ?? []).map((variable) => ({ ...variable, name: normalizeVariableName(variable.name), value: variable.value ?? "" })),
  };
}

/** Completa i campi mancanti nei file di versioni precedenti; i nomi delle variabili collegate prendono la forma CSS, come le variabili. */
function withDefaults(node: SceneNode): SceneNode {
  const merged = { ...NODE_DEFAULTS, ...node } as SceneNode;
  const bindings = Object.fromEntries(Object.entries(merged.bindings).map(([property, name]) => [property, normalizeVariableName(name ?? "")]));
  const full = { ...merged, bindings } as SceneNode;
  return full.type === "group" ? { ...full, children: full.children.map(withDefaults) } : full;
}

/** Un nodo dei formati 1–3, con aspetto e layout in campi propri. */
interface LegacyNode {
  type: SceneNode["type"];
  children?: LegacyNode[];
  fill?: string | null;
  stroke?: string | null;
  strokeWidth?: number;
  cornerRadius?: number;
  fontSize?: number;
  grow?: number;
  alignSelf?: string;
  sizing?: { width: string; height: string };
  width: number;
  height: number;
  layout?: {
    mode: string;
    direction: string;
    wrap: boolean;
    gap: number;
    rowGap: number;
    padding: { top: number; right: number; bottom: number; left: number };
    justify: string;
    align: string;
  };
  bindings?: Record<string, string>;
  [key: string]: unknown;
}

const LEGACY_ALIGN: Record<string, string> = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch" };
const LEGACY_JUSTIFY: Record<string, string> = { start: "flex-start", center: "center", end: "flex-end", "space-between": "space-between" };
/** I collegamenti dei formati precedenti che hanno una proprietà CSS corrispondente. */
const LEGACY_BINDINGS: Record<string, keyof Style> = {
  cornerRadius: "border-radius",
  grow: "flex-grow",
  "layout.gap": "gap",
  "layout.rowGap": "row-gap",
};

/** Riporta i campi di aspetto e layout dei formati 1–3 a proprietà CSS. */
function toCss(node: LegacyNode): SceneNode {
  const {
    fill, stroke, strokeWidth = 1, cornerRadius, fontSize, grow, alignSelf, sizing, layout, bindings = {}, children, ...rest
  } = node;
  const style: Style = {};
  const px = (value: number) => `${value}px`;
  if (node.type === "text") {
    if (fill) style.color = fill;
    if (fontSize) style["font-size"] = px(fontSize);
  } else if (node.type === "line") {
    if (stroke) style.stroke = stroke;
    style["stroke-width"] = px(strokeWidth);
  } else {
    if (fill) style.background = fill;
    if (stroke) style.border = `${px(strokeWidth)} solid ${stroke}`;
  }
  if (cornerRadius) style["border-radius"] = px(cornerRadius);
  if (grow) style["flex-grow"] = String(grow);
  if (alignSelf && alignSelf !== "auto") style["align-self"] = LEGACY_ALIGN[alignSelf] ?? alignSelf;
  if (sizing?.width === "fixed") style.width = px(node.width);
  if (sizing?.height === "fixed") style.height = px(node.height);
  if (layout?.mode === "flex") {
    const { top, right, bottom, left } = layout.padding;
    style.display = "flex";
    if (layout.direction === "column") style["flex-direction"] = "column";
    if (layout.wrap) style["flex-wrap"] = "wrap";
    if (layout.gap) style.gap = px(layout.gap);
    if (layout.rowGap && layout.rowGap !== layout.gap) style["row-gap"] = px(layout.rowGap);
    if (top || right || bottom || left) style.padding = `${px(top)} ${px(right)} ${px(bottom)} ${px(left)}`;
    if (layout.justify !== "start") style["justify-content"] = LEGACY_JUSTIFY[layout.justify];
    // Nei formati precedenti l'allineamento di partenza era `start`; nel CSS è `stretch`.
    style["align-items"] = LEGACY_ALIGN[layout.align] ?? "flex-start";
  }
  const cssBindings: Style = {};
  for (const [field, name] of Object.entries(bindings)) {
    const property = field === "fill" ? (node.type === "text" ? "color" : "background") : LEGACY_BINDINGS[field];
    if (property) cssBindings[property] = name;
  }
  return {
    ...rest,
    type: node.type,
    width: node.width,
    height: node.height,
    style,
    bindings: cssBindings,
    ...(children ? { children: children.map(toCss) } : {}),
  } as unknown as SceneNode;
}
