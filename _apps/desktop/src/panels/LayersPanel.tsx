import { ancestorsOf, childrenOf, currentPage, findNode, isFlex, parentOf, type NodeType, type ProjectStore, type SceneNode } from "@csuite/document";
import { ActionIcon, Group, ScrollArea, Text, TextInput, Tree, useTree, type TreeNodeData } from "@mantine/core";
import type { TreeDragDropPayload } from "@mantine/core";
import {
  IconChevronDown,
  IconChevronRight,
  IconCircle,
  IconEye,
  IconEyeOff,
  IconLayoutDistributeHorizontal,
  IconLine,
  IconLock,
  IconLockOpen,
  IconSquare,
  IconTypography,
  IconVectorTriangle,
} from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import { useProjectState } from "../project/useProject";
import classes from "./LayersPanel.module.css";

const ICONS: Record<Exclude<NodeType, "group">, typeof IconSquare> = {
  rectangle: IconSquare,
  ellipse: IconCircle,
  line: IconLine,
  text: IconTypography,
};

/** Il nodo in cima alla lista è quello disegnato sopra: l'ordine è rovesciato. */
function toTreeData(nodes: SceneNode[]): TreeNodeData[] {
  return [...nodes].reverse().map((node) => ({
    value: node.id,
    label: node.name,
    children: node.type === "group" ? toTreeData(node.children) : undefined,
  }));
}

export function LayersPanel({ store }: { store: ProjectStore }) {
  const state = useProjectState(store);
  const { selection } = state;
  const page = currentPage(state);
  const data = useMemo(() => toTreeData(page.nodes), [page.nodes]);
  const tree = useTree({ multiple: true });
  const [renaming, setRenaming] = useState<string | null>(null);

  // I gruppi che contengono la selezione si aprono da soli.
  useEffect(() => {
    selection.forEach((id) => ancestorsOf(page.nodes, id)?.forEach((ancestor) => tree.expand(ancestor.id)));
  }, [selection]);

  const onDragDrop = ({ draggedNode, targetNode, position }: TreeDragDropPayload) => {
    const target = findNode(page.nodes, targetNode);
    if (!target) return;
    if (position === "inside") {
      if (target.type === "group") store.move([draggedNode], target.id, target.children.length);
      return;
    }
    const parentId = parentOf(page.nodes, targetNode)?.id ?? null;
    const index = childrenOf(page.nodes, parentId).indexOf(target);
    // "before" è sopra nella lista, cioè dopo nell'ordine di disegno.
    store.move([draggedNode], parentId, position === "before" ? index + 1 : index);
  };

  return (
    <ScrollArea h="100%">
      <Tree
        data={data}
        tree={tree}
        levelOffset="md"
        selectOnClick={false}
        expandOnClick={false}
        onDragDrop={onDragDrop}
        allowDrop={({ targetNode, position }) => position !== "inside" || findNode(page.nodes, targetNode)?.type === "group"}
        renderNode={({ node: item, expanded, hasChildren, elementProps, tree }) => {
          const node = findNode(page.nodes, item.value);
          if (!node) return null;
          const Icon = node.type === "group" ? (isFlex(node) ? IconLayoutDistributeHorizontal : IconVectorTriangle) : ICONS[node.type];
          const selected = selection.includes(node.id);
          const toggle = (patch: Partial<SceneNode>) => store.update(node.id, (current) => ({ ...current, ...patch }) as SceneNode);
          return (
            <Group
              {...elementProps}
              className={`${elementProps.className} ${classes.row}`}
              data-selected={selected || undefined}
              data-dimmed={!node.visible || undefined}
              gap={4}
              wrap="nowrap"
              onClick={(event) => {
                if (event.shiftKey) store.select(selected ? selection.filter((id) => id !== node.id) : [...selection, node.id]);
                else store.select([node.id]);
              }}
              onMouseEnter={() => store.hover(node.id)}
              onMouseLeave={() => store.hover(null)}
            >
              {hasChildren ? (
                <ActionIcon
                  size="xs"
                  variant="transparent"
                  color="gray"
                  aria-label={expanded ? "Chiudi" : "Apri"}
                  onClick={(event) => {
                    event.stopPropagation();
                    tree.toggleExpanded(node.id);
                  }}
                >
                  {expanded ? <IconChevronDown size={12} /> : <IconChevronRight size={12} />}
                </ActionIcon>
              ) : (
                <span className={classes.spacer} />
              )}
              <Icon size={14} stroke={1.5} className={classes.icon} />
              {renaming === node.id ? (
                <TextInput
                  size="xs"
                  className={classes.name}
                  defaultValue={node.name}
                  autoFocus
                  onFocus={(event) => event.currentTarget.select()}
                  onClick={(event) => event.stopPropagation()}
                  onBlur={(event) => {
                    const name = event.currentTarget.value.trim();
                    if (name) toggle({ name });
                    setRenaming(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                    if (event.key === "Escape") setRenaming(null);
                  }}
                />
              ) : (
                <Text size="xs" truncate className={classes.name} onDoubleClick={() => setRenaming(node.id)}>
                  {node.name}
                </Text>
              )}
              <ActionIcon
                size="xs"
                variant="transparent"
                color="gray"
                className={classes.action}
                data-active={node.locked || undefined}
                aria-label={node.locked ? "Sblocca" : "Blocca"}
                onClick={(event) => {
                  event.stopPropagation();
                  toggle({ locked: !node.locked });
                }}
              >
                {node.locked ? <IconLock size={12} /> : <IconLockOpen size={12} />}
              </ActionIcon>
              <ActionIcon
                size="xs"
                variant="transparent"
                color="gray"
                className={classes.action}
                data-active={!node.visible || undefined}
                aria-label={node.visible ? "Nascondi" : "Mostra"}
                onClick={(event) => {
                  event.stopPropagation();
                  toggle({ visible: !node.visible });
                }}
              >
                {node.visible ? <IconEye size={12} /> : <IconEyeOff size={12} />}
              </ActionIcon>
            </Group>
          );
        }}
      />
    </ScrollArea>
  );
}
