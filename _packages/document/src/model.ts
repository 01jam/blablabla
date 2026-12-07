import type { Style } from "./css";

/**
 * Ogni nodo vive in un box locale `[0, width] × [0, height]`, posizionato con
 * l'origine in `(x, y)` e ruotato di `rotation` radianti attorno all'origine.
 * `x`, `y` e `rotation` sono relativi al gruppo che lo contiene. Tutto il resto
 * dell'aspetto e del layout sta in `style`, come CSS.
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
  /** Le proprietà CSS aggiunte, coi valori come testo CSS. */
  style: Style;
  /**
   * Id dei preset assegnati, in ordine di cascata: come nel CSS, a parità di
   * variabile vince l'ultimo. Valgono anche per i discendenti.
   */
  presets: string[];
  /** Proprietà collegate a una variabile, per nome: il loro valore viene dalla variabile. */
  bindings: Style;
}

export interface ShapeNode extends NodeBase {
  type: "rectangle" | "ellipse";
}

/** Segmento da `(0, 0)` a `(width, 0)` nel box locale: `height` è sempre 0. */
export interface LineNode extends NodeBase {
  type: "line";
}

/** `width` e `height` sono le misure del testo renderizzato, non un vincolo. */
export interface TextNode extends NodeBase {
  type: "text";
  text: string;
}

/** Con `display: flex` dispone i figli come un contenitore flexbox; altrimenti restano dove sono. */
export interface GroupNode extends NodeBase {
  type: "group";
  /** In ordine di disegno, come `Page.nodes`. */
  children: SceneNode[];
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
  /** Valore base: vale dove nessun preset della cascata definisce la variabile. Vuoto = nessuno. */
  value: string;
  /** Per id del preset; un preset senza voce non definisce la variabile. */
  values: Record<string, string>;
}

/** Il documento: le sue pagine, e preset e variabili, che valgono in tutte. */
export interface Project {
  /** Almeno una, nell'ordine in cui si elencano. */
  pages: Page[];
  /** Nessuno vale da solo: un preset agisce solo dove è assegnato. */
  presets: Preset[];
  variables: Variable[];
}

/** Una pagina del documento: i suoi elementi, lo sfondo e la griglia a puntini. */
export interface Page {
  id: string;
  name: string;
  /** In ordine di disegno: il primo sta sotto, l'ultimo sopra. */
  nodes: SceneNode[];
  /** Colore CSS; `null` segue il tema dell'app. */
  background: string | null;
  grid: { visible: boolean; color: string };
}

/** Sfondo e griglia di una pagina nuova. */
export const PAGE_DEFAULTS: Pick<Page, "background" | "grid"> = { background: null, grid: { visible: false, color: "rgba(128, 128, 128, 0.1)" } };

export const newPage = (name: string): Page => ({ id: crypto.randomUUID(), name, nodes: [], ...PAGE_DEFAULTS });

export const emptyProject = (): Project => ({ pages: [newPage("Pagina 1")], presets: [], variables: [] });

/** Campi comuni con il loro valore per un nodo nuovo. */
export const NODE_DEFAULTS = { rotation: 0, visible: true, locked: false, style: {} as Style, presets: [] as string[], bindings: {} as Style } satisfies Partial<NodeBase>;

const NAMES: Record<NodeType, string> = {
  rectangle: "Rettangolo",
  ellipse: "Ellisse",
  line: "Linea",
  text: "Testo",
  group: "Gruppo",
};

/** Nome del prossimo nodo di quel tipo nella pagina: "Rettangolo 3" se ce ne sono già due. */
export function nextName(page: Pick<Page, "nodes">, type: NodeType): string {
  let count = 0;
  const visit = (nodes: SceneNode[]) =>
    nodes.forEach((node) => {
      if (node.type === type) count++;
      if (node.type === "group") visit(node.children);
    });
  visit(page.nodes);
  return `${NAMES[type]} ${count + 1}`;
}
