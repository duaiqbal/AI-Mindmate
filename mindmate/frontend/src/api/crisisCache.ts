import type { CrisisResource } from "./types";

/** The only key this module writes. Public crisis data only; never user content. */
export const CRISIS_CACHE_KEY = "mindmate.crisisResources.v1";

export interface CrisisCacheEntry {
  savedAt: string;
  resources: CrisisResource[];
}

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function saveCrisisResources(resources: CrisisResource[]): void {
  try {
    const entry: CrisisCacheEntry = { savedAt: new Date().toISOString(), resources };
    storage()?.setItem(CRISIS_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Storage full or blocked: the cache is a convenience only.
  }
}

export function loadCrisisResources(): CrisisCacheEntry | null {
  try {
    const raw = storage()?.getItem(CRISIS_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as CrisisCacheEntry).savedAt === "string" &&
      Array.isArray((parsed as CrisisCacheEntry).resources)
    ) {
      return parsed as CrisisCacheEntry;
    }
  } catch {
    // Invalid JSON or blocked storage.
  }
  return null;
}
