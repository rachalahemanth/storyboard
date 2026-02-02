"use client";

import { useState, useEffect, useCallback } from "react";

export type RecentItem<T extends string = string> = {
  type: T;
  id: number | string;
  title: string;
  subtitle: string;
  timestamp: number;
};

const DEFAULT_STORAGE_KEY = "command-palette-recents";
const DEFAULT_MAX_RECENTS = 5;

export interface UseRecentsOptions {
  storageKey?: string;
  maxRecents?: number;
}

export function useRecents<T extends string = string>(options: UseRecentsOptions = {}) {
  const { storageKey = DEFAULT_STORAGE_KEY, maxRecents = DEFAULT_MAX_RECENTS } = options;
  const [recents, setRecents] = useState<RecentItem<T>[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        setRecents(JSON.parse(stored));
      }
    } catch {
      // Ignore localStorage errors
    }
  }, [storageKey]);

  // Listen for storage changes from other components/tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) {
        try {
          setRecents(JSON.parse(e.newValue));
        } catch {
          // Ignore parse errors
        }
      }
    };

    // Also listen for custom events for same-tab updates
    const handleCustomEvent = (e: CustomEvent) => {
      if (e.detail?.key === storageKey && e.detail?.value) {
        try {
          setRecents(JSON.parse(e.detail.value));
        } catch {
          // Ignore parse errors
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("recents-updated" as any, handleCustomEvent);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("recents-updated" as any, handleCustomEvent);
    };
  }, [storageKey]);

  const addRecent = useCallback(
    (item: Omit<RecentItem<T>, "timestamp">) => {
      setRecents((prev) => {
        // Remove duplicate if exists (normalize id to string for comparison)
        const filtered = prev.filter(
          (r) => !(r.type === item.type && String(r.id) === String(item.id))
        );
        // Add to front with timestamp
        const updated = [
          { ...item, timestamp: Date.now() } as RecentItem<T>,
          ...filtered,
        ].slice(0, maxRecents);

        // Persist to localStorage
        try {
          const json = JSON.stringify(updated);
          localStorage.setItem(storageKey, json);
          // Dispatch custom event for same-tab updates
          window.dispatchEvent(
            new CustomEvent("recents-updated", {
              detail: { key: storageKey, value: json },
            })
          );
        } catch {
          // Ignore localStorage errors
        }

        return updated;
      });
    },
    [storageKey, maxRecents]
  );

  const clearRecents = useCallback(() => {
    setRecents([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore localStorage errors
    }
  }, [storageKey]);

  return { recents, addRecent, clearRecents };
}

export interface RoutePattern<T extends string> {
  type: T;
  pattern: RegExp;
  idGroup?: number; // Which capture group has the ID, defaults to 1
}
