import 'src/global.css';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { createRoot } from 'react-dom/client';
import { Box, CssBaseline } from '@mui/material';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import HrDashboard from 'src/screens/hr/hr-dashboard';
import { hrPermissions } from 'src/constants/hr-menus';
import { setupListeners } from '@reduxjs/toolkit/query';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import LeaveCenter from 'src/screens/hr/leave-request/leave-center';
import AttendanceDashboard from 'src/screens/hr/attendance-dashboard';
import HRPolicyOverview from 'src/screens/hr/policies/HRPolicyOverview';
import { defaultSettings } from 'src/components/settings/config-settings';
import PayrollHome from 'src/screens/hr/payroll/payroll-home/payroll-home';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import { dashboardPermissions } from 'src/screens/hr/hr-dashboard/operational-dashboard-state';

const params = new URLSearchParams(window.location.search);
const scenario = params.get('scenario') ?? 'school';
document.cookie = `hrDashboardScenario=${encodeURIComponent(scenario)}; path=/; SameSite=Strict`;

const { attendance, employee, payroll, leaveManagement, policies, policyActions } = hrPermissions;
const everything = [
  ...Object.values(dashboardPermissions),
  attendance.root,
  attendance.markAttendance,
  `${attendance.biometricAttendance}.View`,
  employee.root,
  employee.list,
  payroll.root,
  payroll.overview,
  `${payroll.runPayroll}.View`,
  payroll.payrollStructure,
  payroll.compensationRevisionActions.view,
  `${payroll.generateSalarySlip}.View`,
  payroll.settings.root,
  payroll.settings.salaryTemplateActions.view,
  leaveManagement.root,
  leaveManagement.leaveCenter,
  `${leaveManagement.approvals}.Add`,
  policies.root,
  policies.calendars,
  policies.attendance,
  policies.assignments,
  hrLeavePolicyPermissions.view,
  policies.payroll,
  policyActions.view,
];
const permissions = params.get('grants')?.split(',').filter(Boolean) ?? everything;
const store = configureStore({
  reducer: {
    auth: () => ({
      user: { profile: { sub: 'fixture-user', tenantid: 'fixture-school' } },
      employee: { id: 'fixture-employee' },
      permissionsInitialized: true,
      permissions: permissions.map((name) => ({ name, isGranted: true })),
    }),
    globalState: () => ({
      currentYear: {
        id: 'year-2026',
        name: '2026-27',
        startDate: '2026-04-01',
        endDate: '2027-03-31',
      },
    }),
    confirmPopup: () => ({ isChanges: false }),
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});
setupListeners(store.dispatch);

const { pathname } = window.location;
const dark = params.get('theme') === 'dark';
createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <ThemeProvider
      defaultMode={dark ? 'dark' : 'light'}
      modeStorageKey="hr-dashboards-fixture-mode"
      theme={createTheme({ ...defaultSettings, colorScheme: dark ? 'dark' : 'light' })}
    >
      <CssBaseline />
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <Box component="main" sx={{ p: { xs: 1, md: 2 }, minWidth: 0 }}>
          {pathname.endsWith('/attendance-dashboard') ? (
            <AttendanceDashboard />
          ) : pathname.startsWith('/hr/payroll') ? (
            <PayrollHome />
          ) : pathname.endsWith('/leave-center') ? (
            <LeaveCenter context="hr" initialTab="balance" />
          ) : pathname.endsWith('/policies') ? (
            <HRPolicyOverview />
          ) : (
            <HrDashboard />
          )}
        </Box>
      </LocalizationProvider>
    </ThemeProvider>
  </Provider>
);
