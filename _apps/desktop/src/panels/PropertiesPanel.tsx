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
import { ColorInput, type ColorInputProps, Divider, Group, MultiSelect, NumberInput, SegmentedControl, Select, SimpleGrid, Stack, Switch, Text } from "@mantine/core";
import { useState, type ReactNode } from "react";
import { useProjectState } from "../project/useProject";
import { Bindable } from "./Bindable/Bindable";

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

const ARROWS = { top: "↑", right: "→", bottom: "↓", left: "←" } as const;

const toNumber = (value: number | string) => (typeof value === "number" ? value : 0);

type ColorFieldProps = Omit<ColorInputProps, "value" | "onChange" | "size" | "format"> & {
  value: string | null;
  /** Riceve solo `#rrggbb`, o `null` se il campo è stato svuotato. */
  onChange: (paint: string | null) => void;
};

/**
 * Campo colore che si può scrivere: mentre si scrive mostra il testo così com'è,
 * e al modello passano solo i valori completi. Controllato dal modello, un
 * `ColorInput` tornerebbe indietro a ogni tasto.
 */
function ColorField({ value, onChange, onBlur, ...props }: ColorFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <ColorInput
      size="xs"
      format="hex"
      {...props}
      value={draft ?? value ?? ""}
      onChange={(next) => {
        setDraft(next);
        if (!next) onChange(null);
        else if (/^#[0-9a-f]{6}$/i.test(next)) onChange(next);
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
    />
  );
}

/** Proprietà del nodo selezionato da solo: preset, colore del testo, gruppo (layout, dimensione, aspetto) e figlio di un gruppo flex. */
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
    <Stack gap="md">
      <Text size="sm" fw={600} truncate>
        {node.name}
      </Text>
      <Section title="Preset">
        {project.presets.length ? (
          <MultiSelect
            size="xs"
            aria-label="Preset"
            placeholder={node.presets.length ? undefined : "Nessuno"}
            description="Come nel CSS: a parità di variabile vince l'ultimo. Valgono anche per il contenuto."
            data={project.presets.map((preset) => ({ value: preset.id, label: preset.name }))}
            value={node.presets}
            onChange={(presets) => update({ presets })}
          />
        ) : (
          <Text size="xs">Crea un preset nel pannello Variabili per assegnarlo.</Text>
        )}
      </Section>
      {node.type === "text" && (
        <Section title="Testo">
          <Bindable store={store} node={node} field="fill" label="Colore">
            {(section) => (
              // Il testo ha sempre un colore: un campo vuoto non lo toglie.
              <ColorField label="Colore" placeholder="#000000" value={node.fill} onChange={(fill) => fill && update({ fill })} {...section} />
            )}
          </Bindable>
        </Section>
      )}
      {node.type === "group" && <GroupProperties group={node} store={store} />}
      {parent?.layout.mode === "flex" && (
        <Section title="Nel gruppo flex">
          <Field label="Riempi">
            <Bindable store={store} node={node} field="grow" ariaLabel="Riempi">
              {(section) => <NumberInput size="xs" aria-label="Riempi" min={0} value={node.grow} onChange={(value) => update({ grow: toNumber(value) })} {...section} />}
            </Bindable>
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
            <Bindable store={store} node={group} field="layout.gap" label="Gap">
              {(section) => <NumberInput size="xs" label="Gap" min={0} value={l.gap} onChange={(value) => layout({ gap: toNumber(value) })} {...section} />}
            </Bindable>
            {l.wrap && (
              <Bindable store={store} node={group} field="layout.rowGap" label="Gap righe">
                {(section) => <NumberInput size="xs" label="Gap righe" min={0} value={l.rowGap} onChange={(value) => layout({ rowGap: toNumber(value) })} {...section} />}
              </Bindable>
            )}
          </SimpleGrid>
          <Field label="Padding">
            <SimpleGrid cols={2} spacing={4}>
              {(["top", "right", "bottom", "left"] as const).map((side) => (
                <Bindable
                  key={side}
                  store={store}
                  node={group}
                  field={`layout.padding.${side}`}
                  ariaLabel={`Padding ${side}`}
                  leftSection={<Text size="xs">{ARROWS[side]}</Text>}
                >
                  {(section) => (
                    <NumberInput
                      size="xs"
                      min={0}
                      aria-label={`Padding ${side}`}
                      leftSection={<Text size="xs">{ARROWS[side]}</Text>}
                      value={l.padding[side]}
                      onChange={(value) => layout({ padding: { ...l.padding, [side]: toNumber(value) } })}
                      {...section}
                    />
                  )}
                </Bindable>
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
        <Bindable store={store} node={group} field="fill" label="Riempimento">
          {(section) => (
            <ColorField label="Riempimento" placeholder="Nessuno" value={group.fill} onChange={(fill) => update({ fill })} {...section} />
          )}
        </Bindable>
        <Group gap="xs" grow>
          <Bindable store={store} node={group} field="stroke" label="Bordo">
            {(section) => (
              <ColorField label="Bordo" placeholder="Nessuno" value={group.stroke} onChange={(stroke) => update({ stroke })} {...section} />
            )}
          </Bindable>
          <Bindable store={store} node={group} field="strokeWidth" label="Spessore">
            {(section) => <NumberInput size="xs" label="Spessore" min={0} value={group.strokeWidth} onChange={(value) => update({ strokeWidth: toNumber(value) })} {...section} />}
          </Bindable>
        </Group>
        <Bindable store={store} node={group} field="cornerRadius" label="Raggio">
          {(section) => <NumberInput size="xs" label="Raggio" min={0} value={group.cornerRadius} onChange={(value) => update({ cornerRadius: toNumber(value) })} {...section} />}
        </Bindable>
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
