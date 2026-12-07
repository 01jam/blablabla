import type { GroupNode, Project, SceneNode } from "./model";
import { apply, cornersInParent } from "./tree";

interface Size {
  width?: number;
  height?: number;
}

/** Ricalcola dimensioni dei gruppi e posizioni dei figli dei gruppi flex. */
export function layoutProject(project: Project): Project {
  return { ...project, nodes: project.nodes.map((node) => layoutNode(node)) };
}

/** Solo questi tipi cambiano dimensione per `grow` e `stretch`: testo e linee hanno la loro. */
const resizable = (node: SceneNode) => node.rotation === 0 && (node.type === "rectangle" || node.type === "ellipse" || node.type === "group");

/** `forced` impone una dimensione su un asse, come fa un genitore flex con grow e stretch. */
function layoutNode(node: SceneNode, forced: Size = {}): SceneNode {
  if (node.type !== "group") {
    const width = forced.width ?? node.width;
    const height = forced.height ?? node.height;
    return resizable(node) && (width !== node.width || height !== node.height) ? { ...node, width, height } : node;
  }
  const children = node.children.map((child) => layoutNode(child));
  const group: GroupNode = {
    ...node,
    children,
    width: forced.width ?? node.width,
    height: forced.height ?? node.height,
    sizing: {
      width: forced.width !== undefined ? "fixed" : node.sizing.width,
      height: forced.height !== undefined ? "fixed" : node.sizing.height,
    },
  };
  const laidOut = group.layout.mode === "flex" ? layoutFlex(group) : layoutFree(group);
  // `sizing` forzato vale solo per questo passaggio: nel modello resta quello scelto.
  return { ...laidOut, sizing: node.sizing };
}

/** Box allineato agli assi del figlio nelle coordinate del gruppo. */
function extent(child: SceneNode) {
  const points = cornersInParent(child);
  const minX = Math.min(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  return {
    minX,
    minY,
    width: Math.max(...points.map((p) => p.x)) - minX,
    height: Math.max(...points.map((p) => p.y)) - minY,
  };
}

/** Gruppo libero: sugli assi `hug` il box abbraccia i figli visibili, che restano fermi nel mondo. */
function layoutFree(group: GroupNode): GroupNode {
  const visible = group.children.filter((child) => child.visible);
  if (!visible.length) return group;
  const boxes = visible.map(extent);
  const minX = Math.min(...boxes.map((b) => b.minX));
  const minY = Math.min(...boxes.map((b) => b.minY));
  const maxX = Math.max(...boxes.map((b) => b.minX + b.width));
  const maxY = Math.max(...boxes.map((b) => b.minY + b.height));
  const shiftX = group.sizing.width === "hug" ? minX : 0;
  const shiftY = group.sizing.height === "hug" ? minY : 0;
  const origin = apply(group, { x: shiftX, y: shiftY });
  return {
    ...group,
    x: origin.x,
    y: origin.y,
    width: group.sizing.width === "hug" ? maxX - minX : group.width,
    height: group.sizing.height === "hug" ? maxY - minY : group.height,
    children: group.children.map((child) => ({ ...child, x: child.x - shiftX, y: child.y - shiftY })),
  };
}

interface Item {
  child: SceneNode;
  main: number;
  cross: number;
}

/** Gruppo flex: un sottoinsieme di CSS flexbox (`align-content` sempre `start`). */
function layoutFlex(group: GroupNode): GroupNode {
  const { layout } = group;
  const row = layout.direction === "row";
  const { padding } = layout;
  const mainStart = row ? padding.left : padding.top;
  const mainPadding = row ? padding.left + padding.right : padding.top + padding.bottom;
  const crossStart = row ? padding.top : padding.left;
  const crossPadding = row ? padding.top + padding.bottom : padding.left + padding.right;
  const mainFixed = (row ? group.sizing.width : group.sizing.height) === "fixed";
  const crossFixed = (row ? group.sizing.height : group.sizing.width) === "fixed";
  const innerMain = (row ? group.width : group.height) - mainPadding;
  const innerCross = (row ? group.height : group.width) - crossPadding;

  const items: Item[] = group.children
    .filter((child) => child.visible)
    .map((child) => {
      const box = extent(child);
      return { child, main: row ? box.width : box.height, cross: row ? box.height : box.width };
    });

  // Righe: si va a capo solo con wrap e una dimensione principale fissa.
  const lines: Item[][] = [];
  let used = 0;
  for (const item of items) {
    const line = lines[lines.length - 1];
    if (line && !(layout.wrap && mainFixed && used + layout.gap + item.main > innerMain)) {
      line.push(item);
      used += layout.gap + item.main;
    } else {
      lines.push([item]);
      used = item.main;
    }
  }

  const lineMain = (line: Item[]) => line.reduce((sum, item) => sum + item.main, 0) + layout.gap * (line.length - 1);
  // grow: lo spazio libero della riga va ai figli in proporzione.
  if (mainFixed) {
    for (const line of lines) {
      const free = innerMain - lineMain(line);
      const growing = line.filter((item) => item.child.grow > 0 && resizable(item.child));
      const total = growing.reduce((sum, item) => sum + item.child.grow, 0);
      if (free > 0 && total > 0) growing.forEach((item) => (item.main += (free * item.child.grow) / total));
    }
  }

  const lineCrosses = lines.map((line) =>
    lines.length === 1 && crossFixed ? innerCross : Math.max(...line.map((item) => item.cross)),
  );
  const contentMain = Math.max(0, ...lines.map(lineMain));
  const contentCross = lineCrosses.reduce((sum, c) => sum + c, 0) + layout.rowGap * Math.max(0, lines.length - 1);
  const width = row ? (mainFixed ? group.width : contentMain + mainPadding) : crossFixed ? group.width : contentCross + crossPadding;
  const height = row ? (crossFixed ? group.height : contentCross + crossPadding) : mainFixed ? group.height : contentMain + mainPadding;

  const placed = new Map<string, SceneNode>();
  let crossCursor = crossStart;
  lines.forEach((line, i) => {
    const lineCross = lineCrosses[i];
    const free = mainFixed ? innerMain - lineMain(line) : 0;
    let mainCursor = mainStart;
    let spacing = layout.gap;
    if (layout.justify === "center") mainCursor += free / 2;
    if (layout.justify === "end") mainCursor += free;
    if (layout.justify === "space-between" && line.length > 1) spacing += free / (line.length - 1);

    for (const item of line) {
      const align = item.child.alignSelf === "auto" ? layout.align : item.child.alignSelf;
      if (align === "stretch" && resizable(item.child)) item.cross = lineCross;
      let crossOffset = 0;
      if (align === "center") crossOffset = (lineCross - item.cross) / 2;
      if (align === "end") crossOffset = lineCross - item.cross;

      const sized = resizeTo(item.child, row ? { width: item.main, height: item.cross } : { width: item.cross, height: item.main });
      const box = extent(sized);
      const slot = row
        ? { x: mainCursor, y: crossCursor + crossOffset }
        : { x: crossCursor + crossOffset, y: mainCursor };
      placed.set(sized.id, { ...sized, x: sized.x + slot.x - box.minX, y: sized.y + slot.y - box.minY });
      mainCursor += item.main + spacing;
    }
    crossCursor += lineCross + layout.rowGap;
  });

  return { ...group, width, height, children: group.children.map((child) => placed.get(child.id) ?? child) };
}

/** Il figlio con la dimensione assegnata dal flex, se è uno che si ridimensiona. */
function resizeTo(child: SceneNode, size: Required<Size>): SceneNode {
  if (!resizable(child)) return child;
  if (Math.abs(child.width - size.width) < 1e-9 && Math.abs(child.height - size.height) < 1e-9) return child;
  return layoutNode(child, size);
}
