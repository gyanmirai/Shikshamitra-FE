import { notificationSeverities, defaultToastPreferences } from './toast-preferences';

import type { NotificationPatch, NotificationPreferences } from './toast-preferences';

type Save = (patch: NotificationPatch) => Promise<NotificationPreferences>;
type Reload = () => Promise<NotificationPreferences>;
type Snapshot = {
  preferences: NotificationPreferences;
  savedPreferences: NotificationPreferences;
  saving: boolean;
  failed: boolean;
};

let activePreferences: NotificationPreferences = defaultToastPreferences;

export const getActiveToastPreferences = () => activePreferences;

export function setActiveToastPreferences(preferences: NotificationPreferences) {
  activePreferences = preferences;
}

function mergePatches(patch: NotificationPatch, next?: NotificationPatch): NotificationPatch {
  const merged = { ...patch, ...next };
  for (const severity of notificationSeverities) {
    if (patch[severity] && next?.[severity]) {
      merged[severity] = { ...patch[severity], ...next[severity] };
    }
  }
  return merged;
}

function omitChanges(
  patch: NotificationPatch,
  other: NotificationPatch,
  onlyEqual = false
): NotificationPatch {
  const retained = { ...patch };
  const shouldOmit = <T extends object>(value: T, compare: T, key: keyof T) =>
    Object.hasOwn(compare, key) && (!onlyEqual || value[key] === compare[key]);

  for (const key of ['position', 'buttonMode', 'displayTimeMs'] as const) {
    if (shouldOmit(patch, other, key)) delete retained[key];
  }
  for (const severity of notificationSeverities) {
    const fields = patch[severity];
    const comparison = other[severity];
    if (!fields || !comparison) continue;
    const remaining = { ...fields };
    for (const field of Object.keys(fields) as (keyof typeof fields)[]) {
      if (shouldOmit(fields, comparison, field)) delete remaining[field];
    }
    if (Object.keys(remaining).length) retained[severity] = remaining;
    else delete retained[severity];
  }
  return retained;
}

export function createToastPreferencesStore(save: Save, reload?: Reload) {
  let confirmed: NotificationPreferences = defaultToastPreferences;
  let inFlight: NotificationPatch | undefined;
  let pending: NotificationPatch = {};
  let failed: NotificationPatch = {};
  let current: Snapshot = {
    preferences: confirmed,
    savedPreferences: confirmed,
    saving: false,
    failed: false,
  };
  const listeners = new Set<() => void>();

  function publish() {
    current = {
      preferences: { ...confirmed, ...mergePatches(mergePatches(confirmed, inFlight), pending) },
      savedPreferences: confirmed,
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
      let relevant = patch;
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
          relevant = omitChanges(relevant, server, true);
        }
      }
      failed = mergePatches(failed, omitChanges(relevant, pending));
    } finally {
      inFlight = undefined;
      publish();
      flush();
    }
  }

  function update(patch: NotificationPatch) {
    failed = omitChanges(failed, patch);
    pending = mergePatches(pending, patch);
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
    hydrate(preferences: NotificationPreferences) {
      confirmed = preferences;
      publish();
    },
    update,
    retry: () => update({ ...failed }),
  };
}
