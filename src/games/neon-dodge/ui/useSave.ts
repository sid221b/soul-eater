"use client";

import { useSyncExternalStore } from "react";
import { SAVE_KEY, SaveStore, defaultSave, type SaveSnapshot } from "../core/save";

let store: SaveStore | null = null;

/** The one save store for this tab. Only call this in the browser. */
export function getSaveStore(): SaveStore {
  store ??= new SaveStore(() => window.localStorage);
  return store;
}

function subscribe(listener: () => void): () => void {
  const saves = getSaveStore();
  const onStorage = (event: StorageEvent) => {
    if (event.key === SAVE_KEY || event.key === null) saves.reload();
  };
  window.addEventListener("storage", onStorage);
  const unsubscribe = saves.subscribe(listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    unsubscribe();
  };
}

/** Prerendered HTML uses defaults. The stored save replaces them right after hydration. */
const SERVER_SNAPSHOT: SaveSnapshot = { data: defaultSave(), issue: null };

export function useSave(): SaveSnapshot {
  return useSyncExternalStore(
    subscribe,
    () => getSaveStore().getSnapshot(),
    () => SERVER_SNAPSHOT,
  );
}
