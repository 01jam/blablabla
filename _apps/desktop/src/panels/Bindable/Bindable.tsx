import { isCssColor } from "@csuite/canvas";
import { bindingState, type BindableField, type BindingStatus, type ProjectStore, type SceneNode } from "@csuite/document";
import { ActionIcon, Autocomplete, Pill, PillsInput, Popover } from "@mantine/core";
import { IconVariable } from "@tabler/icons-react";
import { useRef, useState, type ReactNode } from "react";
import { useProjectState } from "../../project/useProject";
import classes from "./Bindable.module.css";

/** Da passare all'input non collegato: l'icona che apre il campo del nome. */
export interface BindableSection {
  rightSection: ReactNode;
  rightSectionPointerEvents: "all";
}

interface BindableProps {
  store: ProjectStore;
  node: SceneNode;
  field: BindableField;
  /** Etichetta visibile, come quella dell'input. */
  label?: string;
  /** Nome accessibile quando non c'è un'etichetta. */
  ariaLabel?: string;
  leftSection?: ReactNode;
  /** L'input del campo quando non è collegato. */
  children: (section: BindableSection) => ReactNode;
}

const STATUS_TEXT: Record<BindingStatus, string> = {
  ok: "",
  unassigned: "nessun preset di questo elemento le dà un valore",
  invalid: "il valore non va bene per questo campo",
  missing: "non esiste una variabile con questo nome",
};

/**
 * Campo collegabile a una variabile. Non collegato mostra il suo input con
 * un'icona; collegato, la variabile come pill: nera se il valore arriva, arancione
 * se la variabile c'è ma non ha un valore usabile, rossa se non esiste.
 */
export function Bindable({ store, node, field, label, ariaLabel, leftSection, children }: BindableProps) {
  const { project } = useProjectState(store);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const bound = node.bindings[field];
  const name = label ?? ariaLabel ?? field;

  // Invio su un suggerimento evidenziato lo sceglie: il testo scritto non va salvato sopra.
  const picked = useRef(false);

  const open = () => {
    picked.current = false;
    setDraft(bound ?? "");
    setEditing(true);
  };
  const commit = () => {
    store.bind(node.id, field, draft);
    setEditing(false);
  };

  const trigger = (
    <ActionIcon size="xs" variant="transparent" color="gray" aria-label={`Collega ${name} a una variabile`} title="Collega a una variabile" onClick={open}>
      <IconVariable size={14} />
    </ActionIcon>
  );

  const state = bound ? bindingState(project, node.id, field, bound, { isColor: isCssColor }) : null;

  return (
    <Popover opened={editing} onChange={setEditing} position="bottom-end" width={220} returnFocus>
      <Popover.Target>
        {/* Il campo è l'ancora: il nome si scrive sotto l'icona, all'estremità destra. */}
        <div>
          {bound && state ? (
            <PillsInput
              size="xs"
              label={label}
              aria-label={label ? undefined : ariaLabel}
              leftSection={leftSection}
              rightSection={trigger}
              rightSectionPointerEvents="all"
            >
              <Pill.Group>
                <Pill
                  withRemoveButton
                  className={classes.pill}
                  data-status={state.status}
                  title={state.status === "ok" ? `${bound}: ${state.value}` : `${bound}: ${STATUS_TEXT[state.status]}`}
                  removeButtonProps={{ "aria-label": `Scollega ${bound}` }}
                  onRemove={() => store.unbind(node.id, field)}
                  onClick={open}
                >
                  {bound}
                </Pill>
              </Pill.Group>
            </PillsInput>
          ) : (
            children({ rightSection: trigger, rightSectionPointerEvents: "all" })
          )}
        </div>
      </Popover.Target>
      <Popover.Dropdown p="xs">
        <Autocomplete
          size="xs"
          aria-label={`Variabile per ${name}`}
          placeholder="nome/variabile"
          data={project.variables.map((variable) => variable.name)}
          value={draft}
          onChange={setDraft}
          // Il menu dei suggerimenti resta dentro il popover, altrimenti un clic lì lo chiuderebbe.
          comboboxProps={{ withinPortal: false }}
          autoFocus
          onKeyDown={(event) => {
            // Mantine gestisce l'Invio dopo di noi: si decide quando ha finito.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) setTimeout(() => !picked.current && commit());
          }}
          onOptionSubmit={(value) => {
            picked.current = true;
            store.bind(node.id, field, value);
            setEditing(false);
          }}
        />
      </Popover.Dropdown>
    </Popover>
  );
}
