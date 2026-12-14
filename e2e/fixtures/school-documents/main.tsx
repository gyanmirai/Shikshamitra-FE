import 'src/components/scrollbar/styles.css';

import type { UnknownAction } from '@reduxjs/toolkit';

import { useState } from 'react';
import { Toaster } from 'sonner';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { instituteSetupType } from 'src/redux/tagTypes';
import { createAction, configureStore } from '@reduxjs/toolkit';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { Box, Alert, Stack, Button, CssBaseline } from '@mui/material';
import SchoolDocumentsScreen from 'src/screens/setting/school-documents';
import { defaultSettings } from 'src/components/settings/config-settings';
import { schoolDocumentActions } from 'src/screens/setting/school-documents/types';

import { setFixtureAccount } from './auth';

const access = new URLSearchParams(window.location.search).get('access') ?? 'full';
const grants = Object.values(schoolDocumentActions)
  .filter((name) => access === 'full' || (access === 'view' && name === schoolDocumentActions.view))
  .map((name) => ({ name, isGranted: true }));
const changeAccount = createAction<Parameters<typeof setFixtureAccount>[0]>(
  'fixture/change-school-documents-account'
);
const clearGrants = createAction('fixture/clear-school-documents-grants');
const initialAuth = {
  user: { sub: 'account-a' },
  sessionContext: { tenantId: 'school-a' },
  initializationVersion: 1,
  permissions: grants,
  permissionsInitialized: true,
};
const store = configureStore({
  reducer: {
    auth: (state: typeof initialAuth | undefined, action: UnknownAction) => {
      const current = state ?? initialAuth;
      if (clearGrants.match(action)) return { ...current, permissions: [] };
      if (!changeAccount.match(action)) return current;
      return {
        ...current,
        user: { sub: action.payload.sub },
        sessionContext: { tenantId: action.payload.tenantid },
        initializationVersion: current.initializationVersion + 1,
      };
    },
    confirmPopup: () => ({ isChanges: false }),
    [api.reducerPath]: api.reducer,
  },
  middleware: (defaults) => defaults({ serializableCheck: false }).concat(api.middleware),
});

window.addEventListener('fixture:refresh-school-documents', () => {
  store.dispatch(api.util.invalidateTags([instituteSetupType.schoolDocuments]));
});
window.addEventListener('fixture:change-school-documents-account', (event) => {
  const owner = (event as CustomEvent<Parameters<typeof setFixtureAccount>[0]>).detail;
  setFixtureAccount(owner);
  clearCachedAuthSession();
  store.dispatch(changeAccount(owner));
});
window.addEventListener('fixture:clear-school-documents-grants', () =>
  store.dispatch(clearGrants())
);

function App() {
  const [dark, setDark] = useState(false);
  const theme = createTheme({ ...defaultSettings, colorScheme: dark ? 'dark' : 'light' });
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme} forceThemeRerender>
        <CssBaseline />
        <Box
          sx={{
            height: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            minWidth: 0,
            maxWidth: 1500,
            mx: 'auto',
            p: { xs: 1, sm: 3 },
          }}
        >
          <Alert severity="info" sx={{ flexShrink: 0 }}>
            Test workspace: production School Documents screen and real API, synthetic
            authentication and disposable SQLite. No school data is changed.
          </Alert>
          <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap sx={{ py: 1, flexShrink: 0 }}>
            <Button
              onClick={() => {
                setDark(!dark);
                document.documentElement.setAttribute(
                  'data-mui-color-scheme',
                  dark ? 'light' : 'dark'
                );
              }}
            >
              Switch Theme
            </Button>
            <Button onClick={() => fetch('/fixture/fail-save', { method: 'POST' })}>
              Fail Next Save
            </Button>
            <Button onClick={() => fetch('/fixture/fail-preview', { method: 'POST' })}>
              Fail Next Preview
            </Button>
          </Stack>
          <SchoolDocumentsScreen />
        </Box>
        <Toaster />
      </ThemeProvider>
    </Provider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
