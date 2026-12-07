import { SimpleGrid } from "@mantine/core";
import type { ReactNode } from "react";

/** Sotto questa larghezza un campo va a capo: da largo i campi stanno affiancati, da stretto uno sotto l'altro. */
const MIN_FIELD_WIDTH = 120;

/** I campi di una card, affiancati finché ognuno ha almeno `minWidth` px. */
export function FieldGrid({ minWidth = MIN_FIELD_WIDTH, children }: { minWidth?: number; children: ReactNode }) {
  return (
    <SimpleGrid minColWidth={minWidth} autoFlow="auto-fit" spacing={4}>
      {children}
    </SimpleGrid>
  );
}
