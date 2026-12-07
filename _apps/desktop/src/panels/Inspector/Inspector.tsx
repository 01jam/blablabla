import type { ProjectStore } from "@csuite/document";
import { ActionIcon, ScrollArea, Tabs } from "@mantine/core";
import { IconPictureInPictureOn } from "@tabler/icons-react";
import classes from "./Inspector.module.css";
import type { PanelDefinition, PanelId } from "./panels";

interface InspectorProps {
  store: ProjectStore;
  /** I pannelli agganciati, nell'ordine di `PANELS`. */
  panels: PanelDefinition[];
  active: PanelId | undefined;
  onActiveChange: (id: PanelId) => void;
  onDetach: (id: PanelId) => void;
}

/** Colonna destra: i pannelli agganciati, in tab. I tab stanno fermi in cima, sotto scorre il pannello aperto. */
export function Inspector({ store, panels, active, onActiveChange, onDetach }: InspectorProps) {
  return (
    <Tabs
      variant="outline"
      value={active ?? null}
      onChange={(value) => value && onActiveChange(value as PanelId)}
      classNames={{ root: classes.root, list: classes.list, tab: classes.tab, panel: classes.panel }}
    >
      <Tabs.List>
        {panels.map(({ id, label }) => (
          <Tabs.Tab
            key={id}
            value={id}
            rightSection={
              // Dentro il tab, che è già un bottone: uno span, e il clic non apre il tab.
              <ActionIcon
                component="span"
                role="button"
                size="xs"
                variant="transparent"
                color="gray"
                aria-label={`Sgancia ${label}`}
                title="Sgancia in una finestra"
                onClick={(event) => {
                  event.stopPropagation();
                  onDetach(id);
                }}
              >
                <IconPictureInPictureOn size={14} />
              </ActionIcon>
            }
          >
            {label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {panels.map(({ id, Component }) => (
        <Tabs.Panel key={id} value={id}>
          {/* Il pannello scorre da sé: ciò che vi è sticky resta sotto i tab, non dietro. */}
          <ScrollArea h="100%">
            <div className={classes.content}>
              <Component store={store} />
            </div>
          </ScrollArea>
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}
