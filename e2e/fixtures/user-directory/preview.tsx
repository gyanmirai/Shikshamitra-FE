import '@fontsource/public-sans/400.css';
import '@fontsource/public-sans/600.css';
import 'src/components/scrollbar/styles.css';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { createTheme } from 'src/theme/create-theme';
import { Box, Button, CssBaseline } from '@mui/material';
import { defaultSettings } from 'src/components/settings';
import UserTable from 'src/screens/security/user/user-table';
import AcademicPermissionDialog from 'src/screens/security/user/academic-permission-dialog';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';

import type { UserRecord } from 'src/screens/security/user/user-record';

const features = new URLSearchParams(window.location.search);
const canManage = features.has('managePermissions');
const academic = features.get('academic');
const tenantYear = { id: 'fixture-year', name: '2026-2027' };
const store = configureStore({
  reducer: {
    auth: () => ({
      permissions: [
        { name: 'AbpIdentity.Users.ManagePermissions', isGranted: canManage },
        { name: 'ShikshaMitra.UserScope.Manage', isGranted: Boolean(academic) },
        { name: 'ShikshaMitra.UserScope.View', isGranted: Boolean(academic) },
        { name: 'ShikshaMitra.UserScope.BulkAssign', isGranted: academic === 'write' },
      ],
    }),
    globalState: () => ({ currentYear: tenantYear }),
    confirmPopup,
    [api.reducerPath]: api.reducer,
  },
  middleware: (defaults) => defaults().concat(api.middleware),
});

function ThemeToggle() {
  const { mode, setMode } = useColorScheme();
  return <Button onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>Switch theme</Button>;
}

function DirectoryPreview() {
  const [user, setUser] = useState<UserRecord | null>(null);
  return (
    <Box component="main" sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
      <UserTable
        onAction={(action, account) => {
          if (action === 'academic') setUser(account);
        }}
      />
      <AcademicPermissionDialog
        key={user?.id}
        open={Boolean(user)}
        user={user}
        onClose={() => setUser(null)}
      />
    </Box>
  );
}

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <ThemeProvider theme={createTheme(defaultSettings)} defaultMode="light">
      <CssBaseline />
      <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', minHeight: 0, p: 1 }}>
        <Box>
          Synthetic User Directory. No school data is changed. <ThemeToggle />
        </Box>
        <DirectoryPreview />
      </Box>
    </ThemeProvider>
  </Provider>
);
