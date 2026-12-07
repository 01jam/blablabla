import { isCssColor } from "@csuite/canvas";
import { bindingState, variableNameInput, type BindingStatus, type CssProperty, type ProjectStore, type SceneNode } from "@csuite/document";
import { ActionIcon, Combobox, Group, Pill, PillsInput, Popover, ScrollArea, TextInput, useCombobox } from "@mantine/core";
import { IconCheck, IconVariable } from "@tabler/icons-react";
import { useState } from "react";
import { useProjectState } from "../../project/useProject";
import classes from "./Bindable.module.css";

interface BindingProps {
  store: ProjectStore;
  node: SceneNode;
  property: CssProperty;
}

const STATUS_TEXT: Record<BindingStatus, string> = {
  ok: "",
  unassigned: "non ha un valore base, né un valore nei preset di questo elemento",
  invalid: "il valore non va bene per questa proprietà",
  missing: "non esiste una variabile con questo nome",
};

/**
 * Icona che collega la proprietà a una variabile: apre, sotto l'icona, un campo
 * dove scriverne il nome, con sotto le variabili che corrispondono a quel che si
 * scrive. Clic su una variabile collega quella; Invio collega il testo scritto,
 * anche se non è il nome di una variabile esistente. Con le frecce si sceglie
 * nell'elenco, e allora Invio prende quella evidenziata.
 */
export function BindTrigger({ store, node, property }: BindingProps) {
  const { project } = useProjectState(store);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const combobox = useCombobox();
  const bound = node.bindings[property];
  const query = draft.trim().toLowerCase();
  const matches = project.variables.map((variable) => variable.name).filter((name) => name.toLowerCase().includes(query));

  const open = () => {
    setDraft(bound ?? "");
    combobox.resetSelectedOption();
    setEditing(true);
  };
  const commit = (name: string) => {
    store.bind(node.id, property, name);
    setEditing(false);
  };

  return (
    <Popover opened={editing} onChange={setEditing} position="bottom-end" width={220} returnFocus>
      <Popover.Target>
        <ActionIcon
          variant="default"
          size="sm"
          aria-label={bound ? `Cambia la variabile di ${property}` : `Collega ${property} a una variabile`}
          title="Collega a una variabile"
          onClick={open}
        >
          <IconVariable size={14} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown p={4}>
        {/* L'elenco sta dentro il popover, non in un menu a parte: un clic lì non lo chiude. */}
        <Combobox store={combobox} onOptionSubmit={commit}>
          <Combobox.Target withExpandedAttribute={false}>
            <TextInput
              size="xs"
              aria-label={`Variabile per ${property}`}
              placeholder="gruppo/nome-variabile"
              value={draft}
              autoFocus
              onChange={(event) => {
                setDraft(variableNameInput(event.currentTarget.value));
                combobox.resetSelectedOption();
              }}
              onKeyDown={(event) => {
                // Senza una variabile evidenziata con le frecce, Invio collega il testo scritto.
                if (event.key === "Enter" && !event.nativeEvent.isComposing && combobox.getSelectedOptionIndex() === -1) {
                  event.preventDefault();
                  commit(draft);
                }
              }}
            />
          </Combobox.Target>
          {matches.length > 0 && (
            <Combobox.Options className={classes.options}>
              <ScrollArea.Autosize type="scroll" mah={200}>
                {matches.map((name) => (
                  <Combobox.Option key={name} value={name} active={name === bound}>
                    <Group gap="xs" wrap="nowrap">
                      {name === bound && <IconCheck size={12} />}
                      <span>{name}</span>
                    </Group>
                  </Combobox.Option>
                ))}
              </ScrollArea.Autosize>
            </Combobox.Options>
          )}
        </Combobox>
      </Popover.Dropdown>
    </Popover>
  );
}

/**
 * La proprietà collegata, al posto del suo editor: la variabile come pill, nera se
 * il valore arriva, arancione se la variabile c'è ma non ha un valore usabile,
 * rossa se non esiste. La × scollega.
 */
export function BindingPill({ store, node, property }: BindingProps) {
  const { project } = useProjectState(store);
  const bound = node.bindings[property];
  if (!bound) return null;
  const state = bindingState(project, node.id, property, bound, { isColor: isCssColor });
  return (
    <PillsInput size="xs" aria-label={`Variabile di ${property}`}>
      <Pill.Group>
        <Pill
          withRemoveButton
          className={classes.pill}
          classNames={{ label: classes.pillLabel }}
          data-status={state.status}
          title={state.status === "ok" ? `${bound}: ${state.value}` : `${bound}: ${STATUS_TEXT[state.status]}`}
          removeButtonProps={{ "aria-label": `Scollega ${bound}` }}
          onRemove={() => store.unbind(node.id, property)}
        >
          {bound}
        </Pill>
      </Pill.Group>
    </PillsInput>
  );
}
