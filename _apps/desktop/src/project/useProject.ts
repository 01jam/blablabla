import type { ProjectState, ProjectStore } from "@csuite/document";
import { useSyncExternalStore } from "react";

export function useProjectState(store: ProjectStore): ProjectState {
  return useSyncExternalStore(store.subscribe, store.getState);
}
