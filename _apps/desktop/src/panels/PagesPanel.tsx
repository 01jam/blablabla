import { currentPage, type Page, type ProjectStore } from "@csuite/document";
import { ActionIcon, Group, ScrollArea, Text, TextInput } from "@mantine/core";
import { IconFile, IconPlus, IconTrash } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { useProjectState } from "../project/useProject";
import classes from "./PagesPanel.module.css";

/**
 * Le pagine del documento, sopra i livelli: clic apre una pagina, doppio clic la
 * rinomina, + ne aggiunge una. L'ultima pagina non si elimina.
 */
export function PagesPanel({ store }: { store: ProjectStore }) {
  const state = useProjectState(store);
  const { pages } = state.project;
  const open = currentPage(state);
  const [renaming, setRenaming] = useState<string | null>(null);

  return (
    <div>
      <Group justify="space-between" wrap="nowrap" className={classes.header}>
        <Text size="xs" fw={600}>
          Pagine
        </Text>
        <ActionIcon variant="default" size="sm" aria-label="Nuova pagina" title="Nuova pagina" onClick={() => setRenaming(store.addPage())}>
          <IconPlus size={14} />
        </ActionIcon>
      </Group>
      <ScrollArea.Autosize mah={160}>
        {pages.map((page) => (
          <PageRow
            key={page.id}
            store={store}
            page={page}
            selected={page.id === open.id}
            removable={pages.length > 1}
            renaming={renaming === page.id}
            onRename={(on) => setRenaming(on ? page.id : null)}
          />
        ))}
      </ScrollArea.Autosize>
    </div>
  );
}

interface PageRowProps {
  store: ProjectStore;
  page: Page;
  selected: boolean;
  removable: boolean;
  renaming: boolean;
  onRename: (renaming: boolean) => void;
}

function PageRow({ store, page, selected, removable, renaming, onRename }: PageRowProps) {
  const [draft, setDraft] = useState(page.name);
  const cancelled = useRef(false);

  if (renaming) {
    return (
      <TextInput
        size="xs"
        aria-label="Nome della pagina"
        placeholder="Nome della pagina"
        defaultValue={page.name}
        autoFocus
        onFocus={(event) => {
          cancelled.current = false;
          setDraft(page.name);
          event.currentTarget.select();
        }}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={() => {
          if (!cancelled.current) store.renamePage(page.id, draft);
          onRename(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            cancelled.current = true;
            event.currentTarget.blur();
          }
        }}
      />
    );
  }

  return (
    <Group
      gap={6}
      wrap="nowrap"
      className={classes.row}
      data-selected={selected || undefined}
      onClick={() => store.setCurrentPage(page.id)}
      onDoubleClick={() => onRename(true)}
      title="Doppio clic per rinominare"
    >
      <IconFile size={14} className={classes.icon} />
      <Text size="xs" truncate className={classes.name}>
        {page.name}
      </Text>
      {removable && (
        <ActionIcon
          size="xs"
          variant="transparent"
          color="gray"
          className={classes.action}
          aria-label={`Elimina ${page.name}`}
          title="Elimina la pagina e i suoi elementi"
          onClick={(event) => {
            event.stopPropagation();
            store.removePage(page.id);
          }}
        >
          <IconTrash size={12} />
        </ActionIcon>
      )}
    </Group>
  );
}
