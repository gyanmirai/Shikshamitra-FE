import {
  toastPositions,
  toastButtonModes,
  resolveNotificationRule,
  defaultToastPreferences,
} from './toast-preferences';

import type { NotificationRule, NotificationPreferences } from './toast-preferences';

const STORAGE_KEY = 'shikshamitra.login.error-dialog';

type LoginErrorDialog = Pick<NotificationRule, 'dialogPosition' | 'dialogButtonMode'>;

export function rememberLoginErrorDialog(preferences: NotificationPreferences) {
  const { presentation, dialogPosition, dialogButtonMode } = resolveNotificationRule(
    preferences,
    'error'
  );

  try {
    if (presentation === 'dialog') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ dialogPosition, dialogButtonMode }));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Sign-in still works when browser storage is unavailable.
  }
}

export function getLoginToastPreferences(): NotificationPreferences {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<LoginErrorDialog> | null;
      const dialogPosition = toastPositions.find((position) => position === parsed?.dialogPosition);
      const dialogButtonMode = toastButtonModes.find((mode) => mode === parsed?.dialogButtonMode);
      if (dialogPosition && dialogButtonMode && dialogButtonMode !== 'none') {
        return {
          ...defaultToastPreferences,
          error: { presentation: 'dialog', dialogPosition, dialogButtonMode },
        };
      }
    }
  } catch {
    // Use the default notification if storage is blocked or invalid.
  }

  return defaultToastPreferences;
}
