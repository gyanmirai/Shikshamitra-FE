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
import { transportPaths, transportPermissions, transportSetupViewPermissions, transportNotificationPermissions, transportAttendancePermissions, transportRequestPermissions } from 'src/constants/transport-menu';
import { studentPermissions } from 'src/constants/student-menu';
import { financePermissions } from 'src/constants/finance-menu';

import Link from './navigation';
import { api } from './mock-service';
import { StudentTransportProfilePreview } from './student-profile';
import { SettingDeletionPreview } from './setting-deletion-preview';
import { AsyncDeletionPreview } from './async-deletion-preview';
import { profileEnd, profileStart, profileYearId } from './student-profile-data';

const query = new URLSearchParams(window.location.search);
const readOnly = query.has('readonly');
const isStudentProfilePreview = window.location.pathname === '/student-transport-preview';
const profilePermission = query.get('access');
const isIndependentDeletionPreview = window.location.pathname === '/async-deletion-preview';
const profilePermissions = isStudentProfilePreview ? [
  studentPermissions.records.studentList,
  ...(profilePermission !== 'denied' ? [transportRequestPermissions.view] : []),
  ...(profilePermission === null || profilePermission === 'finance-view-only' ? [transportAttendancePermissions.view, `${financePermissions.fees.structureAssign}.View`] : []),
  ...(!readOnly && profilePermission === null ? [`${financePermissions.fees.structureAssign}.StopOptionalService`] : []),
  ...(!readOnly && (profilePermission === null || profilePermission === 'finance-view-only') ? [transportRequestPermissions.write] : []),
] : [];
const allPermissions = [transportPermissions.root, transportPermissions.dashboard,
  ...transportSetupViewPermissions, transportNotificationPermissions.view,
  ...profilePermissions,
  ...(isIndependentDeletionPreview ? [financePermissions.fees.settings.chargeCategoryActions.view, financePermissions.fees.settings.chargeCategoryActions.delete] : []),
  ...(readOnly ? [] : [transportNotificationPermissions.manage, transportNotificationPermissions.remove])];
const store = configureStore({
  reducer: {
    [api.reducerPath]: api.reducer, confirmPopup,
    globalState: () => ({ currentYear: { id: profileYearId, name: '2026–2027', startDate: profileStart, endDate: profileEnd, boards: [{ id: 'board-a', name: 'CBSE', educationMediums: [{ id: 'medium-a', name: 'English' }] }] }, currentBoard: { id: 'board-a' }, currentMedium: { id: 'medium-a' } }),
    auth: () => ({ sessionContext: { accountMode: 'tenant', tenantId: 'synthetic-tenant' },
      user: { sub: 'synthetic-user' }, loading: false, permissionsInitialized: true,
      permissions: allPermissions.map((name) => ({ name, isGranted: true })) }),
  },
  middleware: (getDefault) => getDefault({ serializableCheck: false }).concat(api.middleware),
});

function Workspace() {
  const pathname = usePathname();
  if (pathname === '/student-transport-preview') return <StudentTransportProfilePreview />;
  if (pathname === '/setting-deletion-preview') return <SettingDeletionPreview />;
  if (pathname === '/async-deletion-preview') return <AsyncDeletionPreview />;
  if (pathname === transportPaths.setup || pathname === '/') return <TransportSetupScreen />;
  return <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', p: 1, minWidth: 0 }}>
    <Stack direction="row" sx={{ mb: 1 }}><Button component={Link} href={transportPaths.setup}>Setup guide</Button></Stack>
    {pathname === transportPaths.notification ? <TransportNotificationScreen /> : <Button component={Link} href={transportPaths.setup}>Return to guide</Button>}
  </Box>;
}

const profileMode = isStudentProfilePreview && !query.has('light') ? 'dark' : 'light';
createRoot(document.getElementById('root')!).render(
  <Provider store={store}><ThemeProvider theme={createTheme({ ...defaultSettings, colorScheme: profileMode })} defaultMode={profileMode}><CssBaseline />
    <LocalizationProvider dateAdapter={AdapterDayjs}><Workspace /><Toaster /></LocalizationProvider>
  </ThemeProvider></Provider>
);
