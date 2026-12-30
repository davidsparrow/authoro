// SPDX-License-Identifier: Apache-2.0
import { createContext } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";
import type { TrackerStore } from "../db/store";
import type { TrackerData } from "../model/schema";

export const StoreContext = createContext<TrackerStore | null>(null);

/** The store and its current data; re-renders whenever the data changes. */
export function useStore(): { store: TrackerStore; data: TrackerData } {
  const store = useContext(StoreContext);
  if (!store) throw new Error("StoreContext is missing");
  const [data, setData] = useState(store.data);
  useEffect(() => {
    const unsubscribe = store.subscribe(() => setData(store.data));
    setData(store.data); // in case it changed between render and subscribe
    return unsubscribe;
  }, [store]);
  return { store, data };
}

/** The current hash route, e.g. `#/song/S-123` → `["song", "S-123"]`. */
export function useRoute(): string[] {
  const read = () =>
    window.location.hash
      .replace(/^#\/?/, "")
      .split(/[?#]/)[0]!
      .split("/")
      .filter(Boolean)
      .map(decodeURIComponent);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export function href(...parts: string[]): string {
  return `#/${parts.map(encodeURIComponent).join("/")}`;
}

export function navigate(...parts: string[]): void {
  window.location.hash = href(...parts);
}

/** Runs an async action, keeping track of whether it's busy and what went wrong. */
export function useAction(): {
  busy: boolean;
  error: string | null;
  run: (action: () => Promise<unknown>) => Promise<boolean>;
  clear: () => void;
} {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return {
    busy,
    error,
    clear: () => setError(null),
    run: async (action) => {
      setBusy(true);
      setError(null);
      try {
        await action();
        return true;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : String(caught));
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}

/**
 * Local form state that resets when `key` changes (for example, when the
 * stored record is saved elsewhere), but never on mount, so nothing typed in
 * the first moments is overwritten.
 */
export function useResettable<T>(
  compute: () => T,
  key: string | number | undefined,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(compute);
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    setValue(compute());
  }, [key]);
  return [value, setValue];
}

/**
 * A control that saves as soon as it's changed. It shows the new choice while
 * the change is being written, then whatever the record says.
 */
export function useSaved<T>(saved: T, save: (value: T) => Promise<unknown>): [T, (value: T) => void] {
  const [pending, setPending] = useState<{ value: T } | null>(null);
  const change = (value: T) => {
    setPending({ value });
    void save(value).finally(() => setPending(null));
  };
  return [pending ? pending.value : saved, change];
}
