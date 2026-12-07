import { isCssColor } from "@csuite/canvas";
import {
  BORDER_STYLES,
  formatBorder,
  formatShadow,
  formatSides,
  parseBorder,
  parseLength,
  parseNumber,
  parseShadow,
  parseSides,
  type CssEditor,
  type CssProperty,
  type Sides,
} from "@csuite/document";
import { ColorInput, Group, NumberInput, SegmentedControl, Select, Text, TextInput } from "@mantine/core";
import { IconCheck, type Icon } from "@tabler/icons-react";
import { useState } from "react";
import { FieldGrid } from "./FieldGrid";
import classes from "./PropertiesPanel.module.css";

interface EditorProps {
  property: CssProperty;
  editor: CssEditor;
  value: string;
  onChange: (value: string) => void;
  /** Per le scelte: un'icona per opzione, a destra del nome nell'elenco. */
  icons?: Record<string, Icon>;
}

/** L'editor del valore di una proprietà CSS, secondo il suo tipo. Riceve e restituisce testo CSS. */
export function PropertyEditor({ property, editor, value, onChange, icons }: EditorProps) {
  switch (editor.kind) {
    case "length":
      return <CssTextInput label={property} value={value} placeholder="16px" valid={(text) => parseLength(text) !== undefined || ["auto", "none"].includes(text)} onChange={onChange} step />;
    case "text":
      return <CssTextInput label={property} value={value} placeholder="Inter" valid={(text) => !!text} onChange={onChange} />;
    case "number":
      return (
        <NumberInput
          size="xs"
          aria-label={property}
          placeholder="0"
          min={editor.min}
          max={editor.max}
          step={editor.step}
          decimalScale={2}
          value={parseNumber(value) ?? ""}
          onChange={(next) => typeof next === "number" && onChange(String(next))}
        />
      );
    case "color":
      return <CssColorInput label={property} value={value} onChange={onChange} />;
    case "select":
      return editor.options.length <= 3 ? (
        <SegmentedControl size="xs" fullWidth aria-label={property} data={editor.options} value={value} onChange={onChange} />
      ) : (
        <Select
          size="xs"
          aria-label={property}
          placeholder={property}
          allowDeselect={false}
          data={editor.options}
          value={value}
          onChange={(next) => next && onChange(next)}
          renderOption={icons && (({ option, checked }) => <IconOption label={option.label} checked={checked} Icon={icons[option.value]} />)}
        />
      );
    case "sides":
      return <SidesEditor property={property} value={value} onChange={onChange} />;
    case "border":
      return <BorderEditor value={value} onChange={onChange} />;
    case "shadow":
      return <ShadowEditor value={value} onChange={onChange} />;
    default: {
      const exhaustive: never = editor;
      return exhaustive;
    }
  }
}

/** Un'opzione con la spunta se scelta, come quelle di Mantine, e la sua icona a destra. */
function IconOption({ label, checked, Icon }: { label: string; checked?: boolean; Icon?: Icon }) {
  return (
    <Group gap="xs" wrap="nowrap" className={classes.option}>
      {checked && <IconCheck size={12} />}
      <span className={classes.optionLabel}>{label}</span>
      {Icon && <Icon size={16} />}
    </Group>
  );
}

interface CssTextInputProps {
  label: string;
  value: string;
  placeholder: string;
  /** Se il testo è un valore da salvare; mentre non lo è il campo segnala l'errore. */
  valid: (text: string) => boolean;
  onChange: (value: string) => void;
  /** Frecce su e giù: ±1 px, con Shift ±10. */
  step?: boolean;
}

/** Testo CSS libero: mentre si scrive resta in bozza, al modello va solo un valore valido. */
function CssTextInput({ label, value, placeholder, valid, onChange, step }: CssTextInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  const ok = valid(text.trim());
  return (
    <TextInput
      size="xs"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      error={!ok}
      onChange={(event) => {
        const next = event.currentTarget.value;
        setDraft(next);
        if (valid(next.trim())) onChange(next.trim());
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(event) => {
        if (!step || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
        const current = parseLength(text);
        if (current === undefined) return;
        event.preventDefault();
        const next = `${current + (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 10 : 1)}px`;
        setDraft(next);
        onChange(next);
      }}
    />
  );
}

/** Colore CSS qualunque: dal selettore arriva un esadecimale, a mano vale tutto ciò che il CSS accetta. */
export function CssColorInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <ColorInput
      size="xs"
      aria-label={label}
      placeholder="#000000"
      format="hex"
      value={draft ?? value}
      error={draft !== null && !isCssColor(draft)}
      onChange={(next) => {
        setDraft(next);
        if (isCssColor(next)) onChange(next.trim());
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

const SIDES = [
  ["top", "↑"],
  ["right", "→"],
  ["bottom", "↓"],
  ["left", "←"],
] as const;

function SidesEditor({ property, value, onChange }: { property: CssProperty; value: string; onChange: (value: string) => void }) {
  const sides = parseSides(value) ?? { top: 0, right: 0, bottom: 0, left: 0 };
  const set = (side: keyof Sides, next: number) => onChange(formatSides({ ...sides, [side]: next }));
  return (
    <FieldGrid>
      {SIDES.map(([side, arrow]) => (
        <NumberInput
          key={side}
          size="xs"
          aria-label={`${property} ${side}`}
          placeholder="0"
          min={property === "padding" ? 0 : undefined}
          leftSection={<Text size="xs">{arrow}</Text>}
          suffix="px"
          value={sides[side]}
          onChange={(next) => typeof next === "number" && set(side, next)}
        />
      ))}
    </FieldGrid>
  );
}

function BorderEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const border = parseBorder(value) ?? { width: 1, style: "solid", color: "#000000" };
  return (
    <FieldGrid>
      <NumberInput
        size="xs"
        aria-label="Spessore del bordo"
        placeholder="1"
        min={0}
        suffix="px"
        value={border.width}
        onChange={(next) => typeof next === "number" && onChange(formatBorder({ ...border, width: next }))}
      />
      <Select
        size="xs"
        aria-label="Stile del bordo"
        placeholder="solid"
        allowDeselect={false}
        data={[...BORDER_STYLES]}
        value={border.style}
        onChange={(next) => next && onChange(formatBorder({ ...border, style: next }))}
      />
      <div className={classes.full}>
        <CssColorInput label="Colore del bordo" value={border.color} onChange={(color) => onChange(formatBorder({ ...border, color }))} />
      </div>
    </FieldGrid>
  );
}

const SHADOW_FIELDS = [
  ["x", "X"],
  ["y", "Y"],
  ["blur", "Sfocatura"],
  ["spread", "Espansione"],
] as const;

function ShadowEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const shadow = parseShadow(value) ?? { x: 0, y: 4, blur: 12, spread: 0, color: "rgba(0, 0, 0, 0.25)" };
  return (
    <FieldGrid>
      {SHADOW_FIELDS.map(([field, label]) => (
        <NumberInput
          key={field}
          size="xs"
          aria-label={label}
          placeholder={label}
          min={field === "blur" ? 0 : undefined}
          leftSection={<Text size="xs">{label[0]}</Text>}
          suffix="px"
          value={shadow[field]}
          onChange={(next) => typeof next === "number" && onChange(formatShadow({ ...shadow, [field]: next }))}
        />
      ))}
      <div className={classes.full}>
        <CssColorInput label="Colore dell'ombra" value={shadow.color} onChange={(color) => onChange(formatShadow({ ...shadow, color }))} />
      </div>
    </FieldGrid>
  );
}
