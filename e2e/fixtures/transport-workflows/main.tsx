import React from 'react';
import { Toaster } from 'sonner';
import { Provider } from 'react-redux';
import { createRoot } from 'react-dom/client';
import { usePathname } from 'next/navigation';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import TransportSetupScreen from 'src/screens/transport/setup';
import { Box, Stack, Button, CssBaseline } from '@mui/material';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import TransportNotificationScreen from 'src/screens/transport/transport-notification/transport-notification-screen';
import { transportPaths, transportPermissions, transportSetupViewPermissions, transportNotificationPermissions } from 'src/constants/transport-menu';

import Link from './navigation';
import { api } from './mock-service';

const query = new URLSearchParams(window.location.search);
const readOnly = query.has('readonly');
const allPermissions = [transportPermissions.root, transportPermissions.dashboard,
  ...transportSetupViewPermissions, transportNotificationPermissions.view,
  ...(readOnly ? [] : [transportNotificationPermissions.manage, transportNotificationPermissions.remove])];
const store = configureStore({
  reducer: {
    [api.reducerPath]: api.reducer, confirmPopup,
    globalState: () => ({ currentYear: { id: 'year-a', name: '2026–2027' }, currentBoard: { id: 'board-a' }, currentMedium: { id: 'medium-a' } }),
    auth: () => ({ sessionContext: { accountMode: 'tenant', tenantId: 'synthetic-tenant' },
      user: { sub: 'synthetic-user' }, loading: false, permissionsInitialized: true,
      permissions: allPermissions.map((name) => ({ name, isGranted: true })) }),
  },
  middleware: (getDefault) => getDefault({ serializableCheck: false }).concat(api.middleware),
});

function Workspace() {
  const pathname = usePathname();
  if (pathname === transportPaths.setup || pathname === '/') return <TransportSetupScreen />;
  return <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', p: 1, minWidth: 0 }}>
    <Stack direction="row" sx={{ mb: 1 }}><Button component={Link} href={transportPaths.setup}>Setup guide</Button></Stack>
    {pathname === transportPaths.notification ? <TransportNotificationScreen /> : <Button component={Link} href={transportPaths.setup}>Return to guide</Button>}
  </Box>;
}

createRoot(document.getElementById('root')!).render(
  <Provider store={store}><ThemeProvider theme={createTheme(defaultSettings)}><CssBaseline />
    <LocalizationProvider dateAdapter={AdapterDayjs}><Workspace /><Toaster /></LocalizationProvider>
  </ThemeProvider></Provider>
);
