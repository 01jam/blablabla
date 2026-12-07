import type { Tool } from "@csuite/canvas";
import { ProjectStore } from "@csuite/document";
import { AppShell, Box, Text } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { useState } from "react";
import { Canvas } from "./canvas/Canvas";
import { PressedKeys } from "./canvas/PressedKeys";
import { openProject, saveProject } from "./project/files";
import { Toolbar } from "./toolbar/Toolbar";

function App() {
  const [store] = useState(() => new ProjectStore());
  const [tool, setTool] = useState<Tool>("select");

  const removeSelection = () => store.remove(store.getState().selection);
  useHotkeys([
    ["Delete", removeSelection],
    ["Backspace", removeSelection],
    ["Escape", () => store.select([])],
    ["mod+S", () => void saveProject(store)],
    ["mod+shift+S", () => void saveProject(store, true)],
    ["mod+O", () => void openProject(store)],
  ]);

  return (
    <AppShell navbar={{ width: 240, breakpoint: 0 }} aside={{ width: 280, breakpoint: 0 }} padding={0}>
      <AppShell.Navbar p="md">
        <Text size="sm" c="dimmed">
          Livelli
        </Text>
      </AppShell.Navbar>
      <AppShell.Aside p="md">
        <Text size="sm" c="dimmed">
          Proprietà
        </Text>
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
