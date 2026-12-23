import { useFormik } from 'formik';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { FeeMonth } from 'src/enums/fee-collection-type';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import FeeHeadRefundTable from './FeeHeadRefundTable';
import { buildRefundInitialValues, buildFeeRefundApiPayload } from './initialValuesAndValidation';

const mocks = vi.hoisted(() => ({ eligibility: {} as any }));
vi.mock('react-redux', () => ({ useSelector: () => ({ currentYear: { id: 'year' } }) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
// Export is outside this inline data-entry workflow; keep the real table and row interactions.
vi.mock('src/components/customizabaleTable/table-export', () => ({ exportTable: vi.fn() }));
vi.mock('src/components/label', () => ({ Label: ({ children }: any) => <span>{children}</span> }));
vi.mock('src/redux/finance/RefundManagement/feeRefundManage', () => ({
  useGetRefundEligibilityQuery: () => mocks.eligibility,
}));
vi.mock('src/redux/finance/adjustments/adjustmentApi', () => ({
  useGetAdjustmentEligibilityQuery: () => mocks.eligibility,
}));

const tableTheme = createTheme(defaultSettings);

function Request({
  mode = 'refund',
  partial = false,
  lockedReceiptId,
}: {
  mode?: 'refund' | 'adjustment';
  partial?: boolean;
  lockedReceiptId?: string;
}) {
  const formik = useFormik({
    initialValues: {
      ...buildRefundInitialValues({ studentId: 'student' }),
      refundType: partial ? 'partial' : 'full',
    },
    onSubmit: () => {},
  });
  const months = formik.values.feeHeadRefunds.flatMap((head) => head.months);
  return (
    <ThemeProvider theme={tableTheme}>
      <FeeHeadRefundTable compact formik={formik} mode={mode} lockedReceiptId={lockedReceiptId} />
      <output aria-label="Selection total">
        {months.length} installments ·{' '}
        {months.reduce((sum, month) => sum + Number(month.amount), 0)}
      </output>
      <output aria-label="Request payload">
        {JSON.stringify(buildFeeRefundApiPayload(formik.values, 'year'))}
      </output>
    </ThemeProvider>
  );
}

describe('refund receipt selection', () => {
  beforeEach(() => {
    mocks.eligibility = {
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
      currentData: {
        totalPaid: 400,
        totalRefundable: 400,
        feeHeads: [
          {
            feeHeadId: 'exam',
            feeHeadName: 'Examination fee',
            months: [FeeMonth.December, FeeMonth.June].map((month, index) => ({
              month,
              year: 2026,
              dueFeeId: `due-${index}`,
              sourceAllocationId: `allocation-${index}`,
              sourceReceiptId: `receipt-${index}`,
              receiptNumber: `FIN-${index}`,
              paid: 200,
              total: 200,
              refunded: 0,
              refundable: 200,
              adjustable: 200,
            })),
          },
        ],
      },
    };
  });

  it('shows each fee head’s adjustable balance even when collapsed and unselected', () => {
    const data = mocks.eligibility.currentData;
    data.feeHeads[0].totalAdjustable = 325.75;
    data.feeHeads[0].months[0].adjustable = 125.75;
    data.feeHeads.push({
      feeHeadId: 'materials',
      feeHeadName: 'Materials',
      totalAdjustable: 60.25,
      months: [{ ...data.feeHeads[0].months[1], dueFeeId: 'materials-due', adjustable: 60.25 }],
    });
    render(<Request mode="adjustment" partial />);

    fireEvent.click(screen.getByRole('button', { name: 'Collapse Examination fee' }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Materials' }));
    const exam = screen.getByRole('button', { name: 'Expand Examination fee' });
    const materials = screen.getByRole('button', { name: 'Expand Materials' });
    expect(exam).toHaveTextContent('₹ 325.75');
    expect(exam).toHaveTextContent('2 adjustable');
    expect(materials).toHaveTextContent('₹ 60.25');
    expect(materials).toHaveTextContent('1 adjustable');
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('0 installments · 0');
  });

  it('keeps the selected balance and adjustment amount in the fee heading when it is collapsed', async () => {
    const data = mocks.eligibility.currentData;
    data.feeHeads[0].totalAdjustable = 325.75;
    data.feeHeads[0].months[0].adjustable = 125.75;
    render(<Request mode="adjustment" partial />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' }));
    const amount = await screen.findByRole('textbox', { name: 'Adjustment amount for December 2026 · FIN-0' });
    await act(async () => fireEvent.change(amount, { target: { value: '50' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Examination fee' }));
    const header = screen.getByRole('button', { name: 'Expand Examination fee' });
    expect(header).toHaveTextContent('Selected balance ₹ 125.75');
    expect(header).toHaveTextContent('Adjustment ₹ 50.00');
  });

  it('keeps an edited request on its saved receipt after clearing every selection', async () => {
    render(<Request lockedReceiptId="receipt-0" />);
    const savedReceipt = screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' });
    const otherReceipt = screen.getByRole('checkbox', { name: 'Select June 2026 · FIN-1' });
    expect(otherReceipt).toBeDisabled();
    fireEvent.click(savedReceipt);
    await waitFor(() => expect(savedReceipt).toBeChecked());
    fireEvent.click(savedReceipt);
    await waitFor(() => expect(savedReceipt).not.toBeChecked());
    expect(otherReceipt).toBeDisabled();
  });

  it('fills editable amounts across fee heads and replaces only the chosen head on a scoped apply', async () => {
    const data = mocks.eligibility.currentData;
    data.feeHeads.push({
      feeHeadId: 'materials',
      feeHeadName: 'Materials',
      months: [
        {
          ...data.feeHeads[0].months[1],
          dueFeeId: 'materials-due',
          sourceAllocationId: 'materials-payment',
        },
      ],
    });
    render(<Request partial />);

    fireEvent.change(screen.getByLabelText('Total refund amount across fee heads'), {
      target: { value: '300.01' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Distribute across fee heads' }));
    });
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('3 installments · 300.01');
    const header = screen.getByRole('button', { name: 'Collapse Examination fee' });
    expect(header).toHaveTextContent('Selected: 2');
    expect(header).toHaveTextContent('Max refundable: ₹ 400.00');
    expect(header).toHaveTextContent('Refund amount: ₹ 200.00');

    fireEvent.change(screen.getByLabelText('Total refund amount for Examination fee'), {
      target: { value: '150.50' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Distribute total for Examination fee' }));
    });
    fireEvent.click(header);
    const collapsedHeader = screen.getByRole('button', { name: 'Expand Examination fee' });
    expect(collapsedHeader).toHaveTextContent('Refund amount: ₹ 150.50');
    fireEvent.click(collapsedHeader);
    const payload = JSON.parse(screen.getByLabelText('Request payload').textContent!);
    expect(payload.originalReceiptId).toBe('receipt-0');
    expect(payload.lines).toHaveLength(3);
    expect(payload.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceAllocationId: 'allocation-0', amount: 75.25 }),
        expect.objectContaining({ sourceAllocationId: 'allocation-1', amount: 75.25 }),
        expect.objectContaining({ sourceAllocationId: 'materials-payment', amount: 100.01 }),
      ])
    );
    expect(
      screen.getByRole('textbox', { name: 'Refund amount for December 2026 · FIN-0' })
    ).toBeEnabled();
  });

  it('locks other payment accounts across rows and groups until selected installments are cleared', async () => {
    const data = mocks.eligibility.currentData;
    data.receipts = [
      { receiptId: 'receipt-0', financeFeeAccountId: null },
      { receiptId: 'receipt-1', financeFeeAccountId: 'account' },
    ];
    data.feeHeads.push({
      feeHeadId: 'materials',
      feeHeadName: 'Materials',
      months: [{ ...data.feeHeads[0].months[1], sourceAllocationId: 'materials-payment' }],
    });
    render(<Request />);
    const legacy = screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' });
    const accountGroup = screen.getByRole('checkbox', {
      name: 'Select refundable installments for Materials',
    });
    await act(async () => {
      fireEvent.click(legacy);
    });
    expect(accountGroup).toBeDisabled();
    screen.getAllByRole('checkbox', { name: 'Select June 2026 · FIN-1' }).forEach((checkbox) => {
      expect(checkbox).toBeDisabled();
    });
    await act(async () => {
      fireEvent.click(legacy);
    });
    expect(accountGroup).toBeEnabled();
    await act(async () => {
      fireEvent.click(accountGroup);
    });
    expect(legacy).toBeDisabled();
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('1 installments · 200');
    await act(async () => {
      fireEvent.click(accountGroup);
    });
    expect(legacy).toBeEnabled();
  });

  it('bulk selects multiple receipts from one account without mixing a legacy payment in the same head', async () => {
    const data = mocks.eligibility.currentData;
    data.receipts = [
      { receiptId: 'receipt-0', financeFeeAccountId: 'account' },
      { receiptId: 'receipt-1', financeFeeAccountId: 'account' },
      { receiptId: 'legacy', financeFeeAccountId: null },
    ];
    data.feeHeads[0].months.push({
      ...data.feeHeads[0].months[0],
      sourceReceiptId: 'legacy',
      receiptNumber: 'FIN-LEGACY',
      sourceAllocationId: 'legacy-allocation',
    });
    render(<Request />);
    const group = screen.getByRole('checkbox', {
      name: 'Select refundable installments for Examination fee',
    });
    const legacy = screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-LEGACY' });
    await act(async () => {
      fireEvent.click(group);
    });
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 400');
    expect(group).toBeChecked();
    expect(legacy).toBeDisabled();
    const payload = JSON.parse(screen.getByLabelText('Request payload').textContent!);
    expect(payload.lines.map((line: { sourceReceiptId: string }) => line.sourceReceiptId)).toEqual([
      'receipt-0',
      'receipt-1',
    ]);
    await act(async () => {
      fireEvent.click(group);
    });
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('0 installments · 0');
    expect(legacy).toBeEnabled();
  });

  it('collapses a fee head independently of its selection and preserves entered amounts', async () => {
    render(<Request partial />);
    const table = screen.getByRole('table', { name: 'Examination fee table' });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' }));
    const collapse = screen.getByRole('button', { name: 'Collapse Examination fee' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    expect(collapse).toHaveStyle({ minHeight: '40px' });
    expect(collapse).toHaveAccessibleDescription(
      'Selected: 1 of 2 refundable Max refundable: ₹ 200.00 Refund amount: ₹ 0.00'
    );
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Refund amount for December 2026 · FIN-0' }),
      {
        target: { value: '100.25' },
      }
    );
    fireEvent.click(collapse);
    await waitFor(() => expect(table).not.toBeVisible());
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('1 installments · 100.25');
    fireEvent.click(screen.getByRole('button', { name: 'Expand Examination fee' }));
    await waitFor(() => expect(table).toBeVisible());
    expect(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' })).toBeChecked();
    expect(
      screen.getByRole('textbox', { name: 'Refund amount for December 2026 · FIN-0' })
    ).toHaveValue('₹ 100.25');
  });

  it('keeps every installment visible in the embedded table, including beyond ten rows', async () => {
    const head = mocks.eligibility.currentData.feeHeads[0];
    head.months = Array.from({ length: 12 }, (_, index) => ({
      ...head.months[0],
      month: index,
      dueFeeId: `due-${index}`,
      sourceAllocationId: `allocation-${index}`,
    }));
    mocks.eligibility.currentData.totalRefundable = 2400;
    render(<Request />);
    expect(screen.getByRole('table', { name: 'Examination fee table' })).toBeVisible();
    expect(screen.getAllByLabelText(/^Select .*2026/, { selector: 'input' })).toHaveLength(12);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('1 installments · 200')
    );
  });

  it('selects eligible installments from multiple receipts with the group checkbox', async () => {
    render(<Request />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select refundable installments for Examination fee' })
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 400')
    );
    expect(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Select June 2026 · FIN-1' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Collapse Examination fee' })).toHaveTextContent(
      'Selected: 2'
    );
    const payload = JSON.parse(screen.getByLabelText('Request payload').textContent!);
    expect(payload.originalReceiptId).toBe('receipt-0');
    expect(payload.lines).toEqual([
      {
        dueFeeId: 'due-0',
        sourceAllocationId: 'allocation-0',
        sourceReceiptId: 'receipt-0',
        amount: 200,
      },
      {
        dueFeeId: 'due-1',
        sourceAllocationId: 'allocation-1',
        sourceReceiptId: 'receipt-1',
        amount: 200,
      },
    ]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/This request is locked/)).not.toBeInTheDocument();
  });

  it('keeps other eligible receipts selectable and excludes exhausted sources', async () => {
    const head = mocks.eligibility.currentData.feeHeads[0];
    head.months.push({
      ...head.months[0],
      sourceAllocationId: 'exhausted',
      receiptNumber: 'FIN-USED',
      refundable: 0,
    });
    render(<Request />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' }));
    const other = screen.getByRole('checkbox', { name: 'Select June 2026 · FIN-1' });
    expect(other).toBeEnabled();
    expect(
      screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-USED' })
    ).toBeDisabled();
    fireEvent.click(other);
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 400')
    );
  });

  it('preserves separate receipt allocations paying the same installment', async () => {
    const { months } = mocks.eligibility.currentData.feeHeads[0];
    months[1].dueFeeId = months[0].dueFeeId;
    months[1].month = months[0].month;
    render(<Request />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-1' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 400')
    );
    const payload = JSON.parse(screen.getByLabelText('Request payload').textContent!);
    expect(payload.lines).toEqual([
      {
        dueFeeId: 'due-0',
        sourceAllocationId: 'allocation-0',
        sourceReceiptId: 'receipt-0',
        amount: 200,
      },
      {
        dueFeeId: 'due-0',
        sourceAllocationId: 'allocation-1',
        sourceReceiptId: 'receipt-1',
        amount: 200,
      },
    ]);
  });

  it('selects paid charges with fees and submits their charge payment reference', async () => {
    const data = mocks.eligibility.currentData;
    data.totalPaid = 650;
    data.totalRefundable = 650;
    data.feeHeads.push({
      feeHeadId: null,
      feeHeadName: 'Paid charges',
      months: [
        {
          chargeId: 'charge-1',
          chargeName: 'Exam materials',
          dueFeeId: null,
          sourceAllocationId: 'charge-payment-1',
          sourceReceiptId: 'receipt-0',
          receiptNumber: 'FIN-0',
          month: FeeMonth.December,
          year: 2026,
          total: 250,
          paid: 250,
          refunded: 0,
          refundable: 250,
        },
      ],
    });
    render(<Request />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Exam materials · FIN-0' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 450')
    );
    const payload = JSON.parse(screen.getByLabelText('Request payload').textContent!);
    expect(payload.originalReceiptId).toBe('receipt-0');
    expect(payload.lines).toEqual([
      {
        dueFeeId: 'due-0',
        sourceAllocationId: 'allocation-0',
        sourceReceiptId: 'receipt-0',
        amount: 200,
      },
      {
        chargeId: 'charge-1',
        sourceAllocationId: 'charge-payment-1',
        sourceReceiptId: 'receipt-0',
        amount: 250,
      },
    ]);
    expect(screen.getByRole('checkbox', { name: 'Select June 2026 · FIN-1' })).toBeEnabled();
  });

  it('bulk selects eligible charge payments across receipts', async () => {
    mocks.eligibility.currentData.feeHeads = [
      {
        feeHeadId: null,
        feeHeadName: 'Paid charges',
        months: [0, 1].map((index) => ({
          chargeId: `charge-${index}`,
          chargeName: `Materials ${index}`,
          dueFeeId: null,
          sourceAllocationId: `charge-payment-${index}`,
          sourceReceiptId: `receipt-${index}`,
          receiptNumber: `FIN-${index}`,
          month: FeeMonth.December,
          year: 2026,
          total: 200,
          paid: 200,
          refunded: 0,
          refundable: 200,
        })),
      },
    ];
    render(<Request />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select refundable installments for Paid charges' })
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 400')
    );
    const payload = JSON.parse(screen.getByLabelText('Request payload').textContent!);
    expect(payload.lines).toEqual([
      {
        chargeId: 'charge-0',
        sourceAllocationId: 'charge-payment-0',
        sourceReceiptId: 'receipt-0',
        amount: 200,
      },
      {
        chargeId: 'charge-1',
        sourceAllocationId: 'charge-payment-1',
        sourceReceiptId: 'receipt-1',
        amount: 200,
      },
    ]);
    expect(screen.getByRole('checkbox', { name: 'Select Materials 1 · FIN-1' })).toBeChecked();
  });

  it('keeps paid charges and paid late fees separate and submits the late fee source', async () => {
    mocks.eligibility.currentData.feeHeads = [
      {
        feeHeadId: null,
        feeHeadName: 'Paid charges',
        months: [
          {
            month: 6,
            year: 2026,
            chargeId: 'charge',
            chargeName: 'Materials',
            sourceAllocationId: 'charge-payment',
            sourceReceiptId: 'receipt',
            receiptNumber: 'FIN-1',
            total: 100,
            paid: 100,
            refunded: 0,
            refundable: 100,
          },
        ],
      },
      {
        feeHeadId: null,
        feeHeadName: 'Paid late fees',
        months: [
          {
            month: 6,
            year: 2026,
            lateFeeDueFeeId: 'late-due',
            chargeName: 'Late Fee - Tuition',
            sourceAllocationId: 'late-payment',
            sourceReceiptId: 'receipt',
            receiptNumber: 'FIN-1',
            total: 250,
            paid: 250,
            refunded: 0,
            refundable: 250,
          },
        ],
      },
    ];
    render(<Request />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select refundable installments for Paid late fees' })
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('1 installments · 250')
    );
    expect(screen.getByRole('checkbox', { name: 'Select Materials · FIN-1' })).not.toBeChecked();
    expect(JSON.parse(screen.getByLabelText('Request payload').textContent!).lines).toEqual([
      {
        lateFeeDueFeeId: 'late-due',
        sourceAllocationId: 'late-payment',
        sourceReceiptId: 'receipt',
        amount: 250,
      },
    ]);
  });

  it.each([
    { choice: 'full', partial: false },
    { choice: 'partial', partial: true },
  ])('limits a $choice late-fee refund to the collected portion after a waiver', async ({ partial }) => {
    // Of an assessed 11,000, 9,500 was waived and only 1,500 was collected.
    // Eligibility carries the immutable payment source, not the waived assessment.
    mocks.eligibility.currentData = {
      totalPaid: 1500,
      totalRefundable: 1500,
      receipts: [{ receiptId: 'late-receipt', financeFeeAccountId: 'account' }],
      feeHeads: [
        {
          feeHeadId: null,
          feeHeadName: 'Paid late fees',
          months: [
            {
              month: FeeMonth.August,
              year: 2026,
              lateFeeDueFeeId: 'late-due',
              chargeName: 'Late Fee - Tuition',
              sourceAllocationId: 'late-payment',
              sourceReceiptId: 'late-receipt',
              receiptNumber: 'FIN-2026-000089',
              total: 1500,
              paid: 1500,
              refunded: 0,
              refundable: 1500,
            },
          ],
        },
      ],
    };
    render(<Request partial={partial} />);
    expect(screen.getByRole('table', { name: 'Paid late fees table' })).toBeVisible();
    const payment = screen.getByRole('checkbox', {
      name: 'Select Late Fee - Tuition · FIN-2026-000089',
    });
    fireEvent.click(payment);
    await waitFor(() => expect(payment).toBeChecked());
    const amount = screen.getByRole('textbox', {
      name: 'Refund amount for Late Fee - Tuition · FIN-2026-000089',
    });
    if (partial) {
      fireEvent.change(amount, { target: { value: '1500' } });
      await waitFor(() => expect(amount).toHaveValue('₹ 1,500'));
      fireEvent.change(amount, { target: { value: '11000' } });
      expect(amount).toHaveValue('₹ 1,500');
    } else {
      expect(amount).toBeDisabled();
    }
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('1 installments · 1500')
    );
    const payload = JSON.parse(screen.getByLabelText('Request payload').textContent!);
    expect(payload.originalReceiptId).toBe('late-receipt');
    expect(payload.lines).toEqual([
      {
        lateFeeDueFeeId: 'late-due',
        sourceAllocationId: 'late-payment',
        sourceReceiptId: 'late-receipt',
        amount: 1500,
      },
    ]);
  });

  it('preserves every source for a capped whole-receipt refund so the server can allocate the cap', async () => {
    mocks.eligibility.currentData.allowPartialRefund = false;
    mocks.eligibility.currentData.totalRefundable = 1000;
    mocks.eligibility.currentData.feeHeads = [
      {
        feeHeadId: 'tuition',
        feeHeadName: 'Tuition',
        months: [
          {
            month: 6,
            year: 2026,
            dueFeeId: 'principal',
            sourceAllocationId: 'principal-payment',
            sourceReceiptId: 'receipt',
            receiptNumber: 'FIN-1',
            total: 1000,
            paid: 1000,
            refunded: 0,
            refundable: 1000,
          },
        ],
      },
      {
        feeHeadId: null,
        feeHeadName: 'Paid late fees',
        months: [
          {
            month: 6,
            year: 2026,
            lateFeeDueFeeId: 'principal',
            chargeName: 'Late Fee - Tuition',
            sourceAllocationId: 'late-payment',
            sourceReceiptId: 'receipt',
            receiptNumber: 'FIN-1',
            total: 250,
            paid: 250,
            refunded: 0,
            refundable: 250,
          },
        ],
      },
    ];
    render(<Request />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select refundable installments for Tuition' })
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select refundable installments for Paid late fees' })
    );
    await waitFor(() =>
      expect(JSON.parse(screen.getByLabelText('Request payload').textContent!).lines).toEqual([
        {
          dueFeeId: 'principal',
          sourceAllocationId: 'principal-payment',
          sourceReceiptId: 'receipt',
          amount: 1000,
        },
        {
          lateFeeDueFeeId: 'principal',
          sourceAllocationId: 'late-payment',
          sourceReceiptId: 'receipt',
          amount: 250,
        },
      ])
    );
  });

  it('keeps other receipts available while selection changes', async () => {
    render(<Request />);
    const first = screen.getByRole('checkbox', { name: 'Select December 2026 · FIN-0' });
    const second = screen.getByRole('checkbox', { name: 'Select June 2026 · FIN-1' });
    fireEvent.click(first);
    expect(second).toBeEnabled();
    fireEvent.click(first);
    expect(second).toBeEnabled();
    fireEvent.click(second);
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('1 installments · 200')
    );
    expect(first).toBeEnabled();
    expect(second).toBeChecked();
  });

  it('allows all installments from the same receipt and clears them together', async () => {
    const { months } = mocks.eligibility.currentData.feeHeads[0];
    months[1].sourceReceiptId = 'receipt-0';
    render(<Request />);
    const group = screen.getByRole('checkbox', {
      name: 'Select refundable installments for Examination fee',
    });
    fireEvent.click(group);
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 400')
    );
    expect(group).toBeChecked();
    fireEvent.click(group);
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('0 installments · 0');
  });

  it('keeps bulk adjustment selection available across receipts', async () => {
    render(<Request mode="adjustment" />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select adjustable installments for Examination fee' })
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 400')
    );
  });

  it('applies repeatedly without clearing and uses the latest bulk amount with each line cap', async () => {
    const { months } = mocks.eligibility.currentData.feeHeads[0];
    months[1].sourceReceiptId = 'receipt-0';
    months[1].refundable = 75;
    render(<Request partial />);
    const amount = screen.getByRole('textbox', {
      name: 'Amount for selected installments in Examination fee',
    });
    const apply = screen.getByRole('button', { name: 'Apply' });
    expect(amount).toBeVisible();
    expect(amount).toBeDisabled();
    expect(apply).toBeDisabled();

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Select refundable installments for Examination fee',
      })
    );
    expect(amount).toBeEnabled();
    expect(apply).toBeDisabled();
    fireEvent.change(amount, { target: { value: '100.25' } });
    fireEvent.click(apply);
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 175.25')
    );
    fireEvent.click(apply);
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 175.25')
    );
    expect(screen.queryByText('Required')).not.toBeInTheDocument();
    fireEvent.change(amount, { target: { value: '25.50' } });
    fireEvent.click(apply);
    await waitFor(() =>
      expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 51')
    );
    fireEvent.click(apply);
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 51');
    fireEvent.change(amount, { target: { value: '0' } });
    expect(apply).toBeDisabled();
    expect(screen.getByLabelText('Selection total')).toHaveTextContent('2 installments · 51');
  });
});
