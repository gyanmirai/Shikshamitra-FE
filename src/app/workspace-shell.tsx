'use client';

import type { SettingsProviderProps } from 'src/components/settings/types';
import type { ToastPreferencesRead } from 'src/components/toast/use-toast-preferences-read';

import { Snackbar } from 'src/components/snackbar';
import { ThemeProvider } from 'src/theme/theme-provider';
import { ProgressBar } from 'src/components/progress-bar';
import KeyboardShortcut from 'src/components/keyboard-shortcut';
import { NotificationDialogHost } from 'src/components/toast/notification-dialog';
import { SettingsProvider } from 'src/components/settings/context/settings-provider';
import { SettingsDrawerHost } from 'src/components/settings/drawer/settings-drawer-host';
import { ToastPreferencesProvider } from 'src/components/toast/toast-preferences-provider';
import { LocalizationProvider } from 'src/components/Localization-provider/localization-provider';

import { AppContent } from './app-content';

export default function WorkspaceShell({
  children,
  settings,
  preferences,
}: SettingsProviderProps & { preferences: ToastPreferencesRead }) {
  return (
    <>
      <KeyboardShortcut />
      <LocalizationProvider>
        <SettingsProvider settings={settings}>
          <ThemeProvider>
            <ToastPreferencesProvider read={preferences}>
              <Snackbar />
              <NotificationDialogHost />
              <ProgressBar />
              <SettingsDrawerHost />
              <AppContent>{children}</AppContent>
            </ToastPreferencesProvider>
          </ThemeProvider>
        </SettingsProvider>
      </LocalizationProvider>
    </>
  );
}
