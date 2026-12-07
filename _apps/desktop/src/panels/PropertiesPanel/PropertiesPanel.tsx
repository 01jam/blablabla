import {
  applicableProperties,
  CSS_FAMILY_LABELS,
  CSS_PROPERTIES,
  currentPage,
  cssProperty,
  DISPLAY_PROPERTIES,
  findNode,
  isFlex,
  parentOf,
  parseLength,
  sizingOf,
  type CssFamily,
  type CssProperty,
  type CssPropertyDef,
  type ProjectStore,
  type SceneNode,
} from "@csuite/document";
import { ActionIcon, Divider, Group, MultiSelect, NumberInput, Paper, SegmentedControl, Select, Stack, Text, TextInput } from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import { useProjectState } from "../../project/useProject";
import { BindingPill, BindTrigger } from "../Bindable/Bindable";
import { alignIcons } from "./alignIcons";
import { PropertyEditor } from "./editors";
import { PageProperties } from "./PageProperties";
import { FieldGrid } from "./FieldGrid";
import classes from "./PropertiesPanel.module.css";

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Proprietà del nodo selezionato da solo: il tipo del gruppo in testa, i preset,
 * poi lo stile: le card sempre presenti (posizione, misure, rotazione), la card
 * `display` se il gruppo ne ha una, una card per ogni altra proprietà CSS aggiunta
 * e "Aggiungi proprietà".
 */
export function PropertiesPanel({ store }: { store: ProjectStore }) {
  const state = useProjectState(store);
  const { project, selection } = state;
  const page = currentPage(state);
  const [search, setSearch] = useState("");
  const node = selection.length === 1 ? findNode(page.nodes, selection[0]) : undefined;
  if (!selection.length) return <PageProperties store={store} />;
  if (!node) return <Text size="xs">Più livelli selezionati.</Text>;
  const parent = parentOf(page.nodes, node.id) ?? null;
  const update = (patch: Partial<SceneNode>) => store.update(node.id, (current) => ({ ...current, ...patch }) as SceneNode);

  const isSet = (def: CssPropertyDef) => node.style[def.name] !== undefined || node.bindings[def.name] !== undefined;
  const own = CSS_PROPERTIES.filter((def) => !def.card);
  const present = own.filter(isSet);
  const addable = applicableProperties(node, parent).filter((def) => !def.card && !isSet(def));
  const families = Object.keys(CSS_FAMILY_LABELS) as CssFamily[];
  const hasDisplay = node.type === "group" && DISPLAY_PROPERTIES.some(isSet);

  return (
    <Stack gap="md">
      <Text size="sm" fw={600} truncate>
        {node.name}
      </Text>
      {node.type === "group" && <GroupType store={store} node={node} />}
      <Section title="Preset">
        {project.presets.length ? (
          <MultiSelect
            size="xs"
            aria-label="Preset"
            placeholder={node.presets.length ? undefined : "Nessuno"}
            description="Come nel CSS: a parità di variabile vince l'ultimo. Valgono anche per il contenuto."
            data={project.presets.map((preset) => ({
              value: preset.id,
              label: preset.name,
            }))}
            value={node.presets}
            onChange={(presets) => update({ presets })}
          />
        ) : (
          <Text size="xs">Crea un preset nel pannello Variabili per assegnarlo.</Text>
        )}
      </Section>
      <Section title="Stile">
        {/* In cima allo stile e sempre visibile mentre la colonna scorre. */}
        <div className={classes.addProperty}>
          <Select
            size="xs"
            aria-label="Aggiungi proprietà"
            placeholder="Aggiungi proprietà"
            searchable
            // Si scrive il nome e Invio aggiunge la prima che corrisponde.
            selectFirstOptionOnChange
            nothingFoundMessage="Nessuna proprietà"
            data={families
              .map((family) => ({
                group: CSS_FAMILY_LABELS[family],
                items: addable.filter((def) => def.family === family).map((def) => def.name),
              }))
              .filter((group) => group.items.length)}
            value={null}
            searchValue={search}
            onSearchChange={setSearch}
            // Si aggiunge alla scelta, anche quando il testo cercato coincide già con l'opzione.
            onOptionSubmit={(name) => {
              const def = addable.find((other) => other.name === name);
              if (def) store.setStyle(node.id, def.name, def.initial);
              setSearch("");
            }}
          />
        </div>
        <PositionCard node={node} parent={parent} update={update} />
        <SizeCard store={store} node={node} update={update} />
        <RotateCard node={node} update={update} />
        {hasDisplay && <DisplayCard store={store} node={node} />}
        {present.map((def) => (
          <PropertyCard key={def.name} store={store} node={node} def={def} />
        ))}
      </Section>
    </Stack>
  );
}

const DISPLAY_NAMES = DISPLAY_PROPERTIES.map((def) => def.name);

/** Il tipo del gruppo: Normale non aggiunge nulla, Layout aggiunge `display: flex`. Tornare a Normale toglie la card `display`. */
function GroupType({ store, node }: { store: ProjectStore; node: SceneNode }) {
  return (
    <SegmentedControl
      size="xs"
      fullWidth
      aria-label="Tipo"
      data={[
        { value: "normal", label: "Normale" },
        { value: "flex", label: "Layout" },
      ]}
      value={isFlex(node) ? "flex" : "normal"}
      onChange={(type) => (type === "flex" ? store.setStyle(node.id, "display", "flex") : store.removeStyle(node.id, ...DISPLAY_NAMES))}
    />
  );
}

interface CardProps {
  title: string;
  /** Per le proprietà che si tolgono: le card sempre presenti non hanno il cestino. */
  onRemove?: () => void;
  /** La proprietà da collegare a una variabile dall'icona in testa. */
  bind?: { store: ProjectStore; node: SceneNode; property: CssProperty };
  children: ReactNode;
}

/** Una card dello stile: titolo, collegamento e rimozione in testa, sotto i campi. */
function StyleCard({ title, onRemove, bind, children }: CardProps) {
  return (
    <Paper withBorder p="xs">
      <Stack gap={6}>
        <Group justify="space-between" wrap="nowrap" mih={22}>
          <Text size="xs" fw={600}>
            {title}
          </Text>
          <Group gap={6} wrap="nowrap">
            {bind && <BindTrigger {...bind} />}
            {onRemove && (
              <ActionIcon variant="default" size="sm" aria-label={`Rimuovi ${title}`} onClick={onRemove}>
                <IconTrash size={14} color="var(--mantine-color-red-text)" />
              </ActionIcon>
            )}
          </Group>
        </Group>
        {children}
      </Stack>
    </Paper>
  );
}

/** Una proprietà CSS aggiunta: il suo editor, o la variabile collegata. */
function PropertyCard({ store, node, def }: { store: ProjectStore; node: SceneNode; def: CssPropertyDef }) {
  return (
    <StyleCard title={def.name} onRemove={() => store.removeStyle(node.id, def.name)} bind={{ store, node, property: def.name }}>
      <PropertyValue store={store} node={node} def={def} />
    </StyleCard>
  );
}

/** Il valore di una proprietà: pill se è collegata, altrimenti l'editor, col valore del CSS se manca. */
function PropertyValue({ store, node, def }: { store: ProjectStore; node: SceneNode; def: CssPropertyDef }) {
  if (node.bindings[def.name] !== undefined) return <BindingPill store={store} node={node} property={def.name} />;
  const parent = parentOf(currentPage(store.getState()).nodes, node.id) ?? null;
  return (
    <PropertyEditor
      property={def.name}
      editor={def.editor}
      icons={alignIcons(def.name, node, parent)}
      value={node.style[def.name] ?? def.cssDefault ?? def.initial}
      onChange={(value) => store.setStyle(node.id, def.name, value)}
    />
  );
}

/**
 * `display` del gruppo, coi parametri flex che compaiono solo con `flex`: sono
 * proprietà CSS a sé, raccolte qui. `row-gap` serve solo andando a capo. Il cestino
 * toglie la card intera, come Normale nel tipo.
 */
function DisplayCard({ store, node }: { store: ProjectStore; node: SceneNode }) {
  const flex = isFlex(node);
  const wraps = node.style["flex-wrap"] === "wrap";
  const shown = DISPLAY_PROPERTIES.filter((def) => def.name !== "display" && flex && (def.name !== "row-gap" || wraps));
  return (
    <StyleCard title="display" onRemove={() => store.removeStyle(node.id, ...DISPLAY_NAMES)} bind={{ store, node, property: "display" }}>
      <PropertyValue store={store} node={node} def={cssProperty("display")} />
      {shown.map((def) => (
        <Stack key={def.name} gap={4}>
          <Group justify="space-between" wrap="nowrap">
            <Text size="xs">{def.name}</Text>
            <BindTrigger store={store} node={node} property={def.name} />
          </Group>
          <PropertyValue store={store} node={node} def={def} />
        </Stack>
      ))}
    </StyleCard>
  );
}

type Update = (patch: Partial<SceneNode>) => void;

/** Posizione nel gruppo, sempre presente. Dentro un gruppo flex la decide il layout. */
function PositionCard({ node, parent, update }: { node: SceneNode; parent: SceneNode | null; update: Update }) {
  const positioned = !(parent && isFlex(parent));
  return (
    <StyleCard title="x / y">
      <FieldGrid>
        <Field label="X" disabled={!positioned} value={node.x} onChange={(x) => update({ x })} />
        <Field label="Y" disabled={!positioned} value={node.y} onChange={(y) => update({ y })} />
      </FieldGrid>
    </StyleCard>
  );
}

/**
 * Misure, sempre presenti. In un gruppo sono `width`/`height`: `auto` (o niente)
 * abbraccia il contenuto, un valore in px lo fissa. I testi si misurano da soli, le
 * linee non hanno altezza.
 */
function SizeCard({ store, node, update }: { store: ProjectStore; node: SceneNode; update: Update }) {
  if (node.type === "group") {
    return (
      <StyleCard title="width / height">
        {/* Accanto a ogni misura c'è l'icona della variabile: le serve più spazio per stare affiancata. */}
        <FieldGrid minWidth={150}>
          {(["width", "height"] as const).map((axis) => (
            <GroupAxis key={axis} store={store} node={node} axis={axis} />
          ))}
        </FieldGrid>
      </StyleCard>
    );
  }
  return (
    <StyleCard title="width / height">
      <FieldGrid>
        <Field label="W" disabled={node.type === "text"} value={node.width} onChange={(width) => update({ width: Math.max(0, width) })} />
        <Field
          label="H"
          disabled={node.type === "text" || node.type === "line"}
          value={node.height}
          onChange={(height) => update({ height: Math.max(0, height) })}
        />
      </FieldGrid>
    </StyleCard>
  );
}

/**
 * Una misura del gruppo: px o `auto`, che toglie la proprietà. Con `auto` a destra
 * si legge la misura che il gruppo ha preso. Frecce su e giù: ±1 px, con Shift ±10.
 */
function GroupAxis({ store, node, axis }: { store: ProjectStore; node: SceneNode; axis: "width" | "height" }) {
  const [draft, setDraft] = useState<string | null>(null);
  const label = axis === "width" ? "W" : "H";
  if (node.bindings[axis] !== undefined) {
    return (
      <Group gap={4} wrap="nowrap">
        <div className={classes.grow}>
          <BindingPill store={store} node={node} property={axis} />
        </div>
        <BindTrigger store={store} node={node} property={axis} />
      </Group>
    );
  }
  const hug = sizingOf(node)[axis] === "hug";
  const text = draft ?? (hug ? "auto" : (node.style[axis] ?? "auto"));
  const commit = (next: string) => {
    if (next === "auto") store.removeStyle(node.id, axis);
    else {
      const length = parseLength(next);
      if (length !== undefined) store.setStyle(node.id, axis, `${round(Math.max(0, length))}px`);
    }
  };
  const valid = (next: string) => next === "auto" || parseLength(next) !== undefined;
  return (
    <Group gap={4} wrap="nowrap">
      <TextInput
        className={classes.grow}
        size="xs"
        aria-label={axis}
        placeholder="auto"
        leftSection={<Text size="xs">{label}</Text>}
        rightSection={
          hug && draft === null ? (
            <Text size="xs">
              {round(node[axis])}
            </Text>
          ) : undefined
        }
        rightSectionWidth={48}
        rightSectionPointerEvents="none"
        value={text}
        error={!valid(text.trim())}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setDraft(next);
          if (valid(next.trim())) commit(next.trim());
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          const current = parseLength(text) ?? node[axis];
          const next = `${round(current + (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 10 : 1))}px`;
          setDraft(next);
          commit(next);
        }}
      />
      <BindTrigger store={store} node={node} property={axis} />
    </Group>
  );
}

/** Rotazione in gradi, sempre presente. */
function RotateCard({ node, update }: { node: SceneNode; update: Update }) {
  return (
    <StyleCard title="rotate">
      <Field label="°" ariaLabel="Rotazione" value={(node.rotation * 180) / Math.PI} onChange={(degrees) => update({ rotation: (degrees * Math.PI) / 180 })} />
    </StyleCard>
  );
}

interface FieldProps {
  label: string;
  ariaLabel?: string;
  disabled?: boolean;
  value: number;
  onChange: (value: number) => void;
}

function Field({ label, ariaLabel, disabled, value, onChange }: FieldProps) {
  return (
    <NumberInput
      size="xs"
      aria-label={ariaLabel ?? label}
      placeholder="0"
      leftSection={<Text size="xs">{label}</Text>}
      hideControls
      decimalScale={2}
      disabled={disabled}
      value={round(value)}
      onChange={(next) => typeof next === "number" && onChange(next)}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="xs" className={classes.section}>
      <Divider label={title} labelPosition="left" />
      {children}
    </Stack>
  );
}
