import type { Tool } from "@csuite/canvas";
import { ProjectStore } from "@csuite/document";
import { AppShell, Box } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { useState } from "react";
import { Canvas } from "./canvas/Canvas";
import { PressedKeys } from "./canvas/PressedKeys";
import { LayersPanel } from "./panels/LayersPanel";
import { PropertiesPanel } from "./panels/PropertiesPanel";
import { openProject, saveProject } from "./project/files";
import { TitleBar } from "./titlebar/TitleBar";
import { Toolbar } from "./toolbar/Toolbar";

function App() {
  const [store] = useState(() => new ProjectStore());
  const [tool, setTool] = useState<Tool>("select");

  const removeSelection = () => store.remove(store.getState().selection);
  // Senza modificatori: non mentre si scrive in un campo.
  useHotkeys([
    ["Delete", removeSelection],
    ["Backspace", removeSelection],
    ["Escape", () => store.select([])],
  ]);
  // Con modificatori: anche dentro i campi.
  useHotkeys(
    [
      ["mod+S", () => void saveProject(store)],
      ["mod+shift+S", () => void saveProject(store, true)],
      ["mod+O", () => void openProject(store)],
      ["mod+G", () => store.group(store.getState().selection)],
      [
        "mod+shift+G",
        () =>
          store
            .getState()
            .selection.forEach(
              (id) => store.getNode(id)?.type === "group" && store.ungroup(id),
            ),
      ],
    ],
    [],
  );

  return (
    <AppShell
      header={{ height: 44 }}
      navbar={{ width: 240, breakpoint: 0 }}
      aside={{ width: 280, breakpoint: 0 }}
      padding={0}
    >
      <AppShell.Header>
        <TitleBar store={store} />
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        <LayersPanel store={store} />
      </AppShell.Navbar>
      <AppShell.Aside p="md">
        <PropertiesPanel store={store} />
      </AppShell.Aside>
      <AppShell.Main h="100dvh">
        {/* Main ha il padding delle colonne laterali: il canvas sta nel box interno. */}
        <Box pos="relative" h="100%">
          <Canvas store={store} tool={tool} onToolChange={setTool} />
          <Toolbar value={tool} onChange={setTool} />
          <PressedKeys />
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
