import type { PayslipDocument, PayslipCorrection } from 'src/redux/hr/payslip-api';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, cleanup, waitFor, fireEvent } from '@testing-library/react';

import PayslipCorrectionDialog from './payslip-correction-dialog';
import { compareComponents, correctionLineDrafts, correctionLinesPayload } from './payslip-correction-lines';

const state = vi.hoisted(() => ({ records: [] as PayslipCorrection[], calculate: vi.fn(), optionsFailed: false }));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/customDialog', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div role="dialog">{children}</div>,
  DialogScrollContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
const { previewTds } = vi.hoisted(() => ({
  previewTds: () => ({
    unwrap: async () => ({ status: 'CALCULATED', ruleId: 'rule-1', annualTax: 124800, monthlyTax: 20000, remainingMonths: 6 }),
    abort: () => {},
    reset: () => {},
  }),
}));
vi.mock('src/redux/runPayroll/runPayrollApi', () => ({
  useHasSalaryTdsRulesQuery: (month: string) => ({ currentData: month !== '2027-09' }),
  usePreviewSalaryTdsMutation: () => [previewTds],
  useGetPayrollAdjustmentEarningOptionsQuery: () => ({
    data: state.optionsFailed ? undefined : [{ id: 'overtime', name: 'Overtime' }],
    isFetching: false,
    isError: state.optionsFailed,
  }),
}));
vi.mock('src/redux/hr/payslip-api', () => ({
  useGetPayslipCorrectionsQuery: () => ({ currentData: state.records, isLoading: false, isError: false }),
  useStartPayslipCorrectionMutation: () => [vi.fn()],
  useCalculatePayslipCorrectionMutation: () => [state.calculate],
  useReviewPayslipCorrectionMutation: () => [vi.fn()],
  useCancelPayslipCorrectionMutation: () => [vi.fn()],
  useApplyPayslipCorrectionMutation: () => [vi.fn()],
}));

const line = (id: string, name: string, amount: number, isEarning: boolean, sourceType: string | null = null) => ({
  id, name, amount, isEarning, sourceType, reason: `${name} reason`, description: null,
  earningComponentId: null, isSystemGenerated: !!sourceType && !['SALARY_TDS','MANUAL_SALARY_TDS'].includes(sourceType),
});
const lines = [
  line('bonus', 'Festival bonus', 1000, true),
  line('recovery', 'Damage recovery', 400, false),
  line('tds', 'TDS', 500, false, 'SALARY_TDS'),
  line('leave', 'Leave encashment', 900, true, 'leave_year_end_encashment'),
];
const draft: PayslipCorrection = {
  id: 'correction-a', sourceMonth: '2026-10', sourceDocumentId: 'document-a', reason: 'Correct amounts',
  status: 'DRAFT', concurrencyStamp: 'first', attendance: [], adjustments: lines, originalAdjustments: lines,
  originalEarningComponents: [], originalDeductionComponents: [], originalEarnings: 10000, originalDeductions: 900,
  originalNetPay: 9100, originalEmployerCost: 10000, candidate: null, reviewedBy: null, reviewedAt: null,
  resultDocumentId: null, settlementMonth: null,
};
const store = configureStore({ reducer: { confirmPopup: () => ({ isChanges: false }) } });
async function openAmounts(paymentStatus = 'Finalized') {
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <PayslipCorrectionDialog
          document={{ id: 'document-a', revision: 1, paymentStatus } as PayslipDocument}
          canEdit canReview canApply onClose={vi.fn()}
        />
      </ThemeProvider>
    </Provider>
  );
  fireEvent.click(await screen.findByRole('tab', { name: 'One-off amounts' }));
}
const amounts = () => within(screen.getByRole('tabpanel', { name: 'One-off amounts' }));
const change = (label: RegExp, value: string) =>
  fireEvent.change(amounts().getByRole('textbox', { name: label }), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  state.records = [draft];
  state.optionsFailed = false;
  state.calculate.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ ...draft, concurrencyStamp: 'second' }) });
});
afterEach(cleanup);

it('sends the full editable list after changing, removing and adding amounts', async () => {
  await openAmounts();
  click('Edit Festival bonus');
  expect(screen.getByRole('button', { name: 'Recalculate' })).toBeDisabled();
  change(/Amount/, '1500.50');
  click('Save amount');
  click('Remove Damage recovery');
  click('Add amount');
  change(/Name/, 'Exam duty');
  change(/Amount/, '250');
  change(/Reason/, 'October exams');
  click('Save amount');
  click('Recalculate');
  await waitFor(() => expect(state.calculate).toHaveBeenCalledExactlyOnceWith({
    id: draft.id, concurrencyStamp: 'first', attendance: [],
    adjustments: [
      { id: 'bonus', name: 'Festival bonus', amount: 1500.5, isEarning: true, reason: 'Festival bonus reason' },
      { id: 'tds', name: 'TDS', amount: 500, isEarning: false, reason: 'TDS reason' },
      { name: 'Exam duty', amount: 250, isEarning: true, reason: 'October exams' },
    ],
  }));
});

it('keeps amounts posted by other HR features read-only and leaves unchanged amounts out of the request', async () => {
  await openAmounts();
  expect(screen.getByRole('button', { name: 'Edit Leave encashment' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Remove Leave encashment' })).toBeDisabled();
  click('Recalculate');
  await waitFor(() => expect(state.calculate).toHaveBeenCalledExactlyOnceWith({ id: draft.id, concurrencyStamp: 'first', attendance: [] }));
});

it('checks required fields, amounts and duplicate TDS before saving', async () => {
  await openAmounts();
  click('Add amount');
  click('Save amount');
  expect(screen.getByText('Enter a name.')).toBeInTheDocument();
  expect(screen.getByText('Enter a reason.')).toBeInTheDocument();
  expect(screen.getByText('Enter a positive amount with up to two decimal places.')).toBeInTheDocument();
  fireEvent.mouseDown(amounts().getByRole('combobox', { name: 'Type' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Deduction' }));
  change(/Name/, 'Income Tax');
  change(/Amount/, '10');
  change(/Reason/, 'Second tax');
  click('Save amount');
  expect(screen.getByText('This payslip already has TDS. Edit that amount instead.')).toBeInTheDocument();
  click('Discard amount');
  expect(screen.getByRole('button', { name: 'Recalculate' })).toBeEnabled();
});

it('uses explicit manual TDS outside the calculator year and allows a reviewed name',async()=>{
  state.records=[{...draft,sourceMonth:'2027-09',adjustments:[],originalAdjustments:[]}];
  await openAmounts();
  click('Add amount');
  fireEvent.mouseDown(amounts().getByRole('combobox', { name: 'Type' }));
  expect(screen.queryByRole('option',{name:'Salary TDS'})).toBeNull();
  fireEvent.click(await screen.findByRole('option', { name: 'Manual salary TDS' }));
  expect(amounts().getByRole('textbox',{name:/Name/})).toHaveValue('TDS');
  change(/Name/, 'Verified withholding');
  change(/Amount/, '500');
  change(/Reason/, 'Year reviewed');
  click('Save amount');
  click('Recalculate');
  await waitFor(()=>expect(state.calculate.mock.calls[0][0].adjustments).toEqual([
    {name:'Verified withholding',amount:500,reason:'Year reviewed',isManualSalaryTds:true,isEarning:false},
  ]));
});

it('keeps manual tax evidence on untouched renamed lines and locks them when paid',async()=>{
 const saved=[line('tax','Verified withholding',450,false,'MANUAL_SALARY_TDS'),lines[0]];
 const drafts=correctionLineDrafts(saved);
 expect(correctionLinesPayload(drafts,saved)).toEqual({});
 drafts[1].amount+=20;
 expect(correctionLinesPayload(drafts,saved).adjustments?.[0]).toMatchObject({id:'tax',isManualSalaryTds:true});
 state.records=[{...draft,adjustments:saved,originalAdjustments:saved}];
 await openAmounts('Paid');
 expect(screen.getByRole('button',{name:'Edit Verified withholding'})).toBeDisabled();
 expect(screen.getByRole('button',{name:'Remove Verified withholding'})).toBeDisabled();
});

it('needs annual inputs again to change calculated TDS', async () => {
  await openAmounts();
  click('Edit TDS');
  expect(amounts().getByRole('textbox', { name: /Amount/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Save amount' })).toBeDisabled();
  change(/Projected annual salary/, '1675000');
  change(/Prior TDS/, '4800');
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeEnabled());
  fireEvent.click(screen.getByRole('checkbox'));
  click('Save amount');
  click('Recalculate');
  // Annual tax 124800 less 4800, across October through March.
  await waitFor(() => expect(state.calculate.mock.calls[0][0].adjustments).toContainEqual({
    id: 'tds', name: 'TDS', amount: 20000, isEarning: false, reason: 'TDS reason',
    salaryTds: { annualSalary: 1675000, priorWithholding: 4800, confirmedResidentSalaryOnly: true, ruleId: 'rule-1' },
  }));
});

it('allows only refunds and earnings on a paid payslip', async () => {
  await openAmounts('Paid');
  expect(screen.getByText(/This payslip is already paid, so differences go into a later payroll/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Edit TDS' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Remove TDS' })).toBeDisabled();
  click('Edit Damage recovery');
  expect(amounts().getByRole('textbox', { name: /Name/ })).toBeDisabled();
  change(/Amount/, '401');
  click('Save amount');
  expect(screen.getByText(/or less. Add increases to the next open payroll/)).toBeInTheDocument();
  change(/Amount/, '100');
  click('Save amount');
  click('Add amount');
  fireEvent.mouseDown(amounts().getByRole('combobox', { name: 'Type' }));
  expect(await screen.findByRole('option', { name: 'Earning' })).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'Deduction' })).not.toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'Salary TDS' })).not.toBeInTheDocument();
});

it('keeps the saved component when an earning is edited while components cannot be loaded', () => {
  const saved = [{ ...lines[0], earningComponentId: 'overtime' }];
  const drafts = correctionLineDrafts(saved);
  expect(correctionLinesPayload(drafts, saved)).toEqual({});
  expect(correctionLinesPayload([{ ...drafts[0], amount: 5 }], saved).adjustments?.[0].earningComponentId).toBe('overtime');
});

it('shows which components changed, were added or were removed', () => {
  const text = compareComponents(
    [{ name: 'Basic', amount: 9000 }, { name: 'Bonus', amount: 1000 }, { name: 'Damage', amount: 400 }],
    [{ name: 'Basic', amount: 9000 }, { name: 'Bonus', amount: 1500 }, { name: 'Exam duty', amount: 250 }]
  ).map((item) => `${item.name}: ${item.text}`);
  expect(text).toEqual(['Basic: ₹9,000', 'Bonus: ₹1,000 to ₹1,500', 'Damage: ₹400 (removed)', 'Exam duty: ₹250 (added)']);
});
