import { cssProperty, isValidFor, type CssProperty } from "./css";
import type { Project, SceneNode } from "./model";
import { mapTree } from "./tree";
import { normalizeVariableName, resolveVariable } from "./variables";

export interface BindingOptions {
  /** Se il testo è un colore valido. Il documento non lo sa da solo: lo decide chi disegna. */
  isColor?: (value: string) => boolean;
}

/**
 * `ok`: la variabile esiste, ha un valore nella cascata dei preset del nodo e la
 * proprietà lo accetta. `unassigned`: esiste, ma né un preset della cascata né il valore base le dà
 * un valore. `invalid`: il valore c'è, ma non va bene per la proprietà. `missing`:
 * non esiste una variabile con quel nome.
 */
export type BindingStatus = "ok" | "unassigned" | "invalid" | "missing";

export interface BindingState {
  status: BindingStatus;
  /** Il valore della variabile per il nodo, se c'è. */
  value?: string;
}

const anyText = (value: string) => !!value.trim();

export function bindingState(project: Project, nodeId: string, property: CssProperty, name: string, { isColor = anyText }: BindingOptions = {}): BindingState {
  const variable = project.variables.find((other) => other.name === normalizeVariableName(name));
  if (!variable) return { status: "missing" };
  const value = resolveVariable(project, nodeId, variable);
  if (value === undefined) return { status: "unassigned" };
  return { status: isValidFor(property, value, isColor) ? "ok" : "invalid", value };
}

/**
 * Scrive nelle proprietà collegate il valore delle loro variabili. Un
 * collegamento che non si risolve (variabile senza valore, che non esiste o con un
 * valore che la proprietà non accetta) toglie la proprietà, che prende il valore
 * del CSS: come `var()` in CSS, che senza un valore valido rende la proprietà
 * `unset`. Scollegandola, la proprietà non c'è più.
 */
export function applyBindings(project: Project, nodes: SceneNode[], options: BindingOptions = {}): SceneNode[] {
  return mapTree(nodes, (node) => {
    const entries = Object.entries(node.bindings) as [CssProperty, string][];
    if (!entries.length) return node;
    const style = { ...node.style };
    for (const [property, name] of entries) {
      if (!cssProperty(property).types.includes(node.type)) continue;
      const { status, value } = bindingState(project, node.id, property, name, options);
      if (status === "ok" && value !== undefined) style[property] = value.trim();
      else delete style[property];
    }
    return { ...node, style };
  });
}
