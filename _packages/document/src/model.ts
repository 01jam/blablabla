/** Colore `#rrggbb`. */
export type Paint = string;

/**
 * Ogni nodo vive in un box locale `[0, width] × [0, height]`, posizionato con
 * l'origine in `(x, y)` e ruotato di `rotation` radianti attorno all'origine.
 */
interface NodeBase {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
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

export type SceneNode = ShapeNode | LineNode | TextNode;
export type NodeType = SceneNode["type"];

/** I nodi sono in ordine di disegno: il primo sta sotto, l'ultimo sopra. */
export interface Project {
  nodes: SceneNode[];
}

export const emptyProject = (): Project => ({ nodes: [] });

const NAMES: Record<NodeType, string> = {
  rectangle: "Rettangolo",
  ellipse: "Ellisse",
  line: "Linea",
  text: "Testo",
};

/** Nome del prossimo nodo di quel tipo: "Rettangolo 3" se ce ne sono già due. */
export function nextName(project: Project, type: NodeType): string {
  const count = project.nodes.filter((node) => node.type === type).length;
  return `${NAMES[type]} ${count + 1}`;
}
