import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * useState that keeps a form's inputs when the user comes back with the browser's Back button (or a reload).
 * Opening the page from a link or menu starts from the defaults again, so playbook defaults stay true.
 * ponytail: plain JSON in sessionStorage per route and field; a form schema change only needs a new field name.
 */
export function useDraftState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const storageKey = `statpro-draft:${pathname}:${key}`;
  const [value, setValue] = useState<T>(() => {
    if (navigationType === "POP") {
      try {
        const saved = globalThis.sessionStorage?.getItem(storageKey);
        if (saved !== null && saved !== undefined) return JSON.parse(saved) as T;
      } catch { /* unreadable draft: fall back to the default */ }
    }
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  useEffect(() => {
    try { globalThis.sessionStorage?.setItem(storageKey, JSON.stringify(value)); } catch { /* storage full or blocked: keep working without it */ }
  }, [storageKey, value]);
  return [value, setValue];
}
