"use client";

import { useSyncExternalStore } from "react";

/**
 * Saved vehicles, recently viewed and the compare tray. They live only in this
 * browser's localStorage, hold nothing but public listing slugs, and are never
 * sent anywhere except to look those public listings up.
 */
export type GarageList = "saved" | "recent" | "compare";

const KEY: Record<GarageList, string> = {
  saved: "goibex:saved",
  recent: "goibex:recent",
  compare: "goibex:compare",
};
export const GARAGE_LIMIT: Record<GarageList, number> = { saved: 30, recent: 8, compare: 3 };
const SLUG_RE = /^[a-z0-9-]{1,120}$/;
const EMPTY: string[] = [];

const cache = new Map<GarageList, string[]>();
const listeners = new Set<() => void>();

function read(list: GarageList): string[] {
  if (typeof window === "undefined") return EMPTY;
  const hit = cache.get(list);
  if (hit) return hit;
  let value: string[] = EMPTY;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY[list]) ?? "[]");
    if (Array.isArray(parsed)) {
      value = parsed.filter((s): s is string => typeof s === "string" && SLUG_RE.test(s)).slice(0, GARAGE_LIMIT[list]);
    }
  } catch {
    // Storage blocked or corrupted: behave as empty.
  }
  cache.set(list, value);
  return value;
}

function write(list: GarageList, value: string[]) {
  cache.set(list, value);
  try {
    window.localStorage.setItem(KEY[list], JSON.stringify(value));
  } catch {
    // Private mode / quota: the in-memory copy still works for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key && Object.values(KEY).includes(e.key)) {
      cache.clear();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useGarage(list: GarageList): string[] {
  return useSyncExternalStore(subscribe, () => read(list), () => EMPTY);
}

/** Returns false when the list is full (compare tray holds 3). */
export function toggleInGarage(list: GarageList, slug: string): boolean {
  const current = read(list);
  if (current.includes(slug)) {
    write(list, current.filter((s) => s !== slug));
    return true;
  }
  if (current.length >= GARAGE_LIMIT[list]) return false;
  write(list, [slug, ...current]);
  return true;
}

export function removeFromGarage(list: GarageList, slug: string) {
  write(list, read(list).filter((s) => s !== slug));
}

export function clearGarage(list: GarageList) {
  write(list, []);
}

export function recordRecentlyViewed(slug: string) {
  if (!SLUG_RE.test(slug)) return;
  write("recent", [slug, ...read("recent").filter((s) => s !== slug)].slice(0, GARAGE_LIMIT.recent));
}
