import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { formatNumber } from 'src/utils/formate_number';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { FeeMonth, FeeCollectionStatusType } from 'src/enums/fee-collection-type';

import CollectionLedgerTable from './CollectionLedgerTable';
import { FeeCollectionWaiverContext } from './feeCollectionContext';
import AllocationPreviewTable from './preview/AllocationPreviewTable';

import type { FeeLedgerListProps } from './FeeLedgerList';
import type { AllocatedFeeRow } from './preview/paymentAllocationUtils';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('@mui/icons-material', () => {
  const Icon = () => null;
  return {
    ArrowDownward: Icon,
    ArrowUpward: Icon,
    Clear: Icon,
    Close: Icon,
    ExpandLess: Icon,
    ExpandMore: Icon,
    RemoveRedEye: Icon,
    Search: Icon,
  };
});
// Keep real table rows and row actions; only layout measurement is outside this regression.
vi.mock('src/components/customizabaleTable/hooks/useStickyColumns', () => ({
  useStickyColumns: () => ({ getStickyStyle: () => ({}) }),
}));
// Never execute a financial write from these presentation capability tests.
vi.mock('./FeeWaiverToggle', () => ({
  default: ({
    sourceType,
    sourceId,
    sourceName,
    onApplied,
  }: {
    sourceType: string;
    sourceId: string;
    sourceName?: string;
    onApplied?: () => void;
  }) => (
    <button
      type="button"
      data-source-id={sourceId}
      data-source-name={sourceName}
      onClick={(event) => {
        event.stopPropagation();
        onApplied?.();
      }}
    >
      Waive {sourceType}
    </button>
  ),
}));

const theme = createTheme(defaultSettings);
const store = configureStore({ reducer: { confirmPopup } });
const LedgerTestProviders = ({ children }: { children: React.ReactNode }) => (
  <Provider store={store}>
    <ThemeProvider theme={theme}>{children}</ThemeProvider>
  </Provider>
);
const ledgerProps = (): FeeLedgerListProps => ({
  data: {
    monthWise: [
      {
        month: FeeMonth.June,
        year: 2026,
        totalDue: 500,
        items: [
          {
            dueFeeId: 'due-one',
            feeHeadId: 'tuition',
            feeHeadName: 'Tuition',
            total: 500,
            paid: 0,
            due: 500,
            lateFeeAmount: 50,
            status: FeeCollectionStatusType.Pending,
          },
        ],
      },
    ],
    feeHeadWise: [],
  },
  activeTab: 'by-month',
  selectedItems: [],
  charges: [],
  chargesData: [
    {
      chargeId: 'charge-one',
      sourceId: 'charge-one',
      sourceType: 'Charge',
      chargeName: 'Lab charge',
      amount: 100,
      dueDate: '2026-06-01',
      status: FeeCollectionStatusType.Pending,
    },
  ],
  onSelectionChange: vi.fn(),
  onChargesChange: vi.fn(),
});

describe('collection ledger schedule display', () => {
  it.each(['by-month', 'by-fee-head'] as const)(
    'replaces the pending header amount with the allocated amount and selected count in %s',
    (activeTab) => {
      const props = ledgerProps();
      const month = props.data.monthWise[0];
      const [first] = month.items;
      month.items.push({ ...first, dueFeeId: 'due-two', lateFeeAmount: 0 });
      const view = (selected: boolean) => (
        <CollectionLedgerTable
          {...props}
          layout="ledger"
          activeTab={activeTab}
          selectedItems={selected ? [{ ...first, period: '2026-06', dueAmount: 500 }] : []}
          getAllocatedAmount={() => 200}
        />
      );
      const { rerender } = render(view(false), { wrapper: LedgerTestProviders });
      expect(screen.getByRole('button', { name: /₹ 1,050/ })).not.toHaveTextContent('2 fees');
      rerender(view(true));
      expect(screen.getByRole('button', { name: /₹ 200 \(1\/2 selected\)/ })).toBeVisible();
    }
  );

  it('shows a cancelled installment as unselected history', () => {
    const props = ledgerProps();
    props.chargesData = [];
    const [installment] = props.data.monthWise[0].items;
    props.data.monthWise[0].items = [
      {
        ...installment,
        total: 0,
        paid: 0,
        due: 0,
        lateFeeAmount: 0,
        status: FeeCollectionStatusType.Cancelled,
      },
    ];
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" activeTab="by-fee-head" />
      </LedgerTestProviders>
    );
    const badge = screen
      .getAllByText('Cancelled', { exact: true })
      .find((element) => element.closest('tbody'))!;
    const selection = within(badge.closest('tr')!).getByRole('checkbox');
    expect(selection).toBeDisabled();
    expect(selection).not.toBeChecked();
  });

  it.each(['by-fee-head', 'by-month'] as const)(
    'strikes through all paid fee text when grouped %s',
    (activeTab) => {
      const props = ledgerProps();
      props.chargesData = [];
      const [{ items }] = props.data.monthWise;
      items.push(
        {
          ...items[0],
          dueFeeId: 'paid-due',
          paid: 500,
          due: 0,
          lateFeeAmount: 0,
          status: FeeCollectionStatusType.Paid,
        },
        {
          ...items[0],
          dueFeeId: 'partial-due',
          paid: 200,
          due: 300,
          status: FeeCollectionStatusType.Partial,
        }
      );
      render(
        <LedgerTestProviders>
          <CollectionLedgerTable {...props} layout="ledger" activeTab={activeTab} />
        </LedgerTestProviders>
      );

      const paid = screen
        .getAllByText('Paid', { exact: true })
        .find((element) => element.closest('tbody'))!;
      const [selectionCell, ...paidCells] = within(paid.closest('tr')!).getAllByRole('cell');
      expect(selectionCell).not.toHaveStyle({ textDecoration: 'line-through' });
      paidCells.forEach((cell) => expect(cell).toHaveStyle({ textDecoration: 'line-through' }));
      expect(paid).toHaveStyle({ textDecoration: 'line-through' });

      ['Pending', 'Partial Pending'].forEach((status) => {
        const row = screen
          .getAllByText(status, { exact: true })
          .find((element) => element.closest('tbody'))!
          .closest('tr')!;
        within(row)
          .getAllByRole('cell')
          .forEach((cell) => {
            expect(cell).not.toHaveStyle({ textDecoration: 'line-through' });
          });
      });
    }
  );

  it('shows a one-time head before recurring heads without tagging filtered recurring rows', () => {
    const props = ledgerProps();
    props.chargesData = [];
    const tuition = props.data.monthWise[0].items[0];
    props.data.monthWise[0].items.push({
      ...tuition,
      dueFeeId: 'school-due',
      feeHeadId: 'school',
      feeHeadName: 'Yearly School Fees',
      paymentTermName: 'Yearly',
    });
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable
          {...props}
          activeTab="by-fee-head"
          layout="ledger"
          oneTimeFeeHeadIds={new Set(['school'])}
        />
      </LedgerTestProviders>
    );

    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Yearly School Fees',
      'Tuition',
    ]);
    expect(screen.getAllByText('One time', { exact: true })).toHaveLength(1);
  });

  it.each(['by-fee-head', 'by-month'] as const)(
    'shows the payment term outside its own column and the recorded due date when grouped %s',
    (activeTab) => {
      const props = ledgerProps();
      props.chargesData = [];
      Object.assign(props.data.monthWise[0].items[0], {
        paymentTermName: 'Yearly',
        installmentLabel: 'First installment',
        coverageStartDate: '2026-06-01',
        coverageEndDate: '2027-05-31',
        dueDate: '2026-07-05T00:00:00+05:30',
      });

      render(
        <LedgerTestProviders>
          <CollectionLedgerTable {...props} layout="ledger" activeTab={activeTab} />
        </LedgerTestProviders>
      );

      expect(screen.getByText('Yearly')).toBeVisible();
      expect(screen.getByRole('columnheader', { name: /Fee Period/ })).toBeVisible();
      expect(screen.getByRole('columnheader', { name: 'Due Date' })).toBeVisible();
      expect(screen.queryByRole('columnheader', { name: 'Installment' })).not.toBeInTheDocument();
      const row = within(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
      expect(row.getByText('Jun 2026 – May 2027')).toBeVisible();
      expect(row.getByText('5 Jul 2026')).toBeVisible();
    }
  );
});

describe('collection ledger checkbox state', () => {
  it.each(['ledger', 'period', 'wide'] as const)(
    'checks both parent controls when every fee is paid in the %s layout',
    (layout) => {
      const props = ledgerProps();
      props.chargesData = [];
      Object.assign(props.data.monthWise[0].items[0], {
        paid: 500,
        due: 0,
        lateFeeAmount: 0,
        status: FeeCollectionStatusType.Paid,
      });
      props.data.monthWise[0].items.push({
        ...props.data.monthWise[0].items[0],
        dueFeeId: 'due-two',
      });
      render(
        <LedgerTestProviders>
          <CollectionLedgerTable {...props} layout={layout} />
        </LedgerTestProviders>
      );

      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes).toHaveLength(4);
      checkboxes.forEach((checkbox) => {
        expect(checkbox).toBeChecked();
        expect(checkbox).toBeDisabled();
      });
      expect(props.onSelectionChange).not.toHaveBeenCalled();
      expect(props.onChargesChange).not.toHaveBeenCalled();
    }
  );

  it('checks both parent controls when all additional charges are paid', () => {
    const props = ledgerProps();
    props.data.monthWise = [];
    props.chargesData = [
      {
        ...props.chargesData![0],
        amount: 0,
        paid: 100,
        status: FeeCollectionStatusType.Paid,
      },
    ];
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    screen.getAllByRole('checkbox').forEach((checkbox) => {
      expect(checkbox).toBeChecked();
      expect(checkbox).toBeDisabled();
    });
  });

  it('keeps unpaid fee selection and partial parent states independent of paid rows', () => {
    const props = ledgerProps();
    props.activeTab = 'by-fee-head';
    props.chargesData = [];
    const unpaid = props.data.monthWise[0].items[0];
    props.data.monthWise[0].items.push(
      { ...unpaid, dueFeeId: 'due-two' },
      {
        ...unpaid,
        dueFeeId: 'paid-due',
        paid: 500,
        due: 0,
        lateFeeAmount: 0,
        status: FeeCollectionStatusType.Paid,
      }
    );
    const view = () => (
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    const { rerender } = render(view());
    const group = () => screen.getByRole('checkbox', { name: 'Select Tuition' });
    const header = () => screen.getByRole('checkbox', { name: 'Select all Tuition' });
    expect(group()).not.toBeChecked();
    expect(group()).toBeEnabled();
    fireEvent.click(group());
    expect(props.onSelectionChange).toHaveBeenLastCalledWith([
      expect.objectContaining({ dueFeeId: 'due-one' }),
      expect.objectContaining({ dueFeeId: 'due-two' }),
    ]);

    props.selectedItems = [
      { dueFeeId: 'due-one', feeHeadId: 'tuition', period: '2026-06', dueAmount: 500 },
    ];
    rerender(view());
    expect(group()).toHaveAttribute('data-indeterminate', 'true');
    expect(header()).toHaveAttribute('data-indeterminate', 'true');
    props.selectedItems.push({ ...props.selectedItems[0], dueFeeId: 'due-two' });
    rerender(view());
    expect(group()).toBeChecked();
    expect(header()).toBeChecked();
    expect(group()).toHaveAttribute('data-indeterminate', 'false');
    fireEvent.click(header());
    expect(props.onSelectionChange).toHaveBeenLastCalledWith([]);
    expect(props.onChargesChange).not.toHaveBeenCalled();
  });
});

describe('collection ledger waiver capabilities', () => {
  it.each(['ledger', 'period', 'wide'] as const)(
    'separates refunded-to-date and awaiting-payout amounts in %s details',
    (layout) => {
      const props = ledgerProps();
      Object.assign(props.data.monthWise[0].items[0], {
        total: 15000,
        paid: 3750,
        due: 0,
        lateFeeAmount: 0,
        concessionAmount: 11250,
        refundAmount: 15000,
        refundDescription: 'Earlier completed refund',
        pendingRefundAmount: 3750,
        pendingRefundDescription: 'RF-002 · School transfer',
      });
      render(
        <LedgerTestProviders>
          <CollectionLedgerTable {...props} layout={layout} />
        </LedgerTestProviders>
      );
      fireEvent.click(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
      const details = within(screen.getByRole('dialog', { name: 'Tuition' }));
      const field = (label: string) => within(details.getByText(label).parentElement!);
      expect(field('Refunded to date').getByText(formatNumber(15000, 'INR'))).toBeVisible();
      expect(
        field('Refunded to date').getByText(
          /Completed payouts for this installment across all refund requests/
        )
      ).toBeVisible();
      expect(field('Refund awaiting payout').getByText(formatNumber(3750, 'INR'))).toBeVisible();
      expect(field('Refund awaiting payout').getByText(/RF-002 · School transfer/)).toBeVisible();
      expect(field('Paid').getByText(formatNumber(3750, 'INR'))).toBeVisible();
      expect(field('Concession').getByText(formatNumber(11250, 'INR'))).toBeVisible();
    }
  );

  it.each([0, undefined])(
    'omits awaiting-payout details when the amount is %s',
    (pendingRefundAmount) => {
      const props = ledgerProps();
      Object.assign(props.data.monthWise[0].items[0], {
        refundAmount: 15000,
        pendingRefundAmount,
        pendingRefundDescription: 'Do not display a stale reason',
      });
      render(
        <LedgerTestProviders>
          <CollectionLedgerTable {...props} layout="ledger" />
        </LedgerTestProviders>
      );
      fireEvent.click(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
      expect(screen.getByText('Refunded to date')).toBeVisible();
      expect(screen.queryByText('Refund awaiting payout')).not.toBeInTheDocument();
      expect(screen.queryByText('Do not display a stale reason')).not.toBeInTheDocument();
    }
  );

  it('shows a positive awaiting-payout amount without a description', () => {
    const props = ledgerProps();
    Object.assign(props.data.monthWise[0].items[0], { pendingRefundAmount: 3750 });
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    fireEvent.click(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
    expect(
      within(screen.getByText('Refund awaiting payout').parentElement!).getByText(
        formatNumber(3750, 'INR')
      )
    ).toBeVisible();
    expect(screen.getByText(/Payout has not been completed/)).toBeVisible();
  });
  it('launches waiver from charge rows and removes only the waived charge from collection', () => {
    const props = ledgerProps();
    props.charges = ['charge-one', 'another-charge'];
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    fireEvent.click(screen.getByRole('button', { name: /^Additional Charges/ }));
    const row = screen.getByRole('row', { name: 'Open Lab charge, 2026-06-01' });
    const waiver = within(row).getByRole('button', { name: 'Waive Charge' });
    expect(waiver).toHaveAttribute('data-source-name', 'Lab charge');
    fireEvent.click(waiver);
    expect(props.onChargesChange).toHaveBeenCalledWith(['another-charge']);
    expect(props.onSelectionChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('preserves selected principal when waiving only the installment late fee', () => {
    const props = ledgerProps();
    props.selectedItems = [
      {
        dueFeeId: 'due-one',
        feeHeadId: 'tuition',
        period: '2026-06',
        dueAmount: 500,
        lateFeeAmount: 50,
      },
    ];
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    fireEvent.click(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
    fireEvent.click(screen.getByRole('button', { name: 'Waive LateFee' }));
    expect(props.onSelectionChange).toHaveBeenCalledWith([
      expect.objectContaining({ dueFeeId: 'due-one', dueAmount: 500, lateFeeAmount: 0 }),
    ]);
    expect(props.onChargesChange).not.toHaveBeenCalled();
  });

  it('does not expose row waivers for explicitly ineligible charges', () => {
    const props = ledgerProps();
    props.chargesData![0].canWaive = false;
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    fireEvent.click(screen.getByRole('button', { name: /^Additional Charges/ }));
    expect(screen.queryByRole('button', { name: 'Waive Charge' })).not.toBeInTheDocument();
  });

  it('keeps the review in collection order across different installment months', () => {
    const makeRow = (key: string, name: string, period: string): AllocatedFeeRow => ({
      type: 'fee',
      key,
      dueFeeId: key,
      feeHeadId: name,
      feeHeadName: name,
      period,
      originalAmount: 100,
      paidAmount: 50,
      adjustmentCreditAmount: 0,
      principalPaidAmount: 50,
      lateFeePaidAmount: 0,
      remainingAmount: 50,
      status: FeeCollectionStatusType.Partial,
    });
    render(
      <LedgerTestProviders>
        <AllocationPreviewTable
          preserveOrder
          allocatedRows={[
            makeRow('transport-first', 'Transport first', 'Aug 2026'),
            makeRow('transport-second', 'Transport second', 'Nov 2026'),
            makeRow('tuition-first', 'Tuition first', 'Aug 2026'),
          ]}
        />
      </LedgerTestProviders>
    );
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Transport first');
    expect(rows[2]).toHaveTextContent('Transport second');
    expect(rows[3]).toHaveTextContent('Tuition first');
  });
  it('keeps two custom installments in one month separate in the installment view', () => {
    const props = ledgerProps();
    const first = props.data.monthWise[0].items[0];
    props.data.monthWise[0].items = [
      {
        ...first,
        installmentId: 'schedule-first',
        installmentLabel: 'First installment',
        dueDate: '2026-06-05',
      },
      {
        ...first,
        dueFeeId: 'due-two',
        installmentId: 'schedule-second',
        installmentLabel: 'Second installment',
        dueDate: '2026-06-20',
      },
    ];
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" activeTab="by-month" groupByInstallment />
      </LedgerTestProviders>
    );
    const titles = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(titles.indexOf('First installment')).toBeLessThan(titles.indexOf('Second installment'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Second installment' }));
    expect(props.onSelectionChange).toHaveBeenCalledWith([
      expect.objectContaining({ dueFeeId: 'due-two' }),
    ]);
  });

  it('uses selector-safe identifiers for legacy installment labels containing spaces and punctuation', () => {
    const props = ledgerProps();
    Object.assign(props.data.monthWise[0].items[0], {
      installmentLabel: 'Quarter 1 — Jun to Aug',
      dueDate: '2026-06-05',
    });
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" activeTab="by-month" groupByInstallment />
      </LedgerTestProviders>
    );
    const group = screen.getByRole('button', { name: /^Quarter 1 — Jun to Aug/ });
    expect(group.id).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(document.querySelector(`#${group.id}`)).toBe(group);
  });
  it('provides keyboard access to fee details help, section toggles, and Close', async () => {
    const user = userEvent.setup();
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...ledgerProps()} layout="ledger" />
      </LedgerTestProviders>
    );
    const view = screen.getByRole('row', { name: 'Open Tuition, June 2026' });
    await user.click(view);
    expect(screen.getByRole('dialog', { name: 'Tuition' })).toBeVisible();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Tuition information' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Review the selected fee or charge'
    );
    await user.tab(); // Header close action.
    await user.tab(); // Scrollable dialog body.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Fee Details information' })).toHaveFocus();
    expect(
      await screen.findByText(
        'The due period, installment, and current payment status of this entry.'
      )
    ).toBeVisible();
    await user.tab();
    const feeToggle = screen.getByRole('button', { name: 'Collapse Fee Details' });
    expect(feeToggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(feeToggle).toHaveAccessibleName('Expand Fee Details');
    expect(feeToggle).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{Enter}');
    expect(feeToggle).toHaveAttribute('aria-expanded', 'true');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Amount Breakdown information' })).toHaveFocus();
    expect(await screen.findByText(/All amounts are in INR\./)).toBeVisible();
    await user.tab();
    const amountToggle = screen.getByRole('button', { name: 'Collapse Amount Breakdown' });
    expect(amountToggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(amountToggle).toHaveAccessibleName('Expand Amount Breakdown');
    expect(amountToggle).toHaveAttribute('aria-expanded', 'false');
    expect(feeToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(view).toHaveFocus();
  }, 20_000);
  it('groups fee context and amounts, preserves saved explanations, and closes without changing selection', () => {
    const props = ledgerProps();
    Object.assign(props.data.monthWise[0].items[0], {
      installmentLabel: 'Half-Yearly 1',
      reconciliationAmount: 25,
      concessionAmount: 15,
      lateFeeExplanation: 'Late fee under the assigned collection policy.',
      lateFeeWaivedAmount: 10,
      refundAmount: 20,
      refundDescription: 'Approved refund',
      scheduledTotal: 600,
      adjustmentCreditAmount: 125.75,
      status: FeeCollectionStatusType.Overdue,
      prorationExplanation: 'Prorated from the joining date.',
      prorationPolicyName: 'Joining date policy',
      prorationPolicyVersionNumber: 2,
    });
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );

    fireEvent.click(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
    const context = within(
      screen.getByRole('heading', { name: 'Fee Details' }).closest('section')!
    );
    expect(context.getByText('June 2026')).toBeVisible();
    expect(context.getByText('Half-Yearly 1')).toBeVisible();
    expect(context.getByText('Overdue')).toBeVisible();
    expect(context.getByText('Settlement status')).toBeVisible();
    expect(context.getByText('Partial Pending')).toBeVisible();
    const amounts = within(
      screen.getByRole('heading', { name: 'Amount Breakdown' }).closest('section')!
    );
    expect(amounts.getByText('Outstanding amount')).toBeVisible();
    expect(amounts.getByText('Adjusted amount')).toBeVisible();
    expect(amounts.getByText('₹ 125.75')).toBeVisible();
    expect(amounts.getByText(/550/)).toBeVisible();
    [
      'Total',
      'Paid',
      'Outstanding principal',
      'Reconciliation amount',
      'Concession',
      'Late fee',
      'Late fee waived',
      'Refunded to date',
      'Scheduled total',
      'Proration',
    ].forEach((label) => {
      expect(amounts.getByText(label)).toBeVisible();
    });
    expect(amounts.getByText(/Approved refund/)).toBeVisible();
    expect(amounts.getByText('Late fee under the assigned collection policy.')).toBeVisible();
    expect(amounts.getByText('Joining date policy, v2')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(screen.queryByRole('heading', { name: 'Amount Breakdown' })).not.toBeInTheDocument();
    expect(props.onSelectionChange).not.toHaveBeenCalled();
    expect(props.onChargesChange).not.toHaveBeenCalled();
  });

  it('shows recorded days overdue in the installment details', () => {
    const props = ledgerProps();
    Object.assign(props.data.monthWise[0].items[0], {
      status: FeeCollectionStatusType.Overdue,
      daysOverdue: 17,
      dueDate: '2026-06-01',
    });
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    fireEvent.click(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
    const details = within(screen.getByRole('dialog', { name: 'Tuition' }));
    expect(details.getByText('Days overdue')).toBeVisible();
    expect(details.getByText('17', { exact: true })).toBeVisible();
  });

  it.each([FeeCollectionStatusType.Overdue, FeeCollectionStatusType.Paid])(
    'derives days overdue from the due date when the server count is missing for status %s',
    (status) => {
      vi.setSystemTime(new Date(2026, 10, 20, 12));
      try {
        const props = ledgerProps();
        Object.assign(props.data.monthWise[0].items[0], {
          status,
          daysOverdue: undefined,
          dueDate: '2026-03-31T00:00:00Z',
        });
        render(
          <LedgerTestProviders>
            <CollectionLedgerTable {...props} layout="ledger" />
          </LedgerTestProviders>
        );
        fireEvent.click(screen.getByRole('row', { name: 'Open Tuition, June 2026' }));
        const details = within(screen.getByRole('dialog', { name: 'Tuition' }));
        if (status === FeeCollectionStatusType.Overdue) {
          expect(details.getByText('Days overdue')).toBeVisible();
          expect(details.getByText('234', { exact: true })).toBeVisible();
        } else {
          expect(details.queryByText('Days overdue')).not.toBeInTheDocument();
        }
      } finally {
        vi.useRealTimers();
      }
    }
  );

  it('shows applied waiver history and hides the charge calculation explanation', () => {
    const props = ledgerProps();
    Object.assign(props.chargesData![0], {
      explanation: 'Per-day late fee; 5 chargeable days.',
      waivedAmount: 20,
      waiverHistory: [
        { id: 'one', appliedAt: '2026-06-11', amount: 8, reason: 'First applied waiver' },
        { id: 'two', appliedAt: '2026-06-12', amount: 12, reason: 'Second applied waiver' },
      ],
      sourceType: 'LateFee',
      isSystemGenerated: true,
      dueDate: '2026-06-01',
      lateFeeAppliedIntervals: [
        { fromDate: '2026-06-02', throughDate: '2026-06-04' },
        { fromDate: '2026-06-08', throughDate: '2026-06-11' },
      ],
      lateFeeAppliedDays: 5,
    });
    render(
      <LedgerTestProviders>
        <CollectionLedgerTable {...props} layout="ledger" />
      </LedgerTestProviders>
    );
    fireEvent.click(screen.getByRole('button', { name: /^Additional Charges/ }));
    fireEvent.click(screen.getByRole('row', { name: 'Open Lab charge, 2026-06-01' }));
    expect(screen.getByRole('heading', { name: 'Charge Details' })).toBeVisible();
    expect(screen.getByText('Due date')).toBeVisible();
    expect(screen.getByText('1 June 2026')).toBeVisible();
    expect(screen.getByText('Late fee applied from/to')).toBeVisible();
    expect(
      screen.getByText('2 June 2026 to 4 June 2026; 8 June 2026 to 11 June 2026')
    ).toBeVisible();
    expect(
      screen.getByText('5 overdue days considered; grace and exception days are excluded.')
    ).toBeVisible();
    expect(screen.queryByText('Per-day late fee; 5 chargeable days.')).not.toBeInTheDocument();
    const history = within(screen.getByRole('table', { name: 'Waiver history table' }));
    expect(history.getByText('First applied waiver')).toBeVisible();
    expect(history.getByText('Second applied waiver')).toBeVisible();
    expect(screen.getByText('Charge waived')).toBeVisible();
    expect(screen.queryByText('Refund')).not.toBeInTheDocument();
    expect(screen.queryByText('Proration')).not.toBeInTheDocument();

    const dialog = within(screen.getByRole('dialog', { name: 'Lab charge' }));
    const chargeToggle = dialog.getByRole('button', { name: 'Collapse Charge Details' });
    const amountToggle = dialog.getByRole('button', { name: 'Collapse Amount Breakdown' });
    fireEvent.click(chargeToggle);
    expect(chargeToggle).toHaveAccessibleName('Expand Charge Details');
    expect(chargeToggle).toHaveAttribute('aria-expanded', 'false');
    expect(amountToggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(amountToggle);
    expect(amountToggle).toHaveAccessibleName('Expand Amount Breakdown');
    expect(amountToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(chargeToggle);
    expect(chargeToggle).toHaveAttribute('aria-expanded', 'true');
    expect(amountToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(amountToggle);
    expect(amountToggle).toHaveAttribute('aria-expanded', 'true');
  }, 20_000);

  it.each([
    ['Tuition, June 2026', 'LateFee', 'due-one'],
    ['Lab charge, 2026-06-01', 'Charge', 'charge-one'],
  ])('preserves Finance and suppresses Admissions waivers for %s', (label, type, sourceId) => {
    const ledger = <CollectionLedgerTable {...ledgerProps()} layout="ledger" />;
    const view = render(<LedgerTestProviders>{ledger}</LedgerTestProviders>);

    if (label.startsWith('Lab')) {
      const group = screen.getByRole('button', { name: /^Additional Charges/ });
      if (group.getAttribute('aria-expanded') === 'false') fireEvent.click(group);
    }
    fireEvent.click(screen.getByRole('row', { name: `Open ${label}` }));
    expect(screen.getByRole('button', { name: `Waive ${type}` })).toHaveAttribute(
      'data-source-id',
      sourceId
    );

    view.rerender(
      <LedgerTestProviders>
        <FeeCollectionWaiverContext.Provider value={false}>
          {ledger}
        </FeeCollectionWaiverContext.Provider>
      </LedgerTestProviders>
    );
    if (label.startsWith('Lab')) {
      const group = screen.getByRole('button', { name: /^Additional Charges/ });
      if (group.getAttribute('aria-expanded') === 'false') fireEvent.click(group);
    }
    fireEvent.click(screen.getByRole('row', { name: `Open ${label}` }));
    expect(screen.getByText('Outstanding principal')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Waive / })).not.toBeInTheDocument();
  });
});
