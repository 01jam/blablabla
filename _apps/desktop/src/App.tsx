import { isCssColor, type Tool } from "@csuite/canvas";
import { ProjectStore } from "@csuite/document";
import { AppShell, Box } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { useState } from "react";
import { Canvas } from "./canvas/Canvas";
import { PressedKeys } from "./canvas/PressedKeys";
import { LayersPanel } from "./panels/LayersPanel";
import { Inspector } from "./panels/Inspector/Inspector";
import { PanelWindow } from "./panels/Inspector/PanelWindow";
import { PANELS, usePanels } from "./panels/Inspector/panels";
import { openProject, saveProject } from "./project/files";
import { TitleBar } from "./titlebar/TitleBar";
import { Toolbar } from "./toolbar/Toolbar";

function App() {
  const [store] = useState(() => new ProjectStore({ isColor: isCssColor }));
  const [tool, setTool] = useState<Tool>("select");
  const panels = usePanels();

  const removeSelection = () => store.remove(store.getState().selection);
  // Senza modificatori: non mentre si scrive in un campo.
  useHotkeys([
    ["Delete", removeSelection],
    ["Backspace", removeSelection],
    // Dopo aver disegnato si resta sullo strumento: Esc torna alla selezione, poi deseleziona.
    ["Escape", () => (tool === "select" ? store.select([]) : setTool("select"))],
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
      // Senza pannelli agganciati la colonna destra sparisce.
      aside={{ width: 300, breakpoint: 0, collapsed: { desktop: !panels.docked.length, mobile: !panels.docked.length } }}
      padding={0}
    >
      <AppShell.Header>
        <TitleBar store={store} />
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        <LayersPanel store={store} />
      </AppShell.Navbar>
      <AppShell.Aside>
        {panels.docked.length > 0 && (
          <Inspector store={store} panels={panels.docked} active={panels.active} onActiveChange={panels.setActive} onDetach={panels.detach} />
        )}
      </AppShell.Aside>
      <AppShell.Main h="100dvh">
        {/* Main ha il padding delle colonne laterali: il canvas sta nel box interno. */}
        <Box pos="relative" h="100%">
          <Canvas store={store} tool={tool} />
          <Toolbar value={tool} onChange={setTool} />
          <PressedKeys />
        </Box>
      </AppShell.Main>
      {panels.floating.map((panel) => (
        <PanelWindow key={panel.id} store={store} panel={panel} index={PANELS.indexOf(panel)} onAttach={() => panels.attach(panel.id)} />
      ))}
    </AppShell>
  );
}

export default App;
