import { isCssColor } from "@csuite/canvas";
import {
  presetNameError,
  presetNameInput,
  valueIn,
  variableNameError,
  variableNameInput,
  variableTree,
  type ProjectStore,
  type Preset,
  type Variable,
  type VariableTreeItem,
} from "@csuite/document";
import {
  ActionIcon,
  Box,
  Button,
  ColorSwatch,
  Group,
  Menu,
  Select,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import {
  IconChevronDown,
  IconChevronRight,
  IconDots,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { useMemo, useRef, useState } from "react";
import { useProjectState } from "../../project/useProject";
import classes from "./VariablesPanel.module.css";

/** Valore della scelta "Valori base" nel selettore: non è l'id di un preset (quelli sono UUID). */
const BASE = "base";

/** Variabili del documento, coi valori base o con quelli del preset scelto. */
export function VariablesPanel({ store }: { store: ProjectStore }) {
  const { project } = useProjectState(store);
  // `null`: si scrivono i valori base. Se il preset scelto sparisce (eliminato, o
  // file aperto) si torna ai valori base.
  const [presetId, setPresetId] = useState<string | null>(null);
  const preset: Preset | undefined = project.presets.find((t) => t.id === presetId);
  const tree = useMemo(
    () => variableTree(project.variables),
    [project.variables],
  );
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);

  const toggle = (path: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const renderItems = (items: VariableTreeItem[]) =>
    items.map((item) =>
      item.kind === "group" ? (
        <div key={`group:${item.path}`}>
          <Group
            gap={4}
            wrap="nowrap"
            className={classes.groupRow}
            onClick={() => toggle(item.path)}
          >
            {collapsed.has(item.path) ? (
              <IconChevronRight size={12} />
            ) : (
              <IconChevronDown size={12} />
            )}
            <Text size="xs" fw={600} truncate>
              {item.name}
            </Text>
          </Group>
          {!collapsed.has(item.path) && (
            <Box className={classes.children}>{renderItems(item.children)}</Box>
          )}
        </div>
      ) : (
        <VariableRow
          key={item.variable.id}
          store={store}
          variable={item.variable}
          label={item.name}
          preset={preset}
          renaming={renaming === item.variable.id}
          onRename={(on) => setRenaming(on ? item.variable.id : null)}
        />
      ),
    );

  return (
    <Stack gap="sm">
      <PresetBar
        store={store}
        presets={project.presets}
        preset={preset}
        onChange={setPresetId}
      />
      <Button size="xs" variant="default" leftSection={<IconPlus size={14} />} onClick={() => setPresetId(store.addPreset())}>
        Nuovo preset
      </Button>
      <Button size="xs" variant="default" leftSection={<IconPlus size={14} />} onClick={() => setRenaming(store.addVariable())}>
        Nuova variabile
      </Button>
      <Text size="xs">
        {preset
          ? `Valori di ${preset.name}: valgono negli elementi a cui è assegnato. Vuoto = vale il valore base.`
          : "Valori base: valgono dove nessun preset assegnato definisce la variabile."}
      </Text>
      {tree.length ? (
        <div>{renderItems(tree)}</div>
      ) : (
        <Text size="xs">
          Nessuna variabile. I nomi con lo slash, come colori/primario, le
          mettono in gruppi.
        </Text>
      )}
    </Stack>
  );
}

function PresetBar({
  store,
  presets,
  preset,
  onChange,
}: {
  store: ProjectStore;
  presets: Preset[];
  /** `undefined`: i valori base. */
  preset: Preset | undefined;
  onChange: (id: string | null) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const error = renaming && preset ? presetNameError(presets, draft, preset.id) : null;

  const cancelled = useRef(false);

  const commit = () => {
    if (preset && !cancelled.current && !error) store.renamePreset(preset.id, draft);
    setRenaming(false);
  };

  return (
    <Group gap={6} wrap="nowrap" align="flex-start">
      {renaming ? (
        <TextInput
          size="xs"
          className={classes.presetSelect}
          aria-label="Nome del preset"
          placeholder="Nome del preset"
          value={draft}
          error={error}
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(presetNameInput(event.currentTarget.value))}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !error) event.currentTarget.blur();
            if (event.key === "Escape") {
              cancelled.current = true;
              event.currentTarget.blur();
            }
          }}
        />
      ) : (
        <Select
          size="xs"
          className={classes.presetSelect}
          aria-label="Valori"
          allowDeselect={false}
          data={[{ value: BASE, label: "Valori base" }, ...presets.map((t) => ({ value: t.id, label: t.name }))]}
          value={preset?.id ?? BASE}
          onChange={(id) => id && onChange(id === BASE ? null : id)}
        />
      )}
      {/* Rinomina mette il fuoco nel campo: il menu non deve riprenderselo chiudendosi. */}
      <Menu position="bottom-end" returnFocus={false}>
        <Menu.Target>
          <ActionIcon
            variant="default"
            size="input-xs"
            aria-label="Azioni sul preset"
          >
            <IconDots size={14} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconPlus size={14} />}
            onClick={() => onChange(store.addPreset())}
          >
            Nuovo preset
          </Menu.Item>
          <Menu.Item
            leftSection={<IconPencil size={14} />}
            disabled={!preset}
            onClick={() => {
              if (!preset) return;
              cancelled.current = false;
              setDraft(preset.name);
              setRenaming(true);
            }}
          >
            Rinomina preset
          </Menu.Item>
          <Menu.Item
            color="red"
            leftSection={<IconTrash size={14} />}
            disabled={!preset}
            onClick={() => preset && store.removePreset(preset.id)}
          >
            Elimina preset
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
}

interface VariableRowProps {
  store: ProjectStore;
  variable: Variable;
  /** Ultimo segmento del nome: il resto lo dicono i gruppi. */
  label: string;
  /** Il preset di cui si scrivono i valori; `undefined` per i valori base. */
  preset: Preset | undefined;
  renaming: boolean;
  onRename: (renaming: boolean) => void;
}

function VariableRow({
  store,
  variable,
  label,
  preset,
  renaming,
  onRename,
}: VariableRowProps) {
  const [draft, setDraft] = useState(variable.name);
  const error = renaming
    ? variableNameError(store.getState().project.variables, draft, variable.id)
    : null;
  const value = valueIn(variable, preset?.id ?? null);

  const cancelled = useRef(false);

  const startRename = () => {
    cancelled.current = false;
    setDraft(variable.name);
    onRename(true);
  };

  return (
    <div className={classes.row}>
      {renaming ? (
        <TextInput
          size="xs"
          className={classes.rename}
          aria-label="Nome della variabile"
          placeholder="gruppo/nome-variabile"
          value={draft}
          error={error}
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(variableNameInput(event.currentTarget.value))}
          onBlur={() => {
            if (!cancelled.current && !error)
              store.renameVariable(variable.id, draft);
            onRename(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !error) event.currentTarget.blur();
            if (event.key === "Escape") {
              cancelled.current = true;
              event.currentTarget.blur();
            }
          }}
        />
      ) : (
        <Text
          size="xs"
          truncate
          className={classes.name}
          title={`${variable.name} — doppio clic per rinominare`}
          onDoubleClick={startRename}
        >
          {label}
        </Text>
      )}
      {!renaming && (
        <TextInput
          size="xs"
          aria-label={preset ? `Valore di ${variable.name} in ${preset.name}` : `Valore base di ${variable.name}`}
          // Nel preset, vuoto lascia il valore base: lo si mostra come suggerimento.
          placeholder={preset ? variable.value || "Non definito" : "Nessun valore"}
          value={value}
          leftSection={
            isCssColor(value) ? (
              <ColorSwatch color={value.trim()} size={14} />
            ) : undefined
          }
          onChange={(event) => store.setVariableValue(variable.id, preset?.id ?? null, event.currentTarget.value)}
        />
      )}
      <ActionIcon
        variant="default"
        size="input-xs"
        className={classes.remove}
        aria-label={`Elimina ${variable.name}`}
        onClick={() => store.removeVariable(variable.id)}
      >
        <IconTrash size={14} color="var(--mantine-color-red-text)" />
      </ActionIcon>
    </div>
  );
}
