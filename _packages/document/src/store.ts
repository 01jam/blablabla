import { applyBindings, type BindableField, type BindingOptions } from "./bindings";
import { layoutProject } from "./layout";
import { defaultLayout, emptyProject, NODE_DEFAULTS, nextName, type GroupNode, type Project, type SceneNode, type Preset, type Variable } from "./model";
import {
  ancestorsOf,
  childrenOf,
  compose,
  cornersInParent,
  findNode,
  frameOf,
  insertIntoTree,
  mapTree,
  parentOf,
  pruneEmptyGroups,
  relativeTo,
  removeFromTree,
} from "./tree";
import { nextFreeName, normalizeVariableName, presetNameError, variableNameError } from "./variables";

export interface ProjectState {
  project: Project;
  /** Id dei nodi selezionati, a qualunque profondità. */
  selection: string[];
  /** Nodo evidenziato da fuori dal canvas, per esempio passando sul suo livello. */
  hovered: string | null;
  /** File da cui viene il progetto, `null` se non è mai stato salvato. */
  filePath: string | null;
}

type Listener = () => void;

/**
 * Stato del progetto aperto. Immutabile: ogni modifica produce un nuovo stato.
 * Dopo ogni modifica del progetto il layout dei gruppi viene ricalcolato.
 */
export class ProjectStore {
  private state: ProjectState = { project: emptyProject(), selection: [], hovered: null, filePath: null };
  private listeners = new Set<Listener>();

  constructor(private readonly options: BindingOptions = {}) {}

  getState = (): ProjectState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getNode(id: string): SceneNode | undefined {
    return findNode(this.state.project.nodes, id);
  }

  /** Aggiunge il nodo in cima alla radice e lo seleziona. */
  add(node: SceneNode): void {
    this.setProject([...this.state.project.nodes, node], { selection: [node.id] });
  }

  /** Sostituisce i nodi con lo stesso id, ovunque siano nell'albero. */
  replace(nodes: SceneNode[]): void {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    this.setProject(
      mapTree(this.state.project.nodes, (node) => {
        const next = byId.get(node.id);
        // I figli arrivano già trasformati da mapTree: un gruppo sostituito li tiene.
        return next ? (next.type === "group" && node.type === "group" ? { ...next, children: node.children } : next) : node;
      }),
    );
  }

  update<T extends SceneNode>(id: string, fn: (node: T) => T): void {
    const node = this.getNode(id);
    if (node) this.replace([fn(node as T)]);
  }

  remove(ids: string[]): void {
    const removed = new Set(ids);
    this.setProject(removeFromTree(this.state.project.nodes, removed), {
      selection: this.state.selection.filter((id) => this.getNode(id) && !removed.has(id) && !this.isInside(id, removed)),
    });
  }

  select(ids: string[]): void {
    this.set({ selection: ids });
  }

  hover(id: string | null): void {
    if (id !== this.state.hovered) this.set({ hovered: id });
  }

  /**
   * Raggruppa i nodi in un gruppo libero che li abbraccia. Devono avere lo stesso
   * genitore, quello del primo: gli altri si ignorano. Il gruppo prende il posto
   * del più alto.
   */
  group(ids: string[]): void {
    const { nodes } = this.state.project;
    if (!ids.length) return;
    const parent = parentOf(nodes, ids[0]);
    if (parent === undefined) return;
    const parentId = parent?.id ?? null;
    const siblings = childrenOf(nodes, parentId);
    const members = siblings.filter((node) => ids.includes(node.id));
    if (!members.length) return;

    const points = members.flatMap(cornersInParent);
    const x = Math.min(...points.map((p) => p.x));
    const y = Math.min(...points.map((p) => p.y));
    const group: GroupNode = {
      ...NODE_DEFAULTS,
      id: crypto.randomUUID(),
      name: nextName(this.state.project, "group"),
      type: "group",
      x,
      y,
      width: Math.max(...points.map((p) => p.x)) - x,
      height: Math.max(...points.map((p) => p.y)) - y,
      children: members.map((node) => ({ ...node, x: node.x - x, y: node.y - y })),
      layout: defaultLayout(),
      sizing: { width: "hug", height: "hug" },
      fill: null,
      stroke: null,
      strokeWidth: 1,
      cornerRadius: 0,
    };
    const top = Math.max(...members.map((node) => siblings.indexOf(node)));
    const index = top + 1 - members.length;
    const without = removeFromTree(nodes, new Set(members.map((node) => node.id)));
    this.setProject(insertIntoTree(without, parentId, index, [group]), { selection: [group.id] });
  }

  /** Sostituisce il gruppo con i suoi figli, fermi nel mondo e con gli stessi preset. */
  ungroup(id: string): void {
    const { nodes } = this.state.project;
    const group = findNode(nodes, id);
    const parent = parentOf(nodes, id);
    if (group?.type !== "group" || parent === undefined) return;
    const parentId = parent?.id ?? null;
    const index = childrenOf(nodes, parentId).indexOf(group);
    // I figli si portano dietro i preset del gruppo, sotto i loro: la cascata non cambia.
    const children = group.children.map((child) => ({
      ...child,
      ...compose(group, child),
      presets: [...group.presets.filter((id) => !child.presets.includes(id)), ...child.presets],
    }));
    const without = removeFromTree(nodes, new Set([id]));
    this.setProject(insertIntoTree(without, parentId, index, children), { selection: children.map((child) => child.id) });
  }

  /**
   * Sposta i nodi nei figli di `parentId` (`null` = radice), da `index` contato
   * prima dello spostamento, tenendoli fermi nel mondo. Un gruppo non entra in se
   * stesso né in un suo discendente.
   */
  move(ids: string[], parentId: string | null, index: number): void {
    const { nodes } = this.state.project;
    const moving = ids.filter((id) => id !== parentId && !(parentId && this.isInside(parentId, new Set([id]))));
    if (!moving.length) return;
    const target = frameOf(nodes, parentId);
    const siblings = childrenOf(nodes, parentId);
    const before = siblings.slice(0, index).filter((node) => moving.includes(node.id)).length;
    // In ordine di disegno, così restano nello stesso ordine relativo.
    const ordered = moving
      .map((id) => ({ id, node: findNode(nodes, id), frame: frameOf(nodes, parentOf(nodes, id)?.id ?? null) }))
      .filter((entry): entry is { id: string; node: SceneNode; frame: ReturnType<typeof frameOf> } => !!entry.node)
      .sort((a, b) => this.drawOrder(a.id) - this.drawOrder(b.id))
      .map(({ node, frame }) => ({ ...node, ...relativeTo(target, compose(frame, node)) }));
    const without = removeFromTree(nodes, new Set(moving));
    this.setProject(insertIntoTree(without, parentId, index - before, ordered));
  }

  /** Crea una variabile con un nome libero e valori vuoti; ne restituisce l'id. */
  addVariable(): string {
    const { variables } = this.state.project;
    const name = nextFreeName(
      variables.map((variable) => variable.name),
      "variabile",
      (candidate) => !variableNameError(variables, candidate),
    );
    const variable: Variable = { id: crypto.randomUUID(), name, values: {} };
    this.setVariables({ variables: [...variables, variable] });
    return variable.id;
  }

  /** Rinomina se il nome è valido (vedi `variableNameError`); dice se l'ha fatto. */
  renameVariable(id: string, name: string): boolean {
    const { variables } = this.state.project;
    if (variableNameError(variables, name, id)) return false;
    const normalized = normalizeVariableName(name);
    const previous = variables.find((variable) => variable.id === id)?.name;
    // I collegamenti seguono la variabile rinominata.
    const nodes = mapTree(this.state.project.nodes, (node) =>
      previous !== undefined && Object.values(node.bindings).includes(previous)
        ? { ...node, bindings: Object.fromEntries(Object.entries(node.bindings).map(([field, bound]) => [field, bound === previous ? normalized : bound])) }
        : node,
    );
    this.setProject(nodes, {}, {
      ...this.state.project,
      variables: variables.map((variable) => (variable.id === id ? { ...variable, name: normalized } : variable)),
    });
    return true;
  }

  /** Un valore vuoto toglie la variabile dal preset: non la definisce più. */
  setVariableValue(id: string, presetId: string, value: string): void {
    const { variables } = this.state.project;
    this.setVariables({
      variables: variables.map((variable) => {
        if (variable.id !== id) return variable;
        const { [presetId]: _previous, ...values } = variable.values;
        return { ...variable, values: value ? { ...values, [presetId]: value } : values };
      }),
    });
  }

  removeVariable(id: string): void {
    this.setVariables({ variables: this.state.project.variables.filter((variable) => variable.id !== id) });
  }

  /** Crea un preset vuoto: non definisce nessuna variabile. Ne restituisce l'id. */
  addPreset(): string {
    const { presets } = this.state.project;
    const preset: Preset = { id: crypto.randomUUID(), name: nextFreeName(presets.map((t) => t.name), "Preset") };
    this.setVariables({ presets: [...presets, preset] });
    return preset.id;
  }

  /** Rinomina se il nome è valido (vedi `presetNameError`); dice se l'ha fatto. */
  renamePreset(id: string, name: string): boolean {
    const { presets } = this.state.project;
    if (presetNameError(presets, name, id)) return false;
    this.setVariables({ presets: presets.map((preset) => (preset.id === id ? { ...preset, name: name.trim() } : preset)) });
    return true;
  }

  /** Elimina il preset e i suoi valori; l'ultimo preset resta. */
  /** Elimina il preset, i suoi valori e le sue assegnazioni. */
  removePreset(id: string): void {
    const { presets, variables, nodes } = this.state.project;
    const assigned = mapTree(nodes, (node) => (node.presets.includes(id) ? { ...node, presets: node.presets.filter((other) => other !== id) } : node));
    this.setProject(assigned, {}, {
      ...this.state.project,
      presets: presets.filter((preset) => preset.id !== id),
      variables: variables.map(({ values: { [id]: _removed, ...values }, ...variable }) => ({ ...variable, values })),
    });
  }

  /** Collega il campo del nodo alla variabile `name`, che può anche non esistere. Un nome vuoto lo scollega. */
  bind(id: string, field: BindableField, name: string): void {
    const normalized = normalizeVariableName(name);
    if (!normalized) return this.unbind(id, field);
    this.update(id, (node) => ({ ...node, bindings: { ...node.bindings, [field]: normalized } }));
  }

  /** Scollega il campo, che tiene l'ultimo valore avuto dalla variabile. */
  unbind(id: string, field: BindableField): void {
    this.update(id, (node) => {
      const { [field]: _removed, ...bindings } = node.bindings;
      return { ...node, bindings };
    });
  }

  load(project: Project, filePath: string): void {
    this.setProject(project.nodes, { selection: [], hovered: null, filePath }, project);
  }

  setFilePath(filePath: string): void {
    this.set({ filePath });
  }

  /** Vero se `id` sta dentro uno dei gruppi `groups`. */
  private isInside(id: string, groups: Set<string>): boolean {
    return (ancestorsOf(this.state.project.nodes, id) ?? []).some((ancestor) => groups.has(ancestor.id));
  }

  private drawOrder(id: string): number {
    let i = 0;
    let found = -1;
    mapTree(this.state.project.nodes, (node) => {
      if (node.id === id) found = i;
      i++;
      return node;
    });
    return found;
  }

  /**
   * Un gruppo non resta mai vuoto: se perde l'ultimo figlio sparisce. I campi
   * collegati prendono il valore delle variabili prima del layout.
   */
  private setProject(nodes: SceneNode[], patch: Partial<ProjectState> = {}, base: Project = this.state.project): void {
    const pruned = { ...base, nodes: pruneEmptyGroups(nodes) };
    const project = layoutProject({ ...pruned, nodes: applyBindings(pruned, this.options) });
    const selection = (patch.selection ?? this.state.selection).filter((id) => findNode(project.nodes, id));
    this.set({ ...patch, project, selection });
  }

  /** Preset e variabili cambiano i campi collegati: si ricalcola tutto. */
  private setVariables(patch: Partial<Pick<Project, "presets" | "variables">>): void {
    this.setProject(this.state.project.nodes, {}, { ...this.state.project, ...patch });
  }

  private set(patch: Partial<ProjectState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}
