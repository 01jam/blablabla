import type { Project } from "./model";

/** Un punto della cronologia: il progetto, cosa era selezionato e quando ci si è arrivati. */
export interface HistoryStep {
  project: Project;
  selection: string[];
  /** Millisecondi dal 1970, come `Date.now()`. */
  at: number;
}

/** La cronologia intera, dal passo più vecchio al più nuovo; `index` è quello in cui si è. */
export interface History {
  steps: HistoryStep[];
  index: number;
}

/** Quello che serve per disegnare la cronologia: quando è nato ogni passo, e dove si è. */
export interface Timeline {
  times: number[];
  index: number;
}
