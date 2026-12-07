import type { ProjectStore } from "@csuite/document";
import { ActionIcon, FloatingWindow, getDefaultZIndex, Group, ScrollArea, Text } from "@mantine/core";
import { IconArrowsDiagonal2, IconPictureInPictureOff } from "@tabler/icons-react";
import classes from "./PanelWindow.module.css";
import type { PanelDefinition } from "./panels";

interface PanelWindowProps {
  store: ProjectStore;
  panel: PanelDefinition;
  /** Posizione del pannello in `PANELS`: le finestre si aprono sfalsate. */
  index: number;
  /** Quante finestre ha sotto: decide chi sta davanti. */
  layer: number;
  /** Un clic dentro la finestra la porta davanti. */
  onRaise: () => void;
  onAttach: () => void;
}

/** Un pannello sganciato: finestra mobile e ridimensionabile sopra il canvas. */
export function PanelWindow({ store, panel, index, layer, onRaise, onAttach }: PanelWindowProps) {
  const { label, Component } = panel;
  return (
    <FloatingWindow
      withBorder
      shadow="md"
      constrainToViewport
      constrainOffset={8}
      dimensions={{ initialWidth: 300, initialHeight: 480, minWidth: 260, minHeight: 200, maxWidth: 640, maxHeight: 1000 }}
      dragHandleSelector={`.${classes.header}`}
      excludeDragHandleSelector="button"
      initialPosition={{ top: 64 + index * 32, right: 24 + index * 32 }}
      className={classes.window}
      // Sopra la shell dell'app ("app"), sotto i menu a tendina e i tooltip ("popover") che si aprono dentro la finestra.
      zIndex={getDefaultZIndex("app") + 10 + layer}
      onPointerDownCapture={onRaise}
    >
      <Group className={classes.header} justify="space-between" wrap="nowrap">
        <Text size="xs" fw={600}>
          {label}
        </Text>
        <ActionIcon size="sm" variant="transparent" color="gray" aria-label={`Riaggancia ${label}`} title="Riaggancia nella colonna" onClick={onAttach}>
          <IconPictureInPictureOff size={14} />
        </ActionIcon>
      </Group>
      <ScrollArea className={classes.body}>
        <div className={classes.content}>
          <Component store={store} />
        </div>
      </ScrollArea>
      <div className={classes.footer}>
        <FloatingWindow.ResizeHandle aria-label={`Ridimensiona ${label}`} className={classes.resize}>
          <IconArrowsDiagonal2 size={12} />
        </FloatingWindow.ResizeHandle>
      </div>
    </FloatingWindow>
  );
}
