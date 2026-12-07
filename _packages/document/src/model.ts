import type { Bindings } from "./bindings";

/** Colore `#rrggbb`. */
export type Paint = string;

export type Align = "start" | "center" | "end" | "stretch";
export type AlignSelf = "auto" | Align;
export type Justify = "start" | "center" | "end" | "space-between";
export type Sizing = "hug" | "fixed";

/**
 * Ogni nodo vive in un box locale `[0, width] × [0, height]`, posizionato con
 * l'origine in `(x, y)` e ruotato di `rotation` radianti attorno all'origine.
 * `x`, `y` e `rotation` sono relativi al gruppo che lo contiene.
 */
interface NodeBase {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible: boolean;
  /** Un nodo bloccato non si prende dal canvas, solo dai livelli. */
  locked: boolean;
  /** `flex-grow` dentro un gruppo flex; ignorato altrove. */
  grow: number;
  /** `align-self` dentro un gruppo flex; ignorato altrove. */
  alignSelf: AlignSelf;
  /**
   * Id dei preset assegnati, in ordine di cascata: come nel CSS, a parità di
   * variabile vince l'ultimo. Valgono anche per i discendenti.
   */
  presets: string[];
  /** Campi collegati a una variabile: il loro valore viene dalla variabile. */
  bindings: Bindings;
}

export interface ShapeNode extends NodeBase {
  type: "rectangle" | "ellipse";
  fill: Paint | null;
  stroke: Paint | null;
  strokeWidth: number;
}

/** Segmento da `(0, 0)` a `(width, 0)` nel box locale: `height` è sempre 0. */
export interface LineNode extends NodeBase {
  type: "line";
  stroke: Paint;
  strokeWidth: number;
}

/** `width` e `height` sono le misure del testo renderizzato, non un vincolo. */
export interface TextNode extends NodeBase {
  type: "text";
  text: string;
  fontSize: number;
  fill: Paint;
}

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * `free`: i figli stanno dove sono. `flex`: i figli si dispongono come in un
 * contenitore CSS flexbox. I parametri flex restano anche in modalità `free`.
 */
export interface GroupLayout {
  mode: "free" | "flex";
  direction: "row" | "column";
  wrap: boolean;
  /** Spazio fra i figli lungo la direzione. */
  gap: number;
  /** Spazio fra le righe quando i figli vanno a capo. */
  rowGap: number;
  padding: Padding;
  justify: Justify;
  align: Align;
}

export interface GroupNode extends NodeBase {
  type: "group";
  /** In ordine di disegno, come `Project.nodes`. */
  children: SceneNode[];
  layout: GroupLayout;
  /** Per asse: `hug` segue il contenuto, `fixed` tiene `width`/`height`. */
  sizing: { width: Sizing; height: Sizing };
  fill: Paint | null;
  stroke: Paint | null;
  strokeWidth: number;
  cornerRadius: number;
}

export type SceneNode = ShapeNode | LineNode | TextNode | GroupNode;
export type NodeType = SceneNode["type"];

/**
 * Un insieme di valori per le variabili. Non serve che li definisca tutti: un
 * elemento potrà averne più d'uno, e un preset definisce solo ciò che cambia.
 */
export interface Preset {
  id: string;
  name: string;
}

/**
 * Variabile senza tipo: il valore è testo, e lo interpreta il campo che la usa.
 * Gli slash nel nome la mettono in gruppi (`colori/primario`).
 */
export interface Variable {
  id: string;
  name: string;
  /** Per id del preset; un preset senza voce non definisce la variabile. */
  values: Record<string, string>;
}

export interface Project {
  /** In ordine di disegno: il primo sta sotto, l'ultimo sopra. */
  nodes: SceneNode[];
  /** Nessuno vale da solo: un preset agisce solo dove è assegnato. */
  presets: Preset[];
  variables: Variable[];
}

export const emptyProject = (): Project => ({ nodes: [], presets: [], variables: [] });

/** Campi comuni con il loro valore per un nodo nuovo. */
export const NODE_DEFAULTS = { rotation: 0, visible: true, locked: false, grow: 0, alignSelf: "auto", presets: [] as string[], bindings: {} as Bindings } satisfies Partial<NodeBase>;

export const defaultLayout = (): GroupLayout => ({
  mode: "free",
  direction: "row",
  wrap: false,
  gap: 0,
  rowGap: 0,
  padding: { top: 0, right: 0, bottom: 0, left: 0 },
  justify: "start",
  align: "start",
});

const NAMES: Record<NodeType, string> = {
  rectangle: "Rettangolo",
  ellipse: "Ellisse",
  line: "Linea",
  text: "Testo",
  group: "Gruppo",
};

/** Nome del prossimo nodo di quel tipo nel progetto: "Rettangolo 3" se ce ne sono già due. */
export function nextName(project: Project, type: NodeType): string {
  let count = 0;
  const visit = (nodes: SceneNode[]) =>
    nodes.forEach((node) => {
      if (node.type === type) count++;
      if (node.type === "group") visit(node.children);
    });
  visit(project.nodes);
  return `${NAMES[type]} ${count + 1}`;
}
