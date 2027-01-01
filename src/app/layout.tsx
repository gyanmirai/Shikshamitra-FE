import 'src/global.css';
// ----------------------------------------------------------------------

import type { Metadata, Viewport } from 'next';

import { CONFIG } from 'src/config-global';
import { primary } from 'src/theme/core/palette';
import { detectSettings } from 'src/components/settings/server';
import { ColorSchemeScript } from 'src/theme/color-scheme-script';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AppShell } from './app-shell';
import NextAuthSessionProvider from './providers';
import ReduxProvider from '../redux/reduxProvider';
import { HrSessionScript } from './hr-session-script';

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
      <head>
        <HrSessionScript />
      </head>
      <body>
        <ColorSchemeScript />
        <NextAuthSessionProvider>
          <ReduxProvider>
            <AppShell settings={settings}>{children}</AppShell>
          </ReduxProvider>
        </NextAuthSessionProvider>
      </body>
    </html>
  );
}
