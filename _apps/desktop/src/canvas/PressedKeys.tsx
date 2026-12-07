import { Group, Kbd, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import classes from "./PressedKeys.module.css";

const MODIFIERS = ["Control", "Meta", "Alt", "Shift"];

const LABELS: Record<string, string> = {
  Control: "Ctrl",
  Meta: "Meta",
  " ": "Space",
  Delete: "Canc",
  Escape: "Esc",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};

const label = (key: string) => LABELS[key] ?? (key.length === 1 ? key.toUpperCase() : key);

/** Modificatori prima, nell'ordine di MODIFIERS; poi gli altri tasti nell'ordine in cui sono stati premuti. */
const ordered = (keys: string[]) => [
  ...MODIFIERS.filter((key) => keys.includes(key)),
  ...keys.filter((key) => !MODIFIERS.includes(key)),
];

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

/** La combinazione di tasti premuta, in basso a sinistra sul canvas. */
export function PressedKeys() {
  const [keys, setKeys] = useState<string[]>([]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      setKeys((current) => (current.includes(event.key) ? current : [...current, event.key]));
    };
    const up = (event: KeyboardEvent) => {
      // Con un modificatore premuto alcuni sistemi non inviano il keyup degli altri tasti.
      setKeys((current) => (MODIFIERS.includes(event.key) ? current.filter((key) => key !== event.key && MODIFIERS.includes(key)) : current.filter((key) => key !== event.key)));
    };
    const reset = () => setKeys([]);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
    };
  }, []);

  if (!keys.length) return null;
  return (
    <Group className={classes.root} gap={4}>
      {ordered(keys).map((key, i) => (
        <Group key={key} gap={4}>
          {i > 0 && (
            <Text size="xs" c="dimmed">
              +
            </Text>
          )}
          <Kbd size="sm">{label(key)}</Kbd>
        </Group>
      ))}
    </Group>
  );
}
