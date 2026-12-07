import { isCssColor, textSize, type Tool } from "@csuite/canvas";
import { ProjectStore, type SceneNode } from "@csuite/document";
import { AppShell, Box, Divider } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { useEffect, useRef, useState } from "react";
import { Canvas } from "./canvas/Canvas";
import { PressedKeys } from "./canvas/PressedKeys";
import { LayersPanel } from "./panels/LayersPanel";
import { PagesPanel } from "./panels/PagesPanel";
import { Inspector } from "./panels/Inspector/Inspector";
import { PanelWindow } from "./panels/Inspector/PanelWindow";
import { PANELS, usePanels } from "./panels/Inspector/panels";
import { openProject, saveProject } from "./project/files";
import { keepSession, restoreSession } from "./project/session";
import { Timeline } from "./timeline/Timeline";
import { TitleBar } from "./titlebar/TitleBar";
import { Toolbar } from "./toolbar/Toolbar";
import classes from "./App.module.css";

function App() {
  const [store] = useState(() => new ProjectStore({ isColor: isCssColor, measureText: textSize }));
  const [tool, setTool] = useState<Tool>("select");
  const panels = usePanels();
  const [timelineOpened, setTimelineOpened] = useState(false);

  // Si riapre la sessione di prima e solo dopo si comincia a riscriverla, per non coprirla col progetto vuoto.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    void restoreSession(store).then(() => {
      if (!cancelled) stop = keepSession(store);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [store]);

  const removeSelection = () => store.remove(store.getState().selection);
  // Gli appunti degli elementi, dentro l'app.
  const clipboard = useRef<SceneNode[]>([]);
  // Senza modificatori, copia e incolla, annulla e ripeti: non mentre si scrive in un campo, dove valgono per il testo.
  useHotkeys([
    [
      "mod+C",
      () => {
        // Senza selezione gli appunti restano quelli di prima.
        const copied = store.copy(store.getState().selection);
        if (copied.length) clipboard.current = copied;
      },
    ],
    ["mod+V", () => store.paste(clipboard.current)],
    ["mod+Z", () => store.undo()],
    ["mod+shift+Z", () => store.redo()],
    ["Delete", removeSelection],
    ["Backspace", removeSelection],
    // Esc torna alla selezione; se già lì, deseleziona.
    ["Escape", () => (tool === "select" ? store.select([]) : setTool("select"))],
  ]);
  // Con modificatori: anche dentro i campi.
  useHotkeys(
    [
      ["mod+S", () => void saveProject(store)],
      ["mod+shift+S", () => void saveProject(store, true)],
      ["mod+O", () => void openProject(store)],
      ["mod+G", () => store.group(store.getState().selection)],
      ["mod+shift+G", () => store.getState().selection.forEach((id) => store.getNode(id)?.type === "group" && store.ungroup(id))],
    ],
    [],
  );

  return (
    <AppShell
      header={{ height: 44 }}
      navbar={{ width: 240, breakpoint: 0 }}
      // Senza pannelli agganciati la colonna destra sparisce.
      aside={{
        width: 300,
        breakpoint: 0,
        collapsed: {
          desktop: !panels.docked.length,
          mobile: !panels.docked.length,
        },
      }}
      padding={0}
    >
      <AppShell.Header>
        <TitleBar store={store} />
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        <AppShell.Section>
          <PagesPanel store={store} />
        </AppShell.Section>
        <Divider my="xs" />
        {/* I livelli della pagina aperta prendono il resto dell'altezza e scorrono. */}
        <AppShell.Section grow className={classes.layers}>
          <LayersPanel store={store} />
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Aside>
        {panels.docked.length > 0 && (
          <Inspector store={store} panels={panels.docked} active={panels.active} onActiveChange={panels.setActive} onDetach={panels.detach} />
        )}
      </AppShell.Aside>
      <AppShell.Main h="100dvh">
        {/* Main ha il padding delle colonne laterali: il canvas sta nel box interno. */}
        <Box pos="relative" h="100%" className={classes.stage} data-timeline={timelineOpened || undefined}>
          <Canvas store={store} tool={tool} onToolChange={setTool} />
          <Toolbar value={tool} onChange={setTool} />
          <Timeline store={store} opened={timelineOpened} onToggle={() => setTimelineOpened((opened) => !opened)} />
          <PressedKeys />
        </Box>
      </AppShell.Main>
      {panels.floating.map((panel) => (
        <PanelWindow
          key={panel.id}
          store={store}
          panel={panel}
          index={PANELS.indexOf(panel)}
          layer={panels.layer(panel.id)}
          onRaise={() => panels.raise(panel.id)}
          onAttach={() => panels.attach(panel.id)}
        />
      ))}
    </AppShell>
  );
}

export default App;
