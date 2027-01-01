import 'src/components/scrollbar/styles.css';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { createRoot } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { Snackbar } from 'src/components/snackbar';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { hrPermissions } from 'src/constants/hr-menus';
import { setupListeners } from '@reduxjs/toolkit/query';
import { Box, Alert, CssBaseline } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { PayrollBankReview } from 'src/screens/hr/employee/payroll-bank-review';
import RunPayroll from 'src/screens/hr/payroll/run-payroll/runPayroll';
import { defaultSettings } from 'src/components/settings/config-settings';
import PayrollSettings from 'src/screens/hr/payroll/setting/payroll-settings';
import PayrollOverviewPage from 'src/app/(auth-route)/hr/(Payroll-Management)/payroll/page';
import MonthlyPayslips from 'src/screens/hr/payroll/salarySlip-generate/salarySlipGenerate';
import PayrollApprovalWorkflow from 'src/screens/hr/payroll/setting/payroll-approval-workflow';
import MonthlyPayslipsWorkspace from 'src/screens/hr/payroll/payslip-generation/monthly-payslips-workspace';

const params = new URLSearchParams(window.location.search);
const {payroll} = hrPermissions;
const actor = params.get('actor') ?? sessionStorage.getItem('payroll-fixture-actor');
if (actor) {
  sessionStorage.setItem('payroll-fixture-actor', actor);
  document.cookie = `payrollFixtureActor=${encodeURIComponent(actor)}; path=/; SameSite=Strict`;
}
const roles = actor === 'hr' ? [payroll.runPayrollSubmit, payroll.runPayrollExportReview, `${payroll.runPayroll}.Add`]
  : actor === 'principal' ? [payroll.runPayrollLock, payroll.runPayrollExportReview]
    : actor === 'section-reviewer' ? [`${payroll.runPayroll}.Add`]
      : actor === 'section-hr' ? [payroll.runPayrollSubmit, payroll.runPayrollLock, `${payroll.runPayroll}.Add`]
        : actor === 'manager' ? [payroll.runPayrollManageWorkflow, payroll.runPayrollSubmit]
      : actor === 'auditor' ? [payroll.runPayrollViewAudit] : [];
const overviewView = `${payroll.overview}.View`;
const runPayrollView = `${payroll.runPayroll}.View`;
const payslipsView = `${payroll.generateSalarySlip}.View`;
const rolePermissions = new Map<string, string[]>([
  ['overview-only', [overviewView, payroll.runPayroll]],
  ['overview-payslips', [overviewView, payslipsView]],
  ['payments', [payslipsView, `${payroll.generateSalarySlip}.Add`, payroll.payrollStructureActions.add,
    `${hrPermissions.employee.list}.Edit`]],
  ['run-only', [runPayrollView]],
  ['review-only', [payroll.runPayrollReviewSection]],
  ['denied', []],
]);
const permissions =
  (actor && rolePermissions.get(actor)) || [overviewView, payslipsView, runPayrollView, ...roles];
const {pathname} = window.location;
const workbench = window.location.pathname.endsWith('/run-payroll');
const store = configureStore({
  reducer: {
    auth: () => ({
      user: { profile: { sub: actor || 'default', tenantid: params.get('school') || 'school' } },
      permissionsInitialized: true,
      permissions: permissions.map((name) => ({
        name,
        isGranted: true,
      })),
    }),
    globalState: () => ({ currentYear: { id: 'year-2026', name: '2026-27' } }),
    confirmPopup: () => ({ isChanges: false }),
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});
setupListeners(store.dispatch);
const dark = params.get('theme') === 'dark';
createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <ThemeProvider
      defaultMode={dark ? 'dark' : 'light'}
      modeStorageKey="payroll-fixture-mode"
      theme={createTheme({ ...defaultSettings, colorScheme: dark ? 'dark' : 'light' })}
    >
      <CssBaseline />
      <Snackbar />
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <Box sx={{ p: 2, minWidth: 0 }}>
          <Alert severity="info" sx={{ mb: 2 }}>
            Synthetic local payroll data. No school records are changed.
          </Alert>
          {pathname.endsWith('/bank-review') ? (
            <PayrollBankReview employeeId="staff-1" disabled={false} review={{
              id: 'request-1', submittedByMe: actor === 'maker',
              proposed: { bankName: 'Example Bank', branchName: 'Main', accountHolderName: 'Synthetic Staff',
                accountNumber: '0012345678', ifscCode: 'SBIN0001234' },
            }} />
          ) : pathname.endsWith('/approval-workflow') ? (
            <Box sx={{ display: 'flex', height: 'calc(100dvh - 128px)', minWidth: 0 }}>
              <PayrollApprovalWorkflow />
            </Box>
          ) : pathname.endsWith('/setting') ? (
            <PayrollSettings />
          ) : pathname.endsWith('/payslip-generation') && params.get('view') === 'payments' ? (
            <Box sx={{ display: 'flex', height: 'calc(100dvh - 128px)', minWidth: 0 }}>
              <MonthlyPayslipsWorkspace />
            </Box>
          ) : pathname.endsWith('/payslip-generation') ? (
            <MonthlyPayslips />
          ) : workbench ? (
            <RunPayroll />
          ) : (
            <PayrollOverviewPage />
          )}
        </Box>
      </LocalizationProvider>
    </ThemeProvider>
  </Provider>
);
