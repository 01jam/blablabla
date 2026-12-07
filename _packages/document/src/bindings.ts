import type { Project, SceneNode } from "./model";
import { mapTree } from "./tree";
import { normalizeVariableName, resolveVariable } from "./variables";

/** Come il campo interpreta il testo della variabile. */
export type FieldKind = "color" | "number";

/** I campi che si possono collegare a una variabile, come percorso nel nodo. */
export const BINDABLE_FIELDS = {
  fill: "color",
  stroke: "color",
  strokeWidth: "number",
  cornerRadius: "number",
  grow: "number",
  "layout.gap": "number",
  "layout.rowGap": "number",
  "layout.padding.top": "number",
  "layout.padding.right": "number",
  "layout.padding.bottom": "number",
  "layout.padding.left": "number",
} as const satisfies Record<string, FieldKind>;

export type BindableField = keyof typeof BINDABLE_FIELDS;

/** Per campo, il nome della variabile collegata: qualunque testo, anche di una variabile che non esiste. */
export type Bindings = Partial<Record<BindableField, string>>;

/** `16`, `-2`, `1.5`, `16px`: un numero, con `px` facoltativo. */
export function parseNumber(value: string): number | undefined {
  const match = /^(-?(?:\d+\.?\d*|\.\d+))(?:px)?$/i.exec(value.trim());
  return match ? Number(match[1]) : undefined;
}

export interface BindingOptions {
  /** Se il testo è un colore valido. Il documento non lo sa da solo: lo decide chi disegna. */
  isColor?: (value: string) => boolean;
}

/**
 * `ok`: la variabile esiste, ha un valore nella cascata dei preset del nodo e il
 * campo lo sa usare. `unassigned`: esiste, ma nessun preset della cascata le dà un
 * valore. `invalid`: il valore c'è, ma non va bene per il campo. `missing`: non
 * esiste una variabile con quel nome.
 */
export type BindingStatus = "ok" | "unassigned" | "invalid" | "missing";

export interface BindingState {
  status: BindingStatus;
  /** Il valore della variabile per il nodo, se c'è. */
  value?: string;
  /** Il valore convertito per il campo, solo se `ok`. */
  resolved?: string | number;
}

export function bindingState(project: Project, nodeId: string, field: BindableField, name: string, options: BindingOptions = {}): BindingState {
  const variable = project.variables.find((other) => other.name === normalizeVariableName(name));
  if (!variable) return { status: "missing" };
  const value = resolveVariable(project, nodeId, variable);
  if (value === undefined) return { status: "unassigned" };
  const resolved = convert(value, BINDABLE_FIELDS[field], options);
  return resolved === undefined ? { status: "invalid", value } : { status: "ok", value, resolved };
}

function convert(value: string, kind: FieldKind, { isColor = (text) => !!text.trim() }: BindingOptions): string | number | undefined {
  switch (kind) {
    case "number":
      return parseNumber(value);
    case "color":
      return isColor(value) ? value.trim() : undefined;
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

/**
 * Scrive nei campi collegati il valore delle loro variabili. Un collegamento che
 * non si risolve lascia il campo com'è: scollegandolo, il campo tiene l'ultimo
 * valore avuto.
 */
export function applyBindings(project: Project, options: BindingOptions = {}): SceneNode[] {
  return mapTree(project.nodes, (node) => {
    const entries = Object.entries(node.bindings) as [BindableField, string][];
    if (!entries.length) return node;
    return entries.reduce((current, [field, name]) => {
      const { resolved } = bindingState(project, node.id, field, name, options);
      return resolved === undefined || !hasField(current, field) ? current : writeField(current, field, resolved);
    }, node);
  });
}

/** Se il nodo ha il campo: `cornerRadius` e `layout.*` solo i gruppi, `fill` non le linee. */
export function hasField(node: SceneNode, field: BindableField): boolean {
  let target: unknown = node;
  for (const key of field.split(".")) {
    if (typeof target !== "object" || target === null || !(key in target)) return false;
    target = (target as Record<string, unknown>)[key];
  }
  return true;
}

function writeField(node: SceneNode, field: BindableField, value: string | number): SceneNode {
  const write = (target: Record<string, unknown>, [key, ...rest]: string[]): Record<string, unknown> =>
    ({ ...target, [key]: rest.length ? write(target[key] as Record<string, unknown>, rest) : value });
  return write(node as unknown as Record<string, unknown>, field.split(".")) as unknown as SceneNode;
}
