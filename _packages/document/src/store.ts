import { applyBindings, type BindingOptions } from "./bindings";
import { cssProperty, type CssProperty } from "./css";
import type { History, HistoryStep, Timeline } from "./history";
import { layoutNodes } from "./layout";
import { emptyProject, newPage, NODE_DEFAULTS, nextName, type GroupNode, type Page, type Project, type SceneNode, type Preset, type TextNode, type Variable } from "./model";
import {
  ancestorsOf,
  childrenOf,
  cloneNode,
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
import { nextFreeName, normalizePresetName, normalizeVariableName, presetNameError, variableNameError } from "./variables";

export interface ProjectState {
  project: Project;
  /** La pagina aperta: quella che si vede e si modifica. */
  pageId: string;
  /** Id dei nodi selezionati, a qualunque profondità. */
  selection: string[];
  /** Nodo evidenziato da fuori dal canvas, per esempio passando sul suo livello. */
  hovered: string | null;
  /** File da cui viene il progetto, `null` se non è mai stato salvato. */
  filePath: string | null;
  /** La cronologia come la si disegna; cambia con ogni passo nuovo, annullato o ripetuto. */
  timeline: Timeline;
}

/** La pagina aperta; se non c'è più (annullata, file aperto) la prima. */
export const currentPage = (state: Pick<ProjectState, "project" | "pageId">): Page =>
  state.project.pages.find((page) => page.id === state.pageId) ?? state.project.pages[0];

/** Il progetto con `fn` applicata ai nodi di ogni pagina. */
const mapPages = (project: Project, fn: (nodes: SceneNode[]) => SceneNode[]): Project => ({
  ...project,
  pages: project.pages.map((page) => ({ ...page, nodes: fn(page.nodes) })),
});

type Listener = () => void;

export interface StoreOptions extends BindingOptions {
  /** Misura di un testo con il suo stile: il documento non sa disegnare, lo sa l'app. */
  measureText?: (node: TextNode) => { width: number; height: number };
}

/** Quanti passi indietro si tengono. */
const HISTORY_LIMIT = 200;
/** Modifiche fuori da un gesto più vicine di così sono un passo solo: scrivere in un campo, per esempio. */
const MERGE_WINDOW = 500;

/**
 * Stato del progetto aperto. Immutabile: ogni modifica produce un nuovo stato.
 * Dopo ogni modifica del progetto il layout dei gruppi viene ricalcolato.
 *
 * Ogni modifica del progetto entra nella cronologia, che `undo` e `redo`
 * percorrono. Le modifiche di un gesto (fra `beginGesture` ed `endGesture`, per
 * esempio un trascinamento) sono un passo solo.
 */
export class ProjectStore {
  private state: ProjectState = (() => {
    const project = emptyProject();
    return { project, pageId: project.pages[0].id, selection: [], hovered: null, filePath: null, timeline: { times: [Date.now()], index: 0 } };
  })();
  private listeners = new Set<Listener>();
  /** I passi prima di quello in cui si è, dal più vecchio. */
  private past: HistoryStep[] = [];
  /** I passi annullati, dal più lontano: l'ultimo è quello che `redo` rifà. */
  private future: HistoryStep[] = [];
  /** Quando si è arrivati allo stato di ora. */
  private currentAt = Date.now();
  private inGesture = false;
  /** Il gesto in corso ha già messo in cronologia lo stato da cui è partito. */
  private gestureRecorded = false;
  /** Quando è stata registrata l'ultima modifica fuori da un gesto; 0 se l'ultimo passo non lo era. */
  private lastLooseChange = 0;

  constructor(private readonly options: StoreOptions = {}) {}

  getState = (): ProjectState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Un nodo della pagina aperta. */
  getNode(id: string): SceneNode | undefined {
    return findNode(this.nodes(), id);
  }

  /** Aggiunge il nodo in cima alla radice e lo seleziona. */
  add(node: SceneNode): void {
    this.setProject([...this.nodes(), node], {
      selection: [node.id],
    });
  }

  /** Sostituisce i nodi con lo stesso id, ovunque siano nell'albero. */
  replace(nodes: SceneNode[]): void {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    this.setProject(
      mapTree(this.nodes(), (node) => {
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
    this.setProject(removeFromTree(this.nodes(), removed), {
      selection: this.state.selection.filter((id) => this.getNode(id) && !removed.has(id) && !this.isInside(id, removed)),
    });
  }

  /**
   * Duplica i nodi: ogni copia sta subito sopra il suo originale, nello stesso
   * gruppo, e diventa la selezione. Restituisce gli id delle copie, nell'ordine
   * degli originali.
   */
  duplicate(ids: string[]): string[] {
    let nodes = this.nodes();
    const created: string[] = [];
    for (const id of this.topmost(ids)) {
      const parentId = parentOf(nodes, id)?.id ?? null;
      const siblings = childrenOf(nodes, parentId);
      const index = siblings.findIndex((node) => node.id === id);
      const copy = cloneNode(siblings[index]);
      nodes = insertIntoTree(nodes, parentId, index + 1, [copy]);
      created.push(copy.id);
    }
    if (created.length) this.setProject(nodes, { selection: created });
    return created;
  }

  /** I nodi da copiare, con posizione e rotazione nel mondo, per `paste`. */
  copy(ids: string[]): SceneNode[] {
    const nodes = this.nodes();
    return this.topmost(ids)
      .sort((a, b) => this.drawOrder(a) - this.drawOrder(b))
      .map((id) => {
        const node = findNode(nodes, id)!;
        return { ...node, ...compose(frameOf(nodes, parentOf(nodes, id)?.id ?? null), node) };
      });
  }

  /**
   * Incolla copie nuove dei nodi di `copy`, nello stesso punto del mondo, in cima
   * al gruppo dell'elemento selezionato (o al primo livello), e le seleziona.
   */
  paste(copied: SceneNode[]): void {
    if (!copied.length) return;
    const nodes = this.nodes();
    const selected = this.state.selection[0];
    const parentId = (selected && parentOf(nodes, selected)?.id) ?? null;
    const frame = frameOf(nodes, parentId);
    const pasted = copied.map((node) => ({ ...cloneNode(node), ...relativeTo(frame, node) }));
    this.setProject(insertIntoTree(nodes, parentId, childrenOf(nodes, parentId).length, pasted), { selection: pasted.map((node) => node.id) });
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
    const nodes = this.nodes();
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
      name: nextName(currentPage(this.state), "group"),
      type: "group",
      x,
      y,
      width: Math.max(...points.map((p) => p.x)) - x,
      height: Math.max(...points.map((p) => p.y)) - y,
      children: members.map((node) => ({
        ...node,
        x: node.x - x,
        y: node.y - y,
      })),
    };
    const top = Math.max(...members.map((node) => siblings.indexOf(node)));
    const index = top + 1 - members.length;
    const without = removeFromTree(nodes, new Set(members.map((node) => node.id)));
    this.setProject(insertIntoTree(without, parentId, index, [group]), {
      selection: [group.id],
    });
  }

  /** Sostituisce il gruppo con i suoi figli, fermi nel mondo e con gli stessi preset. */
  ungroup(id: string): void {
    const nodes = this.nodes();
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
    this.setProject(insertIntoTree(without, parentId, index, children), {
      selection: children.map((child) => child.id),
    });
  }

  /**
   * Sposta i nodi nei figli di `parentId` (`null` = radice), da `index` contato
   * prima dello spostamento, tenendoli fermi nel mondo. Un gruppo non entra in se
   * stesso né in un suo discendente.
   */
  move(ids: string[], parentId: string | null, index: number): void {
    const nodes = this.nodes();
    const moving = ids.filter((id) => id !== parentId && !(parentId && this.isInside(parentId, new Set([id]))));
    if (!moving.length) return;
    const target = frameOf(nodes, parentId);
    const siblings = childrenOf(nodes, parentId);
    const before = siblings.slice(0, index).filter((node) => moving.includes(node.id)).length;
    // In ordine di disegno, così restano nello stesso ordine relativo.
    const ordered = moving
      .map((id) => ({
        id,
        node: findNode(nodes, id),
        frame: frameOf(nodes, parentOf(nodes, id)?.id ?? null),
      }))
      .filter(
        (
          entry,
        ): entry is {
          id: string;
          node: SceneNode;
          frame: ReturnType<typeof frameOf>;
        } => !!entry.node,
      )
      .sort((a, b) => this.drawOrder(a.id) - this.drawOrder(b.id))
      .map(({ node, frame }) => ({
        ...node,
        ...relativeTo(target, compose(frame, node)),
      }));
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
      "-",
    );
    const variable: Variable = { id: crypto.randomUUID(), name, value: "", values: {} };
    this.setVariables({ variables: [...variables, variable] });
    return variable.id;
  }

  /** Rinomina se il nome è valido (vedi `variableNameError`); dice se l'ha fatto. */
  renameVariable(id: string, name: string): boolean {
    const { variables } = this.state.project;
    if (variableNameError(variables, name, id)) return false;
    const normalized = normalizeVariableName(name);
    const previous = variables.find((variable) => variable.id === id)?.name;
    // I collegamenti seguono la variabile rinominata, in tutte le pagine.
    const project = mapPages(this.state.project, (nodes) =>
      mapTree(nodes, (node) =>
        previous !== undefined && Object.values(node.bindings).includes(previous)
          ? {
              ...node,
              bindings: Object.fromEntries(Object.entries(node.bindings).map(([field, bound]) => [field, bound === previous ? normalized : bound])),
            }
          : node,
      ),
    );
    this.commit({ ...project, variables: variables.map((variable) => (variable.id === id ? { ...variable, name: normalized } : variable)) });
    return true;
  }

  /** Valore nel preset, o il valore base con `presetId` `null`. Nel preset, vuoto toglie la voce: il preset non la definisce più. */
  setVariableValue(id: string, presetId: string | null, value: string): void {
    const { variables } = this.state.project;
    this.setVariables({
      variables: variables.map((variable) => {
        if (variable.id !== id) return variable;
        if (presetId === null) return { ...variable, value };
        const { [presetId]: _previous, ...values } = variable.values;
        return {
          ...variable,
          values: value ? { ...values, [presetId]: value } : values,
        };
      }),
    });
  }

  removeVariable(id: string): void {
    this.setVariables({
      variables: this.state.project.variables.filter((variable) => variable.id !== id),
    });
  }

  /** Crea un preset vuoto: non definisce nessuna variabile. Ne restituisce l'id. */
  addPreset(): string {
    const { presets } = this.state.project;
    const preset: Preset = {
      id: crypto.randomUUID(),
      name: nextFreeName(
        presets.map((t) => t.name),
        "preset",
        () => true,
        "-",
      ),
    };
    this.setVariables({ presets: [...presets, preset] });
    return preset.id;
  }

  /** Rinomina se il nome è valido (vedi `presetNameError`); dice se l'ha fatto. */
  renamePreset(id: string, name: string): boolean {
    const { presets } = this.state.project;
    if (presetNameError(presets, name, id)) return false;
    this.setVariables({
      presets: presets.map((preset) => (preset.id === id ? { ...preset, name: normalizePresetName(name) } : preset)),
    });
    return true;
  }

  /** Elimina il preset, i suoi valori e le sue assegnazioni. */
  removePreset(id: string): void {
    const { presets, variables } = this.state.project;
    const assigned = mapPages(this.state.project, (nodes) =>
      mapTree(nodes, (node) => (node.presets.includes(id) ? { ...node, presets: node.presets.filter((other) => other !== id) } : node)),
    );
    this.commit({
      ...assigned,
      presets: presets.filter((preset) => preset.id !== id),
      variables: variables.map(({ values: { [id]: _removed, ...values }, ...variable }) => ({ ...variable, values })),
    });
  }

  /** Collega il campo del nodo alla variabile `name`, che può anche non esistere. Un nome vuoto lo scollega. */
  bind(id: string, field: CssProperty, name: string): void {
    const normalized = normalizeVariableName(name);
    if (!normalized) return this.unbind(id, field);
    this.update(id, (node) => ({
      ...node,
      bindings: { ...node.bindings, [field]: normalized },
    }));
  }

  /** Scollega il campo, che tiene l'ultimo valore avuto dalla variabile. */
  /**
   * Scollega il campo: la proprietà tiene il valore che la variabile le dava; se non
   * gliene dava uno, prende quello del CSS (o quello con cui si aggiunge), così la
   * sua card resta.
   */
  unbind(id: string, field: CssProperty): void {
    this.update(id, (node) => {
      const { [field]: _removed, ...bindings } = node.bindings;
      const def = cssProperty(field);
      const style = node.style[field] === undefined ? { ...node.style, [field]: def.cssDefault ?? def.initial } : node.style;
      return { ...node, bindings, style };
    });
  }

  /** Aggiunge o cambia una proprietà CSS del nodo. */
  setStyle(id: string, property: CssProperty, value: string): void {
    this.update(id, (node) => ({
      ...node,
      style: { ...node.style, [property]: value },
    }));
  }

  /** Toglie le proprietà dal nodo, coi loro collegamenti, in un passo solo. */
  removeStyle(id: string, ...properties: CssProperty[]): void {
    this.update(id, (node) => {
      const style = { ...node.style };
      const bindings = { ...node.bindings };
      for (const property of properties) {
        delete style[property];
        delete bindings[property];
      }
      return { ...node, style, bindings };
    });
  }

  /** Cambia sfondo o griglia della pagina aperta: non tocca gli elementi, niente da ridisporre. */
  setPage(patch: Partial<Pick<Page, "background" | "grid">>): void {
    this.updatePage(currentPage(this.state).id, patch);
  }

  /** Apre la pagina: la selezione si svuota. Non è un passo della cronologia. */
  setCurrentPage(id: string): void {
    if (id === this.state.pageId || !this.state.project.pages.some((page) => page.id === id)) return;
    this.emit({ pageId: id, selection: [], hovered: null });
  }

  /** Aggiunge una pagina vuota in fondo e la apre; ne restituisce l'id. */
  addPage(): string {
    const { pages } = this.state.project;
    const page = newPage(nextFreeName(pages.map((other) => other.name), "Pagina"));
    this.set({ project: { ...this.state.project, pages: [...pages, page] }, pageId: page.id, selection: [], hovered: null });
    return page.id;
  }

  /** Rinomina la pagina; un nome vuoto non vale. Dice se l'ha fatto. */
  renamePage(id: string, name: string): boolean {
    const trimmed = name.trim();
    if (!trimmed) return false;
    this.updatePage(id, { name: trimmed });
    return true;
  }

  /** Elimina la pagina coi suoi elementi; l'ultima resta. Se era aperta, si apre la vicina. */
  removePage(id: string): void {
    const { pages } = this.state.project;
    const index = pages.findIndex((page) => page.id === id);
    if (index < 0 || pages.length === 1) return;
    const rest = pages.filter((page) => page.id !== id);
    const open = id === this.state.pageId ? rest[Math.max(0, index - 1)].id : this.state.pageId;
    this.set({ project: { ...this.state.project, pages: rest }, pageId: open, selection: id === this.state.pageId ? [] : this.state.selection });
  }

  /** Da qui a `endGesture` le modifiche sono un passo solo della cronologia. */
  beginGesture(): void {
    this.inGesture = true;
    this.gestureRecorded = false;
  }

  endGesture(): void {
    // Un clic che ha mosso di zero non è un passo: si toglie, o annullare sembrerebbe non fare nulla.
    const start = this.past.at(-1);
    const unchanged = this.inGesture && this.gestureRecorded && start && JSON.stringify(start.project) === JSON.stringify(this.state.project);
    this.inGesture = false;
    this.lastLooseChange = 0;
    if (unchanged) {
      this.currentAt = this.past.pop()!.at;
      this.emit({});
    }
  }

  /** Torna al passo precedente della cronologia; dice se c'era. */
  undo(): boolean {
    return this.travel(this.past, this.future);
  }

  /** Rifà il passo annullato; dice se c'era. */
  redo(): boolean {
    return this.travel(this.future, this.past);
  }

  /** Va al passo `index` della cronologia (vedi `Timeline`), avanti o indietro di quanti passi servono. */
  goTo(index: number): void {
    const { steps, index: current } = this.getHistory();
    const target = steps[index];
    if (!target || index === current) return;
    this.past = steps.slice(0, index);
    this.future = steps.slice(index + 1).reverse();
    this.arrive(target);
  }

  /** La cronologia intera, da salvare insieme al progetto. */
  getHistory(): History {
    return { steps: [...this.past, this.snapshot(), ...[...this.future].reverse()], index: this.past.length };
  }

  /** Apre un progetto, con la sua cronologia se il file ne ha una; altrimenti la cronologia comincia da qui. */
  load(project: Project, filePath: string | null, history: History | null = null): void {
    this.commit(project, { pageId: project.pages[0].id, selection: [], hovered: null, filePath });
    this.past = history ? history.steps.slice(0, history.index) : [];
    this.future = history ? history.steps.slice(history.index + 1).reverse() : [];
    this.currentAt = history?.steps[history.index]?.at ?? Date.now();
    this.lastLooseChange = 0;
    this.emit({});
  }

  setFilePath(filePath: string): void {
    this.set({ filePath });
  }

  /** Vero se `id` sta dentro uno dei gruppi `groups`. */
  private isInside(id: string, groups: Set<string>): boolean {
    return (ancestorsOf(this.nodes(), id) ?? []).some((ancestor) => groups.has(ancestor.id));
  }

  /** Gli id che non stanno dentro un altro di `ids`, e che esistono. */
  private topmost(ids: string[]): string[] {
    const set = new Set(ids);
    return ids.filter((id) => this.getNode(id) && !this.isInside(id, set));
  }

  private drawOrder(id: string): number {
    let i = 0;
    let found = -1;
    mapTree(this.nodes(), (node) => {
      if (node.id === id) found = i;
      i++;
      return node;
    });
    return found;
  }

  /** I nodi della pagina aperta. */
  private nodes(): SceneNode[] {
    return currentPage(this.state).nodes;
  }

  private updatePage(id: string, patch: Partial<Omit<Page, "id" | "nodes">>): void {
    const { project } = this.state;
    this.set({ project: { ...project, pages: project.pages.map((page) => (page.id === id ? { ...page, ...patch } : page)) } });
  }

  /** Nuovi nodi per la pagina aperta. */
  private setProject(nodes: SceneNode[], patch: Partial<ProjectState> = {}): void {
    const { project } = this.state;
    const pageId = currentPage(this.state).id;
    this.commit({ ...project, pages: project.pages.map((page) => (page.id === pageId ? { ...page, nodes } : page)) }, patch);
  }

  /**
   * Il progetto, in ogni pagina: un gruppo non resta mai vuoto (se perde l'ultimo
   * figlio sparisce), le proprietà collegate prendono il valore delle variabili, i
   * testi si rimisurano, poi il layout. Si rifà ogni pagina: preset e variabili
   * valgono in tutte.
   */
  private commit(base: Project, patch: Partial<ProjectState> = {}): void {
    const { measureText } = this.options;
    const project = mapPages(base, (nodes) => {
      const bound = applyBindings(base, pruneEmptyGroups(nodes), this.options);
      // Lo stile di un testo ne cambia la misura: si rimisura prima del layout.
      const measured = measureText ? mapTree(bound, (node) => (node.type === "text" ? { ...node, ...measureText(node) } : node)) : bound;
      return layoutNodes(measured);
    });
    const page = currentPage({ project, pageId: patch.pageId ?? this.state.pageId });
    const selection = (patch.selection ?? this.state.selection).filter((id) => findNode(page.nodes, id));
    this.set({ ...patch, project, selection });
  }

  /** Preset e variabili cambiano i campi collegati: si ricalcola tutto. */
  private setVariables(patch: Partial<Pick<Project, "presets" | "variables">>): void {
    this.commit({ ...this.state.project, ...patch });
  }

  /** Toglie l'ultimo passo da `from`, ci porta il progetto e mette lo stato di ora in `to`. */
  private travel(from: HistoryStep[], to: HistoryStep[]): boolean {
    const target = from.pop();
    if (!target) return false;
    to.push(this.snapshot());
    this.arrive(target);
    return true;
  }

  /** Porta progetto e selezione al passo, senza metterlo in cronologia: ci si muove dentro, non la si allunga. */
  private arrive(step: HistoryStep): void {
    this.lastLooseChange = 0;
    this.currentAt = step.at;
    // La pagina aperta resta, se c'è ancora; la selezione vale solo se sta in quella.
    const pageId = currentPage({ project: step.project, pageId: this.state.pageId }).id;
    const page = currentPage({ project: step.project, pageId });
    const selection = step.selection.filter((id) => findNode(page.nodes, id));
    this.emit({ project: step.project, pageId, selection });
  }

  private snapshot(): HistoryStep {
    return { project: this.state.project, selection: this.state.selection, at: this.currentAt };
  }

  /** Mette in cronologia lo stato di prima di una modifica del progetto, se è l'inizio di un passo. */
  private record(): void {
    if (this.inGesture) {
      if (this.gestureRecorded) return;
      this.gestureRecorded = true;
    } else {
      const now = Date.now();
      const merge = now - this.lastLooseChange < MERGE_WINDOW;
      this.lastLooseChange = now;
      if (merge) return;
    }
    this.past.push(this.snapshot());
    if (this.past.length > HISTORY_LIMIT) this.past.shift();
    this.future = [];
  }

  private set(patch: Partial<ProjectState>): void {
    if (patch.project && patch.project !== this.state.project) {
      this.record();
      this.currentAt = Date.now();
    }
    this.emit(patch);
  }

  /** Applica `patch` senza toccare la cronologia, ne aggiorna il disegno e avvisa. */
  private emit(patch: Partial<ProjectState>): void {
    const times = [...this.past.map((step) => step.at), this.currentAt, ...[...this.future].reverse().map((step) => step.at)];
    const { timeline } = this.state;
    const same = timeline.index === this.past.length && timeline.times.length === times.length && timeline.times.every((time, i) => time === times[i]);
    this.state = { ...this.state, ...patch, timeline: same ? timeline : { times, index: this.past.length } };
    this.listeners.forEach((listener) => listener());
  }
}
