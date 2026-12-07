import { AppShell, Center, Text } from "@mantine/core";
import { useState } from "react";
import { Toolbar } from "./toolbar/Toolbar";
import type { Tool } from "./toolbar/tools";

function App() {
  const [tool, setTool] = useState<Tool>("select");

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
      <AppShell.Main h="100dvh" pos="relative">
        <Center h="100%">
          <Text c="dimmed">Canvas</Text>
        </Center>
        <Toolbar value={tool} onChange={setTool} />
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
