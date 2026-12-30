"use client";

/**
 * React integration for the Laser Lab save store.
 *
 * `useSave` subscribes the component tree to the single `SaveStore`
 * instance, exposes an updater that round-trips through storage, and keeps
 * any notice ("corrupt" / "unavailable") in sync.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { SaveStore, type Save, type SaveIssue } from "../core/save";

function browserStorage() {
  return window.localStorage;
}

export interface SaveApi {
  save: Save;
  issue: SaveIssue;
  update: (mutator: (save: Save) => Save) => void;
  reset: () => void;
}

export function useSave(): SaveApi {
  const storeRef = useRef<SaveStore | null>(null);
  if (storeRef.current === null && typeof window !== "undefined") {
    storeRef.current = new SaveStore(browserStorage);
  }
  // Snapshot updates the state when `update` is called. Server render falls
  // back to a default save so hydration is stable.
  const initial = storeRef.current?.getSnapshot() ?? {
    data: new SaveStore(() => ({
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })).getSnapshot().data,
    issue: null as SaveIssue,
  };
  const [snapshot, setSnapshot] = useState(initial);

  useEffect(() => {
    if (storeRef.current) setSnapshot(storeRef.current.getSnapshot());
  }, []);

  const update = useCallback((mutator: (save: Save) => Save) => {
    const store = storeRef.current;
    if (!store) return;
    store.update(mutator);
    setSnapshot(store.getSnapshot());
  }, []);

  const reset = useCallback(() => {
    const store = storeRef.current;
    if (!store) return;
    store.reset();
    setSnapshot(store.getSnapshot());
  }, []);

  return { save: snapshot.data, issue: snapshot.issue, update, reset };
}
