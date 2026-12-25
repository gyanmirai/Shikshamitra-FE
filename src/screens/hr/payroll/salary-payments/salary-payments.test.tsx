import type { SalaryPayment } from 'src/redux/hr/salary-payments-api';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { it, vi, expect, afterAll, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { act, render, screen, within, cleanup, waitFor } from '@testing-library/react';

import SalaryPaymentsWorkspace from '.';

const { toast, saved, originalApiUrl } = vi.hoisted(() => {
  const original = process.env.NEXT_PUBLIC_API_URL;
  process.env.NEXT_PUBLIC_API_URL = 'http://salary-payments.test';
  return {
    originalApiUrl: original,
    saved: vi.fn(),
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  };
});
vi.mock('src/components/toast', () => ({ shikshaMitraToast: toast }));
vi.mock('src/screens/hr/biometricAttendance/attendance-import-download-utils', () => ({
  downloadBlob: saved,
}));
vi.mock('src/redux/session-cache', () => ({
  getCachedAuthSession: async () => ({ accessToken: 'synthetic-test-token' }),
  clearCachedAuthSession: vi.fn(),
  getAuthSessionCacheRevision: () => 0,
  isAuthSessionCacheCurrent: () => true,
  isAuthSessionOwnerCurrent: () => true,
}));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/hr/payroll/payslip-generation',
  useSearchParams: () => new URLSearchParams('month=2026-11&view=payments'),
}));
vi.mock('src/hooks/use-unsaved-navigation', () => ({
  useUnsavedNavigation: () => ({
    requestNavigation: (proceed: () => void) => proceed(),
    confirmation: null,
  }),
}));

const theme = createTheme(defaultSettings);
const root = 'http://salary-payments.test/api/payroll/salary-payments';
const issue = 'HR.PayrollManagement.GenerateSalarySlip.Add';
const allPermissions = [
  issue,
  'HR.PayrollManagement.PayrollStructure.Add',
  'HR.Employee.EmployeeList.Edit',
];

const payment = (name: string, overrides: Partial<SalaryPayment> = {}): SalaryPayment => ({
  documentId: `document-${name}`,
  employeeId: `employee-${name}`,
  employeeName: name,
  employeeCode: `CODE-${name}`,
  netPay: 25000.5,
  isPaid: false,
  paidAt: null,
  paymentReference: null,
  bankName: 'State Bank of India',
  maskedAccountNumber: 'XXXXXX5678',
  ifscCode: 'SBIN0001234',
  sheetIssue: null,
  correctionPending: false,
  isOwnPayslip: false,
  bankDetailsChanged: false,
  ...overrides,
});
const month = [
  payment('Asha', { bankDetailsChanged: true }),
  payment('Bela', {
    sheetIssue: 'BANK_DETAILS_MISSING',
    bankName: null,
    maskedAccountNumber: null,
    ifscCode: null,
  }),
  payment('Chirag', { sheetIssue: 'CORRECTION_PENDING', correctionPending: true }),
  payment('Dev', { isOwnPayslip: true }),
  payment('Esha', { isPaid: true, paidAt: '2026-11-30T06:00:00Z', paymentReference: 'NEFT 7' }),
];

function makeStore(permissions: string[]) {
  const auth = {
    permissions: permissions.map((name) => ({ name, isGranted: true })),
    user: { sub: 'operator', tenantid: 'school' },
  };
  return configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      confirmPopup: () => ({ isChanges: false }),
      globalState: () => ({ currentYear: { id: 'test-year' } }),
      auth: () => auth,
    },
    middleware: (defaults) => defaults({ serializableCheck: false }).concat(api.middleware),
  });
}
let store: ReturnType<typeof makeStore>;
async function open(permissions = allPermissions) {
  store = makeStore(permissions);
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <SalaryPaymentsWorkspace onBack={vi.fn()} />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
  await screen.findByText('Asha');
}
const select = (name: string) =>
  userEvent.click(screen.getByRole('checkbox', { name: `Select salary payment for ${name}` }));

beforeEach(() => {
  vi.clearAllMocks();
  mswServer.use(http.get(root, () => HttpResponse.json({ monthYear: '2026-11', items: month })));
});
afterEach(async () => {
  cleanup();
  await act(async () => {
    store.dispatch(api.util.resetApiState());
  });
});
afterAll(() => {
  if (originalApiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
});

it('shows why someone is left off the sheet and counts only the staff each action can cover', async () => {
  await open();
  expect(screen.queryByText('Esha')).toBeNull();
  expect(screen.getByText('Bank details missing')).toBeVisible();
  expect(screen.getByText('Correction pending')).toBeVisible();
  expect(screen.getByText('Bank details changed after the payslip was issued')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Record payments (0)' })).toBeDisabled();
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Select all 4 unpaid payslips shown in this list' })
  );
  expect(screen.getByRole('button', { name: 'Download bank sheet (2)' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Record payments (2)' })).toBeEnabled();
  await userEvent.click(screen.getByRole('tab', { name: 'Paid (1)' }));
  expect(screen.getByText('NEFT 7')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('selects only the staff matching the current search', async () => {
  await open();
  await userEvent.type(screen.getByPlaceholderText('Search staff name or code'), 'bela');
  await waitFor(() => expect(screen.queryByText('Asha')).toBeNull());
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Select all 1 unpaid payslips shown in this list' })
  );
  expect(screen.getByRole('button', { name: 'Record payments (1)' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Download bank sheet (0)' })).toBeDisabled();
});

it('selects only the staff left by a column filter', async () => {
  await open();
  await userEvent.click(screen.getByRole('button', { name: 'Filter Bank sheet' }));
  await userEvent.click(await screen.findByRole('combobox'));
  await userEvent.click(await screen.findByRole('option', { name: 'Ready' }));
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() => expect(screen.queryByText('Bela')).toBeNull());
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Select all 2 unpaid payslips shown in this list' })
  );
  expect(screen.getByRole('button', { name: 'Record payments (1)' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Download bank sheet (2)' })).toBeEnabled();
});

it.each([
  { permissions: [], sheet: false, record: false },
  { permissions: [issue], sheet: false, record: true },
  { permissions: allPermissions, sheet: true, record: true },
])('offers only permitted actions (%#)', async ({ permissions, sheet, record }) => {
  await open(permissions);
  expect(!!screen.queryByRole('button', { name: /Download bank sheet/ })).toBe(sheet);
  expect(!!screen.queryByRole('button', { name: /Record payments/ })).toBe(record);
  expect(screen.queryAllByRole('checkbox').length > 0).toBe(record);
});

it('downloads the sheet without keeping the account numbers in the store', async () => {
  let body: unknown;
  mswServer.use(
    http.post(`${root}/bank-sheet`, async ({ request }) => {
      body = await request.json();
      return new HttpResponse('0012345678', {
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      });
    })
  );
  await open();
  await select('Asha');
  await select('Bela');
  await userEvent.click(screen.getByRole('button', { name: 'Download bank sheet (1)' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent('1 staff member with a total of ₹25,000.5');
  expect(dialog).toHaveTextContent('1 staff member you selected cannot be included.');
  expect(dialog).toHaveTextContent('Bank details changed for 1 staff member');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Download' }));
  await waitFor(() =>
    expect(saved).toHaveBeenCalledWith(expect.any(Blob), 'Salary_bank_sheet_2026-11.xlsx')
  );
  expect(body).toEqual({ monthYear: '2026-11', documentIds: ['document-Asha'] });
  expect(JSON.stringify(store.getState())).not.toContain('0012345678');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('keeps the sheet dialog open and saves nothing when the server refuses', async () => {
  mswServer.use(
    http.post(`${root}/bank-sheet`, () =>
      HttpResponse.json(
        { error: { code: 'HR:Payroll:030059', message: 'Refresh the list.' } },
        { status: 403 }
      )
    )
  );
  await open();
  await select('Asha');
  await userEvent.click(screen.getByRole('button', { name: 'Download bank sheet (1)' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Download' })
  );
  await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
  expect(saved).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toBeVisible();
});

it('retries an unanswered payment request with the same key and lists anyone not recorded', async () => {
  const requests: Array<Record<string, unknown>> = [];
  mswServer.use(
    http.post(`${root}/record`, async ({ request }) => {
      requests.push((await request.json()) as Record<string, unknown>);
      if (requests.length === 1) return HttpResponse.error();
      return HttpResponse.json({
        items: [
          { documentId: 'document-Asha', employeeName: 'Asha', outcome: 'RECORDED' },
          { documentId: 'document-Bela', employeeName: 'Bela', outcome: 'ALREADY_PAID' },
        ],
      });
    })
  );
  await open();
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Select all 4 unpaid payslips shown in this list' })
  );
  await userEvent.click(screen.getByRole('button', { name: 'Record payments (2)' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent('2 staff members, total ₹50,001');
  expect(dialog).toHaveTextContent('2 staff members you selected will be left out');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Record payments' }));
  expect(await within(dialog).findByText('Enter a payment reference.')).toBeVisible();
  expect(requests).toHaveLength(0);
  await userEvent.type(
    within(dialog).getByRole('textbox', { name: /Payment reference/ }),
    'NEFT 8'
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Record payments' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
  expect(within(dialog).getByRole('textbox', { name: /Payment reference/ })).toHaveValue('NEFT 8');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Record payments' }));
  expect(
    await within(dialog).findByText('Already recorded as paid by another entry.')
  ).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[1]).toEqual(requests[0]);
  expect(requests[0]).toMatchObject({
    monthYear: '2026-11',
    documentIds: ['document-Asha', 'document-Bela'],
    reference: 'NEFT 8',
  });
  expect(toast.success).not.toHaveBeenCalled();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('button', { name: 'Record payments (0)' })).toBeDisabled();
});
