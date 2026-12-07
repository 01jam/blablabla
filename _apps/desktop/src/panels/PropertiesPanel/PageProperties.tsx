import { currentPage, type ProjectStore } from "@csuite/document";
import { ActionIcon, Group, Paper, Stack, Switch, Text } from "@mantine/core";
import { IconRestore } from "@tabler/icons-react";
import { useProjectState } from "../../project/useProject";
import { CssColorInput } from "./editors";

/** Le proprietà della pagina, quando nessun livello è selezionato: sfondo e griglia a puntini. */
export function PageProperties({ store }: { store: ProjectStore }) {
  const page = currentPage(useProjectState(store));
  return (
    <Stack gap="md">
      <Text size="sm" fw={600} truncate>
        {page.name}
      </Text>
      <Paper withBorder p="xs">
        <Stack gap={6}>
          <Group justify="space-between" wrap="nowrap" mih={22}>
            <Text size="xs" fw={600}>
              Sfondo
            </Text>
            {page.background !== null && (
              <ActionIcon variant="default" size="sm" aria-label="Sfondo come il tema" title="Come il tema dell'app" onClick={() => store.setPage({ background: null })}>
                <IconRestore size={14} />
              </ActionIcon>
            )}
          </Group>
          {/* Senza colore la pagina segue il tema: il campo mostra quello di ora. */}
          <CssColorInput label="Colore dello sfondo" value={page.background ?? themeBackground()} onChange={(background) => store.setPage({ background })} />
        </Stack>
      </Paper>
      <Paper withBorder p="xs">
        <Stack gap={6}>
          <Group justify="space-between" wrap="nowrap" mih={22}>
            <Text size="xs" fw={600}>
              Griglia a puntini
            </Text>
            <Switch size="xs" aria-label="Griglia a puntini" checked={page.grid.visible} onChange={(event) => store.setPage({ grid: { ...page.grid, visible: event.currentTarget.checked } })} />
          </Group>
          {page.grid.visible && (
            <CssColorInput label="Colore dei puntini" value={page.grid.color} onChange={(color) => store.setPage({ grid: { ...page.grid, color } })} />
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}

/** Il colore di fondo del tema, letto dalla variabile di Mantine. */
function themeBackground(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--mantine-color-body").trim() || "#ffffff";
}
