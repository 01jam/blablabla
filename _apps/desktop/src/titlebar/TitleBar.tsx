import type { ProjectStore } from "@csuite/document";
import { ActionIcon, Group, Kbd, Menu, Menubar, Text } from "@mantine/core";
import { IconCopy, IconMinus, IconSquare, IconX } from "@tabler/icons-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";
import { openProject, saveProject } from "../project/files";
import { useProjectState } from "../project/useProject";
import classes from "./TitleBar.module.css";

/** Fuori da Tauri (`dev:web` nel browser) non c'è una finestra da comandare. */
const inTauri = "__TAURI_INTERNALS__" in window;

const fileName = (path: string | null) => (path ? path.split(/[\\/]/).pop()! : "Senza titolo");

/**
 * Barra del titolo al posto di quella del sistema: menu, nome del file (da qui
 * si trascina la finestra; doppio click la massimizza) e comandi della finestra.
 */
export function TitleBar({ store }: { store: ProjectStore }) {
  const { filePath } = useProjectState(store);

  return (
    <Group className={classes.root} h="100%" px="xs" gap="xs" wrap="nowrap" data-tauri-drag-region>
      <Menubar>
        <Menubar.Menu position="bottom-start" width={280}>
          <Menubar.Target>File</Menubar.Target>
          <Menubar.Dropdown>
            <Menu.Item rightSection={<Shortcut keys={["Ctrl", "O"]} />} onClick={() => void openProject(store)}>
              Apri…
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item rightSection={<Shortcut keys={["Ctrl", "S"]} />} onClick={() => void saveProject(store)}>
              Salva
            </Menu.Item>
            <Menu.Item rightSection={<Shortcut keys={["Ctrl", "Shift", "S"]} />} onClick={() => void saveProject(store, true)}>
              Salva con nome…
            </Menu.Item>
          </Menubar.Dropdown>
        </Menubar.Menu>
      </Menubar>
      <Text size="sm" className={classes.title} truncate data-tauri-drag-region>
        {fileName(filePath)}
      </Text>
      {inTauri && <WindowControls />}
    </Group>
  );
}

function Shortcut({ keys }: { keys: string[] }) {
  return (
    <Group gap={2} wrap="nowrap">
      {keys.map((key) => (
        <Kbd key={key} size="xs">
          {key}
        </Kbd>
      ))}
    </Group>
  );
}

function WindowControls() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const window = getCurrentWindow();
    const refresh = () => void window.isMaximized().then(setMaximized);
    refresh();
    const unlisten = window.onResized(refresh);
    return () => void unlisten.then((dispose) => dispose());
  }, []);

  const window = getCurrentWindow();
  // Solo icone, senza bordo (scelta dell'utente): lo sfondo compare al passaggio.
  return (
    <Group gap={6} wrap="nowrap">
      <ActionIcon variant="transparent" color="gray" className={classes.control} aria-label="Riduci a icona la finestra" onClick={() => void window.minimize()}>
        <IconMinus size={16} />
      </ActionIcon>
      <ActionIcon
        variant="transparent"
        color="gray"
        className={classes.control}
        aria-label={maximized ? "Ripristina la finestra" : "Ingrandisci la finestra"}
        onClick={() => void window.toggleMaximize()}
      >
        {maximized ? <IconCopy size={16} /> : <IconSquare size={14} />}
      </ActionIcon>
      <ActionIcon variant="transparent" color="gray" className={classes.control} aria-label="Chiudi la finestra" onClick={() => void window.close()}>
        <IconX size={16} />
      </ActionIcon>
    </Group>
  );
}
