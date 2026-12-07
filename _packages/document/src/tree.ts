import type { GroupNode, SceneNode } from "./model";

export interface Point {
  x: number;
  y: number;
}

/** Posizione e rotazione di un sistema di coordinate rispetto al mondo. */
export interface Transform {
  x: number;
  y: number;
  rotation: number;
}

export const IDENTITY: Transform = { x: 0, y: 0, rotation: 0 };

/** Il punto `p`, espresso in `t`, nelle coordinate in cui è espresso `t`. */
export function apply(t: Transform, p: Point): Point {
  const cos = Math.cos(t.rotation);
  const sin = Math.sin(t.rotation);
  return { x: t.x + p.x * cos - p.y * sin, y: t.y + p.x * sin + p.y * cos };
}

/** L'inverso di `apply`. */
export function unapply(t: Transform, p: Point): Point {
  const dx = p.x - t.x;
  const dy = p.y - t.y;
  const cos = Math.cos(t.rotation);
  const sin = Math.sin(t.rotation);
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

/** `child` (relativo a `parent`) composto con `parent`. */
export function compose(parent: Transform, child: Transform): Transform {
  return { ...apply(parent, child), rotation: parent.rotation + child.rotation };
}

/** `t` espresso rispetto a `parent` invece che al mondo. */
export function relativeTo(parent: Transform, t: Transform): Transform {
  return { ...unapply(parent, t), rotation: t.rotation - parent.rotation };
}

export interface ResolvedNode {
  node: SceneNode;
  /** Il nodo con `x`, `y` e `rotation` nel mondo invece che nel gruppo. */
  world: SceneNode;
  parent: GroupNode | null;
  /** Trasformazione del gruppo genitore nel mondo. */
  parentTransform: Transform;
  depth: number;
  /** Nascosto lui o un antenato. */
  hidden: boolean;
  /** Bloccato lui o un antenato. */
  locked: boolean;
}

/** Tutti i nodi in ordine di disegno (il gruppo prima dei suoi figli). */
export function resolve(page: { nodes: SceneNode[] }): ResolvedNode[] {
  const out: ResolvedNode[] = [];
  const visit = (nodes: SceneNode[], parent: GroupNode | null, parentTransform: Transform, depth: number, hidden: boolean, locked: boolean) => {
    for (const node of nodes) {
      const transform = compose(parentTransform, node);
      const resolved: ResolvedNode = {
        node,
        world: { ...node, ...transform },
        parent,
        parentTransform,
        depth,
        hidden: hidden || !node.visible,
        locked: locked || node.locked,
      };
      out.push(resolved);
      if (node.type === "group") visit(node.children, node, transform, depth + 1, resolved.hidden, resolved.locked);
    }
  };
  visit(page.nodes, null, IDENTITY, 0, false, false);
  return out;
}

export function findNode(nodes: SceneNode[], id: string): SceneNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.type === "group") {
      const found = findNode(node.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

/** Gli antenati del nodo, dalla radice al genitore; `undefined` se il nodo non c'è. */
export function ancestorsOf(nodes: SceneNode[], id: string, path: GroupNode[] = []): GroupNode[] | undefined {
  for (const node of nodes) {
    if (node.id === id) return path;
    if (node.type === "group") {
      const found = ancestorsOf(node.children, id, [...path, node]);
      if (found) return found;
    }
  }
  return undefined;
}

/** Il genitore del nodo: `null` alla radice, `undefined` se il nodo non c'è. */
export function parentOf(nodes: SceneNode[], id: string): GroupNode | null | undefined {
  const ancestors = ancestorsOf(nodes, id);
  return ancestors && (ancestors[ancestors.length - 1] ?? null);
}

/** Trasformazione nel mondo del sistema di coordinate dei figli di `groupId` (`null` = radice). */
export function frameOf(nodes: SceneNode[], groupId: string | null): Transform {
  if (groupId === null) return IDENTITY;
  const ancestors = ancestorsOf(nodes, groupId) ?? [];
  const group = findNode(nodes, groupId);
  return [...ancestors, ...(group ? [group] : [])].reduce<Transform>((t, node) => compose(t, node), IDENTITY);
}

/** Copia del nodo con id nuovi, anche per tutto il suo contenuto. */
export function cloneNode(node: SceneNode): SceneNode {
  const copy = { ...node, id: crypto.randomUUID() };
  return copy.type === "group" ? { ...copy, children: copy.children.map(cloneNode) } : copy;
}

/** Applica `fn` a ogni nodo, dal basso: i figli di un gruppo sono già trasformati. */
export function mapTree(nodes: SceneNode[], fn: (node: SceneNode) => SceneNode): SceneNode[] {
  return nodes.map((node) => fn(node.type === "group" ? { ...node, children: mapTree(node.children, fn) } : node));
}

export function removeFromTree(nodes: SceneNode[], ids: Set<string>): SceneNode[] {
  return nodes
    .filter((node) => !ids.has(node.id))
    .map((node) => (node.type === "group" ? { ...node, children: removeFromTree(node.children, ids) } : node));
}

/** Inserisce `inserted` nei figli di `parentId` (`null` = radice) a partire da `index`. */
export function insertIntoTree(nodes: SceneNode[], parentId: string | null, index: number, inserted: SceneNode[]): SceneNode[] {
  if (parentId === null) return [...nodes.slice(0, index), ...inserted, ...nodes.slice(index)];
  return mapTree(nodes, (node) =>
    node.id === parentId && node.type === "group"
      ? { ...node, children: [...node.children.slice(0, index), ...inserted, ...node.children.slice(index)] }
      : node,
  );
}

export function childrenOf(nodes: SceneNode[], parentId: string | null): SceneNode[] {
  if (parentId === null) return nodes;
  const parent = findNode(nodes, parentId);
  return parent?.type === "group" ? parent.children : [];
}

/** Angoli del box di `node` nelle coordinate del suo genitore. */
export function cornersInParent(node: SceneNode): Point[] {
  return [
    { x: 0, y: 0 },
    { x: node.width, y: 0 },
    { x: node.width, y: node.height },
    { x: 0, y: node.height },
  ].map((p) => apply(node, p));
}

/** Toglie i gruppi rimasti senza figli, anche quelli svuotati dalla rimozione di un gruppo vuoto. */
export function pruneEmptyGroups(nodes: SceneNode[]): SceneNode[] {
  return nodes.flatMap((node): SceneNode[] => {
    if (node.type !== "group") return [node];
    const children = pruneEmptyGroups(node.children);
    if (!children.length) return [];
    return [children.length === node.children.length && children.every((c, i) => c === node.children[i]) ? node : { ...node, children }];
  });
}
