import type { Preset, Project, Variable } from "./model";
import { ancestorsOf, findNode } from "./tree";

/** Toglie gli spazi attorno ai segmenti e i segmenti vuoti: `" colori / / primario "` → `"colori/primario"`. */
export function normalizeVariableName(name: string): string {
  return name
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .join("/");
}

/** Perché `name` non va bene per la variabile `id` (`null` per una nuova), o `null` se va bene. */
export function variableNameError(variables: Variable[], name: string, id: string | null = null): string | null {
  const normalized = normalizeVariableName(name);
  if (!normalized) return "Il nome è vuoto.";
  for (const other of variables) {
    if (other.id === id) continue;
    if (other.name === normalized) return "Esiste già una variabile con questo nome.";
    if (other.name.startsWith(`${normalized}/`)) return "Esiste già un gruppo con questo nome.";
    if (normalized.startsWith(`${other.name}/`)) return `"${other.name}" è una variabile, non un gruppo.`;
  }
  return null;
}

/** Primo nome libero nella forma `<base> <n>`. */
export function nextFreeName(taken: string[], base: string, valid: (name: string) => boolean = () => true): string {
  for (let n = 1; ; n++) {
    const name = `${base} ${n}`;
    if (!taken.includes(name) && valid(name)) return name;
  }
}

export function presetNameError(presets: Preset[], name: string, id: string | null = null): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Il nome è vuoto.";
  if (presets.some((preset) => preset.id !== id && preset.name === trimmed)) return "Esiste già un preset con questo nome.";
  return null;
}

/** Valore della variabile nel preset. */
export const valueIn = (variable: Variable, presetId: string): string => variable.values[presetId] ?? "";

/** Gruppo o variabile nell'albero ricavato dai nomi. */
export type VariableTreeItem =
  | { kind: "group"; path: string; name: string; children: VariableTreeItem[] }
  | { kind: "variable"; variable: Variable; name: string };

/** Albero dei gruppi dai nomi con slash, in ordine alfabetico per livello, gruppi prima. */
export function variableTree(variables: Variable[]): VariableTreeItem[] {
  const root: VariableTreeItem[] = [];
  for (const variable of variables) {
    const segments = variable.name.split("/");
    let level = root;
    let path = "";
    for (const segment of segments.slice(0, -1)) {
      path = path ? `${path}/${segment}` : segment;
      let group = level.find((item) => item.kind === "group" && item.path === path);
      if (!group) {
        group = { kind: "group", path, name: segment, children: [] };
        level.push(group);
      }
      level = (group as Extract<VariableTreeItem, { kind: "group" }>).children;
    }
    level.push({ kind: "variable", variable, name: segments[segments.length - 1] });
  }
  const sort = (items: VariableTreeItem[]): VariableTreeItem[] =>
    items
      .map((item) => (item.kind === "group" ? { ...item, children: sort(item.children) } : item))
      .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, undefined, { numeric: true }) : a.kind === "group" ? -1 : 1));
  return sort(root);
}

/**
 * Preset che valgono per il nodo, in ordine di cascata: quelli dei gruppi che
 * lo contengono dal più esterno, poi i suoi. A parità di variabile vince l'ultimo.
 * Non c'è un preset predefinito: senza preset assegnati nessuna variabile ha valore.
 */
export function presetCascade(project: Project, nodeId: string): string[] {
  const node = findNode(project.nodes, nodeId);
  const ancestors = ancestorsOf(project.nodes, nodeId) ?? [];
  const known = new Set(project.presets.map((preset) => preset.id));
  const assigned = [...ancestors, ...(node ? [node] : [])].flatMap((item) => item.presets).filter((id) => known.has(id));
  return assigned;
}

/** Valore della variabile per il nodo, `undefined` se nessun preset della cascata la definisce. */
export function resolveVariable(project: Project, nodeId: string, variable: Variable): string | undefined {
  const cascade = presetCascade(project, nodeId);
  for (let i = cascade.length - 1; i >= 0; i--) {
    const value = variable.values[cascade[i]];
    if (value !== undefined) return value;
  }
  return undefined;
}
