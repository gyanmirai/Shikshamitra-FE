import type { SalaryPayment, SalaryPaymentException } from 'src/redux/hr/salary-payments-api';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { employeeType } from 'src/redux/tagTypes';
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
const session = vi.hoisted(() => ({ tenantid: 'school' }));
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
vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: { profile: { sub: 'operator', tenantid: session.tenantid } } }),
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
const view = 'HR.PayrollManagement.GenerateSalarySlip.View';
const issue = 'HR.PayrollManagement.GenerateSalarySlip.Add';
const reconcileView = 'Finance.Accounts.Reconciliation.View';
const reconcileAdd = 'Finance.Accounts.Reconciliation.Add';
const reviewer = [view, reconcileView, reconcileAdd];
const allPermissions = [
  view,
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
  bankRevision: `revision-${name}`,
  canOpenException: true,
  paymentException: null,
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
  payment('Esha', { isPaid: true, paidAt: '2026-11-30T06:00:00Z', paymentReference: '••••1007' }),
];

function paymentPage(request: Request, rows = month) {
  const input = new URL(request.url).searchParams;
  const matches = (status: string) =>
    rows.filter(
      (row) =>
        (row.paymentException && !row.paymentException.resolution
          ? 'review'
          : row.isPaid
            ? 'paid'
            : 'unpaid') === status
    );
  const amount = (status: string) => matches(status).reduce((sum, row) => sum + row.netPay, 0);
  const skip = Number(input.get('skipCount'));
  const size = Number(input.get('maxResultCount'));
  const search = (input.get('search') || '').toLowerCase();
  const filtered = matches(input.get('status')!).filter(
    (row) =>
      `${row.employeeName} ${row.employeeCode}`.toLowerCase().includes(search) &&
      (input.get('filters[0].value') !== 'Ready' || !row.sheetIssue)
  );
  return HttpResponse.json({
    monthYear: '2026-11',
    items: filtered.slice(skip, skip + size),
    totalCount: filtered.length,
    summary: {
      unpaid: matches('unpaid').length,
      paid: matches('paid').length,
      review: matches('review').length,
      unpaidNetPay: amount('unpaid'),
      paidNetPay: amount('paid'),
      reviewNetPay: amount('review'),
    },
  });
}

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
  const element = () => (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <SalaryPaymentsWorkspace onBack={vi.fn()} />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
  const { rerender } = render(element());
  if (permissions.includes(view)) await screen.findByText('Asha');
  return () => rerender(element());
}
const select = (name: string) =>
  userEvent.click(screen.getByRole('checkbox', { name: `Select salary payment for ${name}` }));

beforeEach(() => {
  session.tenantid = 'school';
  vi.clearAllMocks();
  mswServer.use(http.get(root, ({ request }) => paymentPage(request)));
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
  expect(screen.getByText('Verify bank details against the issued payslip')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Record payments (0)' })).toBeDisabled();
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Select all 4 unpaid payslips shown in this list' })
  );
  expect(screen.getByRole('button', { name: 'Download bank sheet (2)' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Record payments (2)' })).toBeEnabled();
  await userEvent.click(screen.getByRole('tab', { name: 'Paid (1)' }));
  expect(await screen.findByText('••••1007')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('selects only the staff matching the current search', async () => {
  await open();
  await userEvent.type(screen.getByPlaceholderText('Search staff name or code'), 'bela');
  await waitFor(() => expect(screen.queryByText('Asha')).toBeNull());
  await userEvent.click(
    await screen.findByRole('checkbox', { name: 'Select all 1 unpaid payslips shown in this list' })
  );
  expect(screen.getByRole('button', { name: 'Record payments (1)' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Download bank sheet (0)' })).toBeDisabled();
});

it('sends server column criteria and preserves the unfiltered monthly totals', async () => {
  const queries: URLSearchParams[] = [];
  mswServer.use(
    http.get(root, ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return paymentPage(request);
    })
  );
  await open();
  await userEvent.click(screen.getByRole('button', { name: 'Sort by Net pay' }));
  await waitFor(() => expect(queries.at(-1)?.get('sorting')).toBe('netPay asc'));
  await userEvent.click(await screen.findByRole('button', { name: 'Filter Bank sheet' }));
  await userEvent.click(await screen.findByRole('combobox'));
  await userEvent.click(await screen.findByRole('option', { name: 'Ready' }));
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(await screen.findByRole('checkbox', { name: /Select all 2/ })).toBeEnabled();
  expect(Object.fromEntries(queries.at(-1)!)).toMatchObject({
    'filters[0].column': 'sheetIssue',
    'filters[0].type': 'equals',
    'filters[0].value': 'Ready',
    sorting: 'netPay asc',
    skipCount: '0',
    maxResultCount: '25',
  });
  expect(screen.getByRole('tab', { name: 'Unpaid (4)' })).toBeVisible();
  expect(screen.getByText('Unpaid this month · ₹1,00,002')).toBeVisible();
});

it('selects only the staff left by a column filter', async () => {
  await open();
  await userEvent.click(screen.getByRole('button', { name: 'Filter Bank sheet' }));
  await userEvent.click(await screen.findByRole('combobox'));
  await userEvent.click(await screen.findByRole('option', { name: 'Ready' }));
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() => expect(screen.queryByText('Bela')).toBeNull());
  await userEvent.click(
    await screen.findByRole('checkbox', { name: 'Select all 2 unpaid payslips shown in this list' })
  );
  expect(screen.getByRole('button', { name: 'Record payments (1)' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Download bank sheet (2)' })).toBeEnabled();
});

it.each([
  { permissions: [], sheet: false, record: false },
  { permissions: [issue], sheet: false, record: false },
  { permissions: [view], sheet: false, record: false },
  { permissions: [view, issue], sheet: false, record: true },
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
  expect(dialog).toHaveTextContent('Verify the accounts for 1 staff member');
  expect(within(dialog).getByRole('button', { name: 'Download' })).toBeDisabled();
  await userEvent.click(within(dialog).getByRole('checkbox', { name: /I verified/ }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Download' }));
  await waitFor(() =>
    expect(saved).toHaveBeenCalledWith(expect.any(Blob), 'Salary_bank_sheet_2026-11.xlsx')
  );
  expect(body).toEqual({
    monthYear: '2026-11',
    documentIds: ['document-Asha'],
    bankRevisions: { 'document-Asha': 'revision-Asha' },
    confirmChangedDetails: true,
  });
  expect(JSON.stringify(store.getState())).not.toContain('0012345678');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('keeps the sheet dialog open and saves nothing when the server refuses', async () => {
  mswServer.use(
    http.post(`${root}/bank-sheet`, () =>
      HttpResponse.json(
        { error: { code: 'HR:Payroll:030059', message: 'Refresh the list.' } },
        { status: 409 }
      )
    )
  );
  await open();
  await select('Asha');
  await userEvent.click(screen.getByRole('button', { name: 'Download bank sheet (1)' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('checkbox', { name: /I verified/ })
  );
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Download' })
  );
  await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
  expect(saved).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Refresh list' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('button', { name: 'Download bank sheet (0)' })).toBeDisabled();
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

const pending: SalaryPaymentException = {
  id: 'review-a',
  kind: 'UNKNOWN',
  reason: 'Transfer receipt missing',
  openedAt: '2026-11-30T06:00:00Z',
  canResolve: true,
  resolution: null,
  resolutionNote: null,
  reference: null,
  resolvedAt: null,
};

function withReview(overrides: Partial<SalaryPayment> = {}) {
  const row = payment('Fatima', {
    paymentException: pending,
    sheetIssue: 'EXCEPTION_PENDING',
    canOpenException: false,
    ...overrides,
  });
  mswServer.use(http.get(root, ({ request }) => paymentPage(request, [...month, row])));
}

it.each([
  { change: 'bank revision', update: { bankRevision: 'new' } },
  { change: 'staff code', update: { employeeCode: 'outside-group' } },
  { change: 'staff name', update: { employeeName: 'Revised name' } },
])(
  'requests one bounded page, then rejects a changed $change outside that page',
  async ({ update }) => {
    const staff = Array.from({ length: 32 }, (_, i) => payment(i === 0 ? 'Asha' : `Test ${i}`));
    const selections: unknown[] = [];
    const pages: URLSearchParams[] = [];
    mswServer.use(
      http.get(root, ({ request }) => {
        pages.push(new URL(request.url).searchParams);
        return paymentPage(request, staff);
      }),
      http.post(`${root}/selection`, async ({ request }) => {
        selections.push(await request.json());
        const items = staff.map((row, index) =>
          index === 31 && selections.length > 1 ? { ...row, ...update } : row
        );
        return HttpResponse.json({ monthYear: '2026-11', items, totalCount: items.length });
      })
    );
    await open();
    expect(pages).toHaveLength(1);
    expect(Object.fromEntries(pages[0])).toEqual({
      monthYear: '2026-11',
      skipCount: '0',
      maxResultCount: '25',
      status: 'unpaid',
    });
    expect(screen.queryByText('Test 31')).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', { name: /Select all 32/ }));
    const prepare = await screen.findByRole('button', { name: 'Download bank sheet (32)' });
    await userEvent.click(prepare);
    expect(await screen.findByText(/selected payslips or bank details changed/)).toBeVisible();
    expect(selections).toEqual([
      { monthYear: '2026-11' },
      { monthYear: '2026-11', documentIds: staff.map((row) => row.documentId) },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Download bank sheet (0)' })).toBeDisabled();
  }
);

it('does not ask for a partial selection above the batch limit', async () => {
  const staff = Array.from({ length: 1001 }, (_, index) =>
    payment(index === 0 ? 'Asha' : `Staff ${index}`)
  );
  mswServer.use(http.get(root, ({ request }) => paymentPage(request, staff)));
  await open();
  await userEvent.click(screen.getByRole('checkbox', { name: /Select all 1001/ }));
  expect(await screen.findByText(/Select up to 1000 staff/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Record payments (0)' })).toBeDisabled();
});

it('drops the previous school selection and evidence when the school changes', async () => {
  const rerender = await open();
  await select('Asha');
  await userEvent.click(screen.getByRole('button', { name: 'Record payments (1)' }));
  expect(screen.getByRole('dialog')).toBeVisible();
  session.tenantid = 'different-school';
  rerender();
  expect(await screen.findByText('Asha')).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Record payments (0)' })).toBeDisabled();
});

it('clears sensitive selection and review drafts when refreshed access is denied', async () => {
  await open();
  await select('Asha');
  await userEvent.click(screen.getByRole('button', { name: 'Report issue for Asha' }));
  const dialog = within(screen.getByRole('dialog'));
  await userEvent.type(
    dialog.getByRole('textbox', { name: /Reason for review/ }),
    'Synthetic draft'
  );
  mswServer.use(http.get(root, () => HttpResponse.json({ detail: 'Denied' }, { status: 403 })));
  await act(async () => {
    store.dispatch(api.util.invalidateTags([employeeType.salarySlip]));
  });
  expect(await screen.findByText(/Access to salary payments/)).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByText('Asha')).toBeNull();
  mswServer.use(http.get(root, ({ request }) => paymentPage(request)));
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Asha')).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Record payments (0)' })).toBeDisabled();
});

it('invalidates consent if a background refresh replaces the reviewed bank account', async () => {
  await open();
  await select('Asha');
  await userEvent.click(screen.getByRole('button', { name: 'Download bank sheet (1)' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('checkbox', { name: /I verified/ }));
  expect(within(dialog).getByRole('button', { name: 'Download' })).toBeEnabled();
  const updated = payment('Asha', { bankRevision: 'changed', bankDetailsChanged: true });
  mswServer.use(http.get(root, ({ request }) => paymentPage(request, [updated])));
  await act(async () => {
    store.dispatch(api.util.invalidateTags([employeeType.salarySlip]));
  });
  expect(await within(dialog).findByRole('button', { name: 'Refresh list' })).toBeEnabled();
  expect(within(dialog).queryByRole('button', { name: 'Download' })).toBeNull();
  expect(saved).not.toHaveBeenCalled();
});

it.each([
  { sheetIssue: 'NEW_ISSUE' },
  { paymentException: { ...pending, kind: 'NEW_KIND', resolution: 'UNPAID' } },
  { paymentException: { ...pending, resolution: 'NEW_STATUS' } },
])(
  'blocks unknown payment states on refresh and clears the reviewed selection (%#)',
  async (drift) => {
    await open();
    await select('Asha');
    mswServer.use(
      http.get(root, ({ request }) =>
        paymentPage(request, [{ ...month[0], ...drift } as SalaryPayment])
      )
    );
    await act(async () => {
      store.dispatch(api.util.invalidateTags([employeeType.salarySlip]));
    });
    expect(await screen.findByText(/Payment status could not be verified/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Record payments/ })).toBeNull();
    mswServer.use(http.get(root, ({ request }) => paymentPage(request)));
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Asha')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Record payments (0)' })).toBeDisabled();
  }
);

it('keeps an unknown recording result unresolved and reuses the reviewed request on retry', async () => {
  const attempts: unknown[] = [];
  mswServer.use(
    http.post(`${root}/record`, async ({ request }) => {
      attempts.push(await request.json());
      return HttpResponse.json({
        items: [
          {
            documentId: 'document-Asha',
            employeeName: 'Asha',
            outcome: attempts.length === 1 ? 'NEW_OUTCOME' : 'RECORDED',
          },
        ],
      });
    })
  );
  await open();
  await select('Asha');
  await userEvent.click(screen.getByRole('button', { name: 'Record payments (1)' }));
  const dialog = within(screen.getByRole('dialog'));
  const evidence = dialog.getByRole('textbox', { name: /Payment reference/ });
  await userEvent.type(evidence, 'Case 101');
  const submit = dialog.getByRole('button', { name: 'Record payments' });
  await userEvent.click(submit);
  expect(await dialog.findByText(/full payment receipt could not be verified/)).toBeVisible();
  expect(evidence).toBeDisabled();
  expect(toast.success).not.toHaveBeenCalled();
  await userEvent.click(submit);
  await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toEqual(attempts[0]);
});

it('excludes a missing bank revision and allows reporting an uncertain transfer only for eligible staff', async () => {
  mswServer.use(
    http.get(root, ({ request }) =>
      paymentPage(request, [payment('Asha', { bankRevision: null }), ...month.slice(1)])
    )
  );
  await open();
  await select('Asha');
  expect(screen.getByRole('button', { name: 'Download bank sheet (0)' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Report issue for Chirag' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Report issue for Dev' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Report issue for Asha' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.queryByRole('combobox')).toBeNull();
  expect(dialog.getByText(/Bank sheets and payment entry stay on hold/)).toBeVisible();
});

it('preserves a paid transfer report and retries lost responses with the original command key', async () => {
  const requests: Array<Record<string, unknown>> = [];
  mswServer.use(
    http.post(`${root}/exceptions`, async ({ request }) => {
      requests.push((await request.json()) as Record<string, unknown>);
      if (requests.length === 1) return HttpResponse.error();
      return HttpResponse.json({ ...pending, kind: 'RETURNED' });
    })
  );
  await open([view, issue]);
  await userEvent.click(screen.getByRole('tab', { name: 'Paid (1)' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Report issue for Esha' }));
  const dialog = within(screen.getByRole('dialog'));
  const submit = dialog.getByRole('button', { name: 'Report issue' });
  await userEvent.click(submit);
  expect(await dialog.findByText('Choose the payment issue.')).toBeVisible();
  expect(requests).toHaveLength(0);
  await userEvent.click(dialog.getByRole('combobox', { name: /Payment issue/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'Transfer returned' }));
  const reason = dialog.getByRole('textbox', { name: /Reason for review/ });
  await userEvent.type(reason, ' Bank reversal ');
  await userEvent.click(submit);
  await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
  expect(reason).toHaveValue(' Bank reversal ');
  await userEvent.click(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(requests).toHaveLength(2);
  expect(requests[1]).toEqual(requests[0]);
  expect(requests[0]).toEqual({
    documentId: 'document-Esha',
    idempotencyKey: expect.any(String),
    kind: 'RETURNED',
    reason: 'Bank reversal',
  });
});

it.each([
  { permissions: allPermissions, allowed: true },
  { permissions: [view, reconcileAdd], allowed: true },
  { permissions: [view, reconcileView], allowed: true },
  { permissions: reviewer, allowed: false },
])(
  'keeps exceptions out of regular batches and requires both Finance grants plus independent review (%#)',
  async ({ permissions, allowed }) => {
    withReview({ paymentException: { ...pending, canResolve: allowed } });
    await open(permissions);
    expect(screen.queryByText('Fatima')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Unpaid (4)' })).toBeVisible();
    await userEvent.click(screen.getByRole('tab', { name: 'Under review (1)' }));
    expect(await screen.findByText('Fatima')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Resolve for Fatima' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /Record payments/ })).toBeNull();
  }
);

it('requires a verified date for a paid exception and never offers to undo the original payment', async () => {
  withReview({ isPaid: true, paymentReference: '••••1234', paidAt: '2026-11-30T06:00:00Z' });
  await open(reviewer);
  await userEvent.click(screen.getByRole('tab', { name: 'Under review (1)' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Resolve for Fatima' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.queryByRole('combobox')).toBeNull();
  expect(dialog.getByRole('textbox', { name: /Payment reference/ })).toHaveValue('');
  await userEvent.click(dialog.getByRole('button', { name: 'Confirm payment' }));
  expect(await dialog.findByText('Enter the payment date and time.')).toBeVisible();
  expect(dialog.getByText('Enter a payment reference.')).toBeVisible();
  expect(dialog.getByText('Explain your decision.')).toBeVisible();
  expect(toast.success).not.toHaveBeenCalled();
});

it('retains the Finance decision across transport failures and blocks a stale resolution', async () => {
  withReview();
  const requests: Array<Record<string, unknown>> = [];
  mswServer.use(
    http.post(`${root}/exceptions/review-a/resolve`, async ({ request }) => {
      requests.push((await request.json()) as Record<string, unknown>);
      if (requests.length === 1) return HttpResponse.error();
      return HttpResponse.json(
        { error: { code: 'HR:Payroll:030063', message: 'Already resolved.' } },
        { status: 409 }
      );
    })
  );
  await open(reviewer);
  await userEvent.click(screen.getByRole('tab', { name: 'Under review (1)' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Resolve for Fatima' }));
  const dialog = within(screen.getByRole('dialog'));
  await userEvent.click(dialog.getByRole('combobox', { name: /Verified outcome/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'No payment made' }));
  await userEvent.type(dialog.getByRole('textbox', { name: /Payment reference/ }), ' Case 27 ');
  await userEvent.type(
    dialog.getByRole('textbox', { name: /Resolution note/ }),
    ' Transfer failed '
  );
  const submit = dialog.getByRole('button', { name: 'Confirm unpaid' });
  await userEvent.click(submit);
  await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
  await userEvent.click(submit);
  expect(await dialog.findByText(/check the latest payment status/)).toBeVisible();
  expect(submit).toBeDisabled();
  expect(requests).toHaveLength(2);
  expect(requests[1]).toEqual(requests[0]);
  expect(requests[0]).toEqual({
    documentId: 'document-Fatima',
    resolution: 'UNPAID',
    resolutionNote: 'Transfer failed',
    reference: 'Case 27',
    idempotencyKey: expect.any(String),
  });
});
