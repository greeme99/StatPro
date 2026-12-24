import { type Dispatch, type SetStateAction, useEffect, useState } from "react";

/**
 * useState that survives leaving the page within the same browser tab, so going back from a result keeps the inputs.
 * ponytail: stores plain JSON in sessionStorage per key; a form schema change only needs a new key.
 */
export function useDraftState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const storageKey = `statpro-draft:${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = globalThis.sessionStorage?.getItem(storageKey);
      if (saved !== null && saved !== undefined) return JSON.parse(saved) as T;
    } catch { /* unreadable draft: fall back to the default */ }
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  useEffect(() => {
    try { globalThis.sessionStorage?.setItem(storageKey, JSON.stringify(value)); } catch { /* storage full or blocked: keep working without it */ }
  }, [storageKey, value]);
  return [value, setValue];
}
