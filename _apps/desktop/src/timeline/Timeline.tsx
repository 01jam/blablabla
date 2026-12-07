import type { ProjectStore } from "@csuite/document";
import { Group, px, Text, UnstyledButton, useMantineTheme } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { IconChevronDown, IconHistory } from "@tabler/icons-react";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { useProjectState } from "../project/useProject";
import classes from "./Timeline.module.css";

const timeFormat = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

interface TimelineProps {
  store: ProjectStore;
  opened: boolean;
  onToggle: () => void;
}

/**
 * La cronologia in fondo al canvas: una linea per passo. Clic su una linea porta
 * il documento a quel passo; tenendo premuto e scorrendo si ripercorrono i passi
 * come un timelapse. Si apre e si chiude dalla linguetta in basso.
 */
export function Timeline({ store, opened, onToggle }: TimelineProps) {
  const { timeline } = useProjectState(store);
  const { ref: track, width } = useElementSize();
  const scrubbing = useRef(false);
  // Il passo sotto il puntatore: la sua linea si accende e l'ora è la sua.
  const [hovered, setHovered] = useState<number | null>(null);
  const count = timeline.times.length;
  // Fra due passi lo spacing xs del tema; con tanti passi si stringono per stare nella barra.
  const maxSlot = Number(px(useMantineTheme().spacing.xs));
  const slot = count ? Math.min(maxSlot, width / count) : maxSlot;

  const stepAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.min(count - 1, Math.max(0, Math.floor((event.clientX - box.left) / slot)));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -timeline.index, End: count - 1 - timeline.index };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    store.goTo(Math.min(count - 1, Math.max(0, timeline.index + move)));
  };

  return (
    <>
      <UnstyledButton className={classes.notch} aria-label={opened ? "Chiudi la cronologia" : "Apri la cronologia"} aria-expanded={opened} onClick={onToggle}>
        {opened ? <IconChevronDown size={16} /> : <IconHistory size={16} />}
      </UnstyledButton>
      <div className={classes.panel} data-opened={opened || undefined} inert={!opened}>
        <Group gap="md" wrap="nowrap" h="100%">
          {/* L'ora del passo sotto il puntatore, o di quello di ora; a cifre di larghezza fissa, così non cambia larghezza. */}
          <Text size="xs" fw={600} className={classes.time}>
            {timeFormat.format((hovered !== null && timeline.times[hovered]) || timeline.times[timeline.index])}
          </Text>
          <div
            ref={track}
            className={classes.track}
            role="slider"
            tabIndex={0}
            aria-label="Cronologia"
            aria-valuemin={1}
            aria-valuemax={count}
            aria-valuenow={timeline.index + 1}
            aria-valuetext={`Passo ${timeline.index + 1} di ${count}`}
            onKeyDown={onKeyDown}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              scrubbing.current = true;
              store.goTo(stepAt(event));
            }}
            onPointerMove={(event) => {
              const step = stepAt(event);
              setHovered(step);
              if (scrubbing.current) store.goTo(step);
            }}
            onPointerLeave={() => setHovered(null)}
            onPointerUp={() => (scrubbing.current = false)}
            onPointerCancel={() => (scrubbing.current = false)}
          >
            {timeline.times.map((_, i) => (
              <span
                key={i}
                className={classes.step}
                data-current={i === timeline.index || undefined}
                data-hovered={i === hovered || undefined}
                data-undone={i > timeline.index || undefined}
                style={{ "--step-left": `${i * slot + slot / 2}px` } as CSSProperties}
              />
            ))}
          </div>
        </Group>
      </div>
    </>
  );
}
