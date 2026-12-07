import { ActionIcon, FloatingIndicator, Paper, Tooltip } from "@mantine/core";
import { useState } from "react";
import classes from "./Toolbar.module.css";
import type { Tool } from "@csuite/canvas";
import { TOOLS } from "./tools";

type ToolbarProps = {
  value: Tool;
  onChange: (tool: Tool) => void;
};

export function Toolbar({ value, onChange }: ToolbarProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [controls, setControls] = useState<Partial<Record<Tool, HTMLButtonElement | null>>>({});

  return (
    <Paper className={classes.card} shadow="md" p={4} withBorder>
      <div className={classes.tools} ref={setRoot}>
        {TOOLS.map(({ id, label, icon: Icon }) => (
          <Tooltip key={id} label={label}>
            <ActionIcon
              ref={(node) => {
                controls[id] = node;
                setControls(controls);
              }}
              className={classes.tool}
              variant="transparent"
              color="gray"
              data-active={value === id || undefined}
              size="lg"
              aria-label={label}
              aria-pressed={value === id}
              onClick={() => onChange(id)}
            >
              <Icon size={18} stroke={1.75} />
            </ActionIcon>
          </Tooltip>
        ))}
        <FloatingIndicator target={controls[value]} parent={root} className={classes.indicator} />
      </div>
    </Paper>
  );
}
