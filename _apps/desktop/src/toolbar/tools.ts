import { IconCircle, IconHandStop, IconLine, IconPointer, IconSquare, IconTypography } from "@tabler/icons-react";
import type { Tool } from "@csuite/canvas";

export const TOOLS: { id: Tool; label: string; icon: typeof IconPointer }[] = [
  { id: "select", label: "Selezione", icon: IconPointer },
  { id: "hand", label: "Mano", icon: IconHandStop },
  { id: "rectangle", label: "Rettangolo", icon: IconSquare },
  { id: "ellipse", label: "Ellisse", icon: IconCircle },
  { id: "line", label: "Linea", icon: IconLine },
  { id: "text", label: "Testo", icon: IconTypography },
];
