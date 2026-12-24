"use client";
import { useMemo, useSyncExternalStore, type SetStateAction } from "react";
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  window.addEventListener("dropx-change", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("dropx-change", notify);
  };
};
import { toast } from "sonner";
const temporary = new Map<string, string>();
function lookup(key: string) {
  try {
    return temporary.get(key) ?? localStorage.getItem(key);
  } catch {
    return temporary.get(key) ?? null;
  }
}
function parse<T>(raw: string | null, initial: T) {
  if (raw === null) return initial;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return initial;
  }
}
// Read browser data after hydration and notify other views in the same tab.
export function useLocal<T>(name: string, initial: T) {
  const key = "dropx:" + name;
  const raw = useSyncExternalStore(
    subscribe,
    () => lookup(key),
    () => null,
  );
  const stored = useMemo(() => parse<T | undefined>(raw, undefined), [raw]);
  function update(action: SetStateAction<T>) {
    const current = lookup(key);
    const next =
      typeof action === "function" ? (action as (old: T) => T)(parse(current, initial)) : action;
    const value = JSON.stringify(next);
    try {
      localStorage.setItem(key, value);
      temporary.delete(key);
    } catch {
      temporary.set(key, value);
      toast.warning("Storage unavailable. Changes will only last until you reload.");
    }
    window.dispatchEvent(new Event("dropx-change"));
  }
  return [stored === undefined ? initial : stored, update] as const;
}
export function useListSet<T extends number | string>(name: string, initial: T[] = []) {
  const [values, save] = useLocal(name, initial);
  const set = useMemo(() => new Set(values), [values]);
  return [
    set,
    (action: SetStateAction<Set<T>>) =>
      save((old) => Array.from(typeof action === "function" ? action(new Set(old)) : action)),
  ] as const;
}
