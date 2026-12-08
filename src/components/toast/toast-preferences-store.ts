import { defaultToastPreferences } from './toast-preferences';

import type { ToastPreferences } from './toast-preferences';

type ToastPatch = Partial<ToastPreferences>;
type Save = (patch: ToastPatch) => Promise<ToastPreferences>;
type Reload = () => Promise<ToastPreferences>;
type Snapshot = { preferences: ToastPreferences; saving: boolean; failed: boolean };

let activePreferences = defaultToastPreferences;

export const getActiveToastPreferences = () => activePreferences;

export function setActiveToastPreferences(preferences: ToastPreferences) {
  activePreferences = preferences;
}

export function createToastPreferencesStore(save: Save, reload?: Reload) {
  let confirmed = defaultToastPreferences;
  let inFlight: ToastPatch | undefined;
  let pending: ToastPatch = {};
  let failed: ToastPatch = {};
  let current: Snapshot = { preferences: confirmed, saving: false, failed: false };
  const listeners = new Set<() => void>();

  function publish() {
    current = {
      preferences: { ...confirmed, ...inFlight, ...pending },
      saving: Boolean(inFlight),
      failed: Object.keys(failed).length > 0,
    };
    listeners.forEach((listener) => listener());
  }

  async function flush() {
    if (inFlight || Object.keys(pending).length === 0) return;

    const patch = pending;
    inFlight = patch;
    pending = {};
    publish();
    try {
      confirmed = await save(patch);
    } catch (error) {
      const relevant = { ...patch };
      if (
        reload &&
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR')
      ) {
        const server = await reload().catch(() => undefined);
        if (server) {
          confirmed = server;
          (Object.keys(relevant) as (keyof ToastPreferences)[]).forEach((key) => {
            if (server[key] === relevant[key]) delete relevant[key];
          });
        }
      }
      (Object.keys(pending) as (keyof ToastPreferences)[]).forEach((key) => delete relevant[key]);
      failed = { ...failed, ...relevant };
    } finally {
      inFlight = undefined;
      publish();
      flush();
    }
  }

  function update(patch: ToastPatch) {
    (Object.keys(patch) as (keyof ToastPreferences)[]).forEach((key) => delete failed[key]);
    pending = { ...pending, ...patch };
    if (inFlight) publish();
    else flush();
  }

  return {
    snapshot: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    hydrate(preferences: ToastPreferences) {
      confirmed = preferences;
      publish();
    },
    update,
    retry: () => update({ ...failed }),
  };
}
