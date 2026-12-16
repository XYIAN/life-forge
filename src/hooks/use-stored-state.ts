'use client';

import { useCallback, useRef, useSyncExternalStore } from 'react';

/**
 * localStorage-backed state built on useSyncExternalStore.
 *
 * The server and the first client render use `fallback`; once hydrated the stored value is used.
 * Writes go to localStorage and notify every hook (and tab) reading the same key, so no effect is
 * needed to load or save.
 */

const listeners = new Set<() => void>();

// Values whose last write failed (storage full or blocked). They stay readable for the session,
// as the old useState-based code did, until a later write to the same key succeeds.
const unsaved = new Map<string, unknown>();

function notify() {
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

type Update<T> = T | ((prev: T) => T);

/** How a value is turned into the string kept in localStorage. Defaults to JSON. */
export interface StorageCodec<T> {
  parse: (raw: string) => unknown;
  stringify: (value: T) => string;
}

/** For keys that hold a bare string (not JSON), such as a theme name. */
export const plainStringCodec: StorageCodec<string> = {
  parse: raw => raw,
  stringify: value => value,
};

export function useStoredState<T>(
  key: string,
  fallback: T,
  revive: (parsed: unknown) => T = parsed => parsed as T,
  codec: StorageCodec<T> = { parse: JSON.parse, stringify: JSON.stringify }
): [T, (next: Update<T>) => void, () => void] {
  // Keep the caller's fallback/revive stable without forcing callers to memoise them.
  const fallbackRef = useRef(fallback);
  const reviveRef = useRef(revive);
  const codecRef = useRef(codec);
  const cache = useRef<{ raw: string; value: T } | null>(null);

  const getSnapshot = useCallback((): T => {
    if (unsaved.has(key)) return unsaved.get(key) as T;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return fallbackRef.current;
    }
    if (raw === null) return fallbackRef.current;
    if (cache.current && cache.current.raw === raw) return cache.current.value;
    let value: T;
    try {
      value = reviveRef.current(codecRef.current.parse(raw));
    } catch (error) {
      console.error(`Error loading "${key}" from storage:`, error);
      value = fallbackRef.current;
    }
    cache.current = { raw, value };
    return value;
  }, [key]);

  const value = useSyncExternalStore(subscribe, getSnapshot, () => fallbackRef.current);

  const set = useCallback(
    (next: Update<T>) => {
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(getSnapshot()) : next;
      try {
        localStorage.setItem(key, codecRef.current.stringify(resolved));
        unsaved.delete(key);
      } catch (error) {
        console.error(`Error saving "${key}" to storage:`, error);
        unsaved.set(key, resolved);
      }
      notify();
    },
    [key, getSnapshot]
  );

  const remove = useCallback(() => {
    unsaved.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
    notify();
  }, [key]);

  return [value, set, remove];
}

const noopSubscribe = () => () => {};

/** False during server render and hydration, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}
