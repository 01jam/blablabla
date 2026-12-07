import type { CssProperty, SceneNode } from "@csuite/document";
import {
  IconArrowAutofitHeight,
  IconArrowAutofitWidth,
  IconLayoutAlignBottom,
  IconLayoutAlignCenter,
  IconLayoutAlignLeft,
  IconLayoutAlignMiddle,
  IconLayoutAlignRight,
  IconLayoutAlignTop,
  IconLayoutDistributeHorizontal,
  IconLayoutDistributeVertical,
  type Icon,
} from "@tabler/icons-react";

type Axis = "horizontal" | "vertical";

/** Le icone di un asse: dove si allinea il contenuto, distribuito o allungato. */
const ICONS: Record<Axis, Record<string, Icon>> = {
  horizontal: {
    "flex-start": IconLayoutAlignLeft,
    center: IconLayoutAlignCenter,
    "flex-end": IconLayoutAlignRight,
    "space-between": IconLayoutDistributeHorizontal,
    stretch: IconArrowAutofitWidth,
  },
  vertical: {
    "flex-start": IconLayoutAlignTop,
    center: IconLayoutAlignMiddle,
    "flex-end": IconLayoutAlignBottom,
    "space-between": IconLayoutDistributeVertical,
    stretch: IconArrowAutofitHeight,
  },
};

/**
 * Le icone delle opzioni di allineamento, per l'asse su cui agiscono: `justify-content`
 * segue la direzione del gruppo, `align-items` l'asse perpendicolare, `align-self`
 * quello perpendicolare alla direzione del genitore. `undefined` per le altre proprietà.
 */
export function alignIcons(property: CssProperty, node: SceneNode, parent: SceneNode | null): Record<string, Icon> | undefined {
  const row = (group: SceneNode | null) => group?.style["flex-direction"] !== "column";
  switch (property) {
    case "justify-content":
      return ICONS[row(node) ? "horizontal" : "vertical"];
    case "align-items":
      return ICONS[row(node) ? "vertical" : "horizontal"];
    case "align-self":
      return ICONS[row(parent) ? "vertical" : "horizontal"];
    default:
      return undefined;
  }
}
