import {
  findNode,
  parentOf,
  type Align,
  type AlignSelf,
  type GroupLayout,
  type GroupNode,
  type Justify,
  type ProjectStore,
  type SceneNode,
  type Sizing,
} from "@csuite/document";
import { ColorInput, Divider, Group, NumberInput, ScrollArea, SegmentedControl, Select, SimpleGrid, Stack, Switch, Text } from "@mantine/core";
import type { ReactNode } from "react";
import { useProjectState } from "../project/useProject";

const ALIGN: { value: Align; label: string }[] = [
  { value: "start", label: "Inizio" },
  { value: "center", label: "Centro" },
  { value: "end", label: "Fine" },
  { value: "stretch", label: "Estendi" },
];

const JUSTIFY: { value: Justify; label: string }[] = [
  { value: "start", label: "Inizio" },
  { value: "center", label: "Centro" },
  { value: "end", label: "Fine" },
  { value: "space-between", label: "Spazio" },
];

const SIZING: { value: Sizing; label: string }[] = [
  { value: "hug", label: "Adatta" },
  { value: "fixed", label: "Fissa" },
];

const toNumber = (value: number | string) => (typeof value === "number" ? value : 0);

/** Il campo colore passa anche valori a metà mentre si scrive: si salvano solo `#rrggbb` o vuoto. */
const toPaint = (value: string, apply: (paint: string | null) => void) => {
  if (!value) apply(null);
  else if (/^#[0-9a-f]{6}$/i.test(value)) apply(value);
};

/** Proprietà del nodo selezionato da solo: gruppo (layout, dimensione, aspetto) e figlio di un gruppo flex. */
export function PropertiesPanel({ store }: { store: ProjectStore }) {
  const { project, selection } = useProjectState(store);
  const node = selection.length === 1 ? findNode(project.nodes, selection[0]) : undefined;
  if (!node) {
    return (
      <Text size="xs">
        Seleziona un livello.
      </Text>
    );
  }
  const parent = parentOf(project.nodes, node.id);
  const update = (patch: Partial<SceneNode>) => store.update(node.id, (current) => ({ ...current, ...patch }) as SceneNode);

  return (
    <ScrollArea h="100%">
      <Stack gap="md">
        <Text size="sm" fw={600} truncate>
          {node.name}
        </Text>
        {node.type === "group" && <GroupProperties group={node} store={store} />}
        {parent?.layout.mode === "flex" && (
          <Section title="Nel gruppo flex">
            <Field label="Riempi">
              <NumberInput size="xs" min={0} value={node.grow} onChange={(value) => update({ grow: toNumber(value) })} />
            </Field>
            <Field label="Allineamento">
              <Select
                size="xs"
                allowDeselect={false}
                data={[{ value: "auto", label: "Come il gruppo" }, ...ALIGN]}
                value={node.alignSelf}
                onChange={(value) => value && update({ alignSelf: value as AlignSelf })}
              />
            </Field>
          </Section>
        )}
      </Stack>
    </ScrollArea>
  );
}

function GroupProperties({ group, store }: { group: GroupNode; store: ProjectStore }) {
  const update = (patch: Partial<GroupNode>) => store.update<GroupNode>(group.id, (current) => ({ ...current, ...patch }));
  const layout = (patch: Partial<GroupLayout>) =>
    store.update<GroupNode>(group.id, (current) => ({ ...current, layout: { ...current.layout, ...patch } }));
  const { layout: l } = group;

  return (
    <>
      <Section title="Layout">
        <SegmentedControl
          size="xs"
          fullWidth
          data={[
            { value: "free", label: "Libero" },
            { value: "flex", label: "Flex" },
          ]}
          value={l.mode}
          onChange={(mode) => layout({ mode: mode as GroupLayout["mode"] })}
        />
        <Field label="Larghezza">
          <SegmentedControl size="xs" fullWidth data={SIZING} value={group.sizing.width} onChange={(width) => update({ sizing: { ...group.sizing, width: width as Sizing } })} />
        </Field>
        <Field label="Altezza">
          <SegmentedControl size="xs" fullWidth data={SIZING} value={group.sizing.height} onChange={(height) => update({ sizing: { ...group.sizing, height: height as Sizing } })} />
        </Field>
      </Section>

      {l.mode === "flex" && (
        <Section title="Flex">
          <Field label="Direzione">
            <SegmentedControl
              size="xs"
              fullWidth
              data={[
                { value: "row", label: "Riga" },
                { value: "column", label: "Colonna" },
              ]}
              value={l.direction}
              onChange={(direction) => layout({ direction: direction as GroupLayout["direction"] })}
            />
          </Field>
          <Switch size="xs" label="A capo" checked={l.wrap} onChange={(event) => layout({ wrap: event.currentTarget.checked })} />
          <SimpleGrid cols={2} spacing="xs">
            <NumberInput size="xs" label="Gap" min={0} value={l.gap} onChange={(value) => layout({ gap: toNumber(value) })} />
            {l.wrap && <NumberInput size="xs" label="Gap righe" min={0} value={l.rowGap} onChange={(value) => layout({ rowGap: toNumber(value) })} />}
          </SimpleGrid>
          <Field label="Padding">
            <SimpleGrid cols={4} spacing={4}>
              {(["top", "right", "bottom", "left"] as const).map((side) => (
                <NumberInput
                  key={side}
                  size="xs"
                  min={0}
                  aria-label={`Padding ${side}`}
                  leftSection={<Text size="xs">{{ top: "↑", right: "→", bottom: "↓", left: "←" }[side]}</Text>}
                  hideControls
                  value={l.padding[side]}
                  onChange={(value) => layout({ padding: { ...l.padding, [side]: toNumber(value) } })}
                />
              ))}
            </SimpleGrid>
          </Field>
          <Field label="Distribuzione">
            <SegmentedControl size="xs" fullWidth data={JUSTIFY} value={l.justify} onChange={(justify) => layout({ justify: justify as Justify })} />
          </Field>
          <Field label="Allineamento">
            <SegmentedControl size="xs" fullWidth data={ALIGN} value={l.align} onChange={(align) => layout({ align: align as Align })} />
          </Field>
        </Section>
      )}

      <Section title="Aspetto">
        <ColorInput size="xs" label="Riempimento" placeholder="Nessuno" value={group.fill ?? ""} format="hex" onChange={(value) => toPaint(value, (fill) => update({ fill }))} />
        <Group gap="xs" grow>
          <ColorInput size="xs" label="Bordo" placeholder="Nessuno" value={group.stroke ?? ""} format="hex" onChange={(value) => toPaint(value, (stroke) => update({ stroke }))} />
          <NumberInput size="xs" label="Spessore" min={0} value={group.strokeWidth} onChange={(value) => update({ strokeWidth: toNumber(value) })} />
        </Group>
        <NumberInput size="xs" label="Raggio" min={0} value={group.cornerRadius} onChange={(value) => update({ cornerRadius: toNumber(value) })} />
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="xs">
      <Divider label={title} labelPosition="left" />
      {children}
    </Stack>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack gap={2}>
      <Text size="xs">
        {label}
      </Text>
      {children}
    </Stack>
  );
}
