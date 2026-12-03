/**
 * Last-good fallback + single-flight for slow, large server fetches (ideology ~6 MB, quality aggregate ~1.5 MB).
 * Both are over Next's 2 MB data-cache limit, so every dynamic request re-downloads them; under a burst of
 * concurrent requests the backend times out. This keeps one in-flight fetch per key and, when a fetch fails,
 * serves the last successful value from this server instance (warm instances only; memory is per instance).
 *
 * Pure module: no "server-only", no "@/" aliases, so `node --test` can load it directly.
 */

export type LastGoodEntry<T> = { value: T; at: number };

export type LastGoodStore = {
  values: Map<string, LastGoodEntry<unknown>>;
  inFlight: Map<string, Promise<unknown>>;
};

export function createLastGoodStore(): LastGoodStore {
  return { values: new Map(), inFlight: new Map() };
}

/** Shared store for the server process. Tests pass their own store instead. */
const defaultStore = createLastGoodStore();

export type LastGoodOptions = {
  store?: LastGoodStore;
  warn?: (message: string, error: unknown) => void;
  now?: () => number;
};

/**
 * Run `fetcher` for `key`, sharing one call among concurrent callers.
 * Success stores the value with a timestamp. Failure returns the stored value (with a warning) when there is one,
 * otherwise rethrows the original error.
 */
export function withLastGood<T>(key: string, fetcher: () => Promise<T>, options: LastGoodOptions = {}): Promise<T> {
  const store = options.store ?? defaultStore;
  const warn = options.warn ?? ((message, error) => console.warn(message, error));
  const now = options.now ?? Date.now;

  const pending = store.inFlight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const run = (async () => {
    try {
      // Defer the call so a synchronous throw still settles after the in-flight entry is registered.
      const value = await Promise.resolve().then(fetcher);
      store.values.set(key, { value, at: now() });
      return value;
    } catch (error) {
      const stored = store.values.get(key) as LastGoodEntry<T> | undefined;
      if (stored) {
        const ageSec = Math.round((now() - stored.at) / 1000);
        warn(`[lastGood] ${key} fetch failed; serving last good value from ${ageSec}s ago`, error);
        return stored.value;
      }
      throw error;
    } finally {
      store.inFlight.delete(key);
    }
  })();

  store.inFlight.set(key, run);
  return run;
}
