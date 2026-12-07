import { emptyProject, type Project, type SceneNode } from "./model";

export interface ProjectState {
  project: Project;
  /** Id dei nodi selezionati. */
  selection: string[];
  /** File da cui viene il progetto, `null` se non è mai stato salvato. */
  filePath: string | null;
}

type Listener = () => void;

/** Stato del progetto aperto. Immutabile: ogni modifica produce un nuovo stato. */
export class ProjectStore {
  private state: ProjectState = { project: emptyProject(), selection: [], filePath: null };
  private listeners = new Set<Listener>();

  getState = (): ProjectState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getNode(id: string): SceneNode | undefined {
    return this.state.project.nodes.find((node) => node.id === id);
  }

  /** Aggiunge il nodo in cima e lo seleziona. */
  add(node: SceneNode): void {
    this.set({ project: { nodes: [...this.state.project.nodes, node] }, selection: [node.id] });
  }

  /** Sostituisce i nodi con lo stesso id. */
  replace(nodes: SceneNode[]): void {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    this.set({ project: { nodes: this.state.project.nodes.map((node) => byId.get(node.id) ?? node) } });
  }

  remove(ids: string[]): void {
    const removed = new Set(ids);
    this.set({
      project: { nodes: this.state.project.nodes.filter((node) => !removed.has(node.id)) },
      selection: this.state.selection.filter((id) => !removed.has(id)),
    });
  }

  select(ids: string[]): void {
    this.set({ selection: ids });
  }

  load(project: Project, filePath: string): void {
    this.set({ project, selection: [], filePath });
  }

  setFilePath(filePath: string): void {
    this.set({ filePath });
  }

  private set(patch: Partial<ProjectState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}
