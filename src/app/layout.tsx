import 'src/global.css';
// ----------------------------------------------------------------------

import type { Metadata, Viewport } from 'next';

import { CONFIG } from 'src/config-global';
import { primary } from 'src/theme/core/palette';
import { Snackbar } from 'src/components/snackbar';
import { ThemeProvider } from 'src/theme/theme-provider';
import { ProgressBar } from 'src/components/progress-bar';
import { detectSettings } from 'src/components/settings/server';
import KeyboardShortcut from 'src/components/keyboard-shortcut';
import { ColorSchemeScript } from 'src/theme/color-scheme-script';
import { defaultSettings } from 'src/components/settings/config-settings';
import { NotificationDialogHost } from 'src/components/toast/notification-dialog';
import { SettingsProvider } from 'src/components/settings/context/settings-provider';
import { SettingsDrawerHost } from 'src/components/settings/drawer/settings-drawer-host';
import { ToastPreferencesProvider } from 'src/components/toast/toast-preferences-provider';
import { LocalizationProvider } from 'src/components/Localization-provider/localization-provider';

import { AppContent } from './app-content';
import NextAuthSessionProvider from './providers';
import ReduxProvider from '../redux/reduxProvider';

// ----------------------------------------------------------------------

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: primary.main,
};

export const metadata: Metadata = {
  title: {
    default: CONFIG.site.name,
    template: `%s | ${CONFIG.site.name}`,
  },
};

type Props = { children: React.ReactNode };

export default async function RootLayout({ children }: Props) {
  const settings = CONFIG.isStaticExport ? defaultSettings : await detectSettings();

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ColorSchemeScript />
        <NextAuthSessionProvider>
          <ReduxProvider>
            <KeyboardShortcut />
            <LocalizationProvider>
              <SettingsProvider
                settings={settings}
                // caches={CONFIG.isStaticExport ? 'localStorage' : 'cookie'}
              >
                <ThemeProvider>
                  <ToastPreferencesProvider>
                    <Snackbar />
                    <NotificationDialogHost />
                    <ProgressBar />
                    <SettingsDrawerHost />
                    <AppContent>{children}</AppContent>
                  </ToastPreferencesProvider>
                </ThemeProvider>
              </SettingsProvider>
            </LocalizationProvider>
          </ReduxProvider>
        </NextAuthSessionProvider>
      </body>
    </html>
  );
}
