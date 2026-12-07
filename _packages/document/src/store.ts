import { layoutProject } from "./layout";
import { defaultLayout, emptyProject, NODE_DEFAULTS, nextName, type GroupNode, type Project, type SceneNode } from "./model";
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

  /** Sostituisce il gruppo con i suoi figli, fermi nel mondo. */
  ungroup(id: string): void {
    const { nodes } = this.state.project;
    const group = findNode(nodes, id);
    const parent = parentOf(nodes, id);
    if (group?.type !== "group" || parent === undefined) return;
    const parentId = parent?.id ?? null;
    const index = childrenOf(nodes, parentId).indexOf(group);
    const children = group.children.map((child) => ({ ...child, ...compose(group, child) }));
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

  load(project: Project, filePath: string): void {
    this.setProject(project.nodes, { selection: [], hovered: null, filePath });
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

  /** Un gruppo non resta mai vuoto: se perde l'ultimo figlio sparisce. */
  private setProject(nodes: SceneNode[], patch: Partial<ProjectState> = {}): void {
    const project = layoutProject({ nodes: pruneEmptyGroups(nodes) });
    const selection = (patch.selection ?? this.state.selection).filter((id) => findNode(project.nodes, id));
    this.set({ ...patch, project, selection });
  }

  private set(patch: Partial<ProjectState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}
