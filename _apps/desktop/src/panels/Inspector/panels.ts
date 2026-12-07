import type { ProjectStore } from "@csuite/document";
import { useState, type FC } from "react";
import { PropertiesPanel } from "../PropertiesPanel/PropertiesPanel";
import { VariablesPanel } from "../VariablesPanel/VariablesPanel";

export type PanelId = "properties" | "variables";

export interface PanelDefinition {
  id: PanelId;
  label: string;
  Component: FC<{ store: ProjectStore }>;
}

/** In quest'ordine stanno nella colonna destra, comunque siano stati sganciati e riagganciati. */
export const PANELS: PanelDefinition[] = [
  { id: "properties", label: "Proprietà", Component: PropertiesPanel },
  { id: "variables", label: "Variabili", Component: VariablesPanel },
];

/** Quali pannelli stanno nella colonna destra e quali in finestre mobili, e quale tab è aperto. */
export function usePanels() {
  // Nell'ordine in cui le finestre si sovrappongono: l'ultima sta davanti.
  const [floating, setFloating] = useState<PanelId[]>([]);
  const [active, setActive] = useState<PanelId>(PANELS[0].id);
  const docked = PANELS.filter((panel) => !floating.includes(panel.id));

  return {
    docked,
    floating: PANELS.filter((panel) => floating.includes(panel.id)),
    /** Il tab aperto; se il suo pannello è sganciato, il primo rimasto. */
    active: docked.some((panel) => panel.id === active) ? active : docked[0]?.id,
    setActive,
    detach: (id: PanelId) => setFloating((current) => [...current, id]),
    /** Quante finestre ha sotto quella del pannello. */
    layer: (id: PanelId) => floating.indexOf(id),
    /** Porta davanti la finestra del pannello. */
    raise: (id: PanelId) => setFloating((current) => (current.at(-1) === id ? current : [...current.filter((other) => other !== id), id])),
    /** Riaggancia il pannello e ne apre il tab. */
    attach: (id: PanelId) => {
      setFloating((current) => current.filter((other) => other !== id));
      setActive(id);
    },
  };
}
