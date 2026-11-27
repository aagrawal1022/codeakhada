export interface TrailStep {
  label: string;
  href: string;
}

export interface TrailStorage {
  steps: TrailStep[];
  /** Pathname the trail was built for; a visit to any other page clears it. */
  to: string;
}

const TRAIL_KEY = "codeakhada.doubt-trail";
const listeners = new Set<() => void>();

/** Raw snapshot for useSyncExternalStore; a string so identity is stable between reads. */
export function getTrailSnapshot(): string | null {
  try {
    return sessionStorage.getItem(TRAIL_KEY);
  } catch {
    return null;
  }
}

export function getServerTrailSnapshot(): string | null {
  return null;
}

export function subscribeTrail(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

export function parseTrail(raw: string | null): TrailStorage | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as TrailStorage;
  } catch {
    return null;
  }
}

export function readTrail(): TrailStorage | null {
  return parseTrail(getTrailSnapshot());
}

export function writeTrail(trail: TrailStorage | null) {
  try {
    if (trail && trail.steps.length) sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail));
    else sessionStorage.removeItem(TRAIL_KEY);
  } catch {
    // Private mode or storage disabled: the trail is a convenience only.
  }
  listeners.forEach((l) => l());
}
