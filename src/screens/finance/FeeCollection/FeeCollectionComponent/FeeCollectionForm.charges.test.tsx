import React from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { formatNumber } from 'src/utils/formate_number';
import { Checkbox, FormControlLabel } from '@mui/material';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { FeeMonth, FeeCollectionStatusType } from 'src/enums/fee-collection-type';
import {
  act,
  screen,
  within,
  waitFor,
  fireEvent,
  render as rtlRender,
} from '@testing-library/react';

import FeeCollectComponentForm from './FeeCollectionForm';

const theme = createTheme(defaultSettings);
const render = (ui: React.ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }) => <ThemeProvider theme={theme}>{children}</ThemeProvider>,
  });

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

// Browser verification covers sticky-column measurement. These regressions exercise
// selection, filters, amounts and submission without deferred DOM geometry timers.
vi.mock('src/components/customizabaleTable/hooks/useStickyColumns', () => ({
  useStickyColumns: () => ({ getStickyStyle: () => ({}) }),
}));

const mocks = vi.hoisted(() => ({
  data: {} as any,
  collect: vi.fn(),
  collectQuery: vi.fn(),
  bankQuery: vi.fn(),
  monthsQuery: vi.fn(),
  monthsRequests: vi.fn(),
  currentYear: { id: 'year-2026', year: 2026, name: '2026-2027' } as any,
  collectMutation: vi.fn(),
  downloadMutation: vi.fn(),
  previewItems: [] as any[],
  ledgerProps: vi.fn(),
}));

vi.mock('./CollectionLedgerTable', async (importOriginal) => {
  const original = await importOriginal<typeof import('./CollectionLedgerTable')>();
  return {
    default: (props: React.ComponentProps<typeof original.default>) => {
      mocks.ledgerProps(props);
      return <original.default {...props} />;
    },
  };
});

vi.mock('react-redux', () => ({
  useSelector: (selector: any) =>
    selector({
      auth: {
        permissionsInitialized: true,
        loading: false,
        permissions: ['Finance.Fees.FeeCollections.View', 'Finance.Fees.FeeCollections.Add'].map(
          (name) => ({ name, isGranted: true })
        ),
      },
      globalState: { currentYear: mocks.currentYear },
      confirmPopup: { isChanges: false },
    }),
  useDispatch: () => vi.fn(),
}));
// These regressions exercise collection selection and allocations, not drag geometry.
vi.mock('@dnd-kit/core', () => ({
  DndContext: ({ children }: any) => children,
  useSensor: () => ({}),
  useSensors: () => [],
  PointerSensor: vi.fn(),
  KeyboardSensor: vi.fn(),
  closestCenter: vi.fn(),
}));
vi.mock('@dnd-kit/sortable', () => ({
  SortableContext: ({ children }: any) => children,
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: () => undefined,
    transform: null,
    transition: undefined,
    isDragging: false,
  }),
  verticalListSortingStrategy: vi.fn(),
  sortableKeyboardCoordinates: vi.fn(),
  arrayMove: () => {
    throw new Error('Drag ordering is outside this collection regression');
  },
}));
vi.mock('src/redux/feeCollection/feeCollection', () => ({
  useGetCollectFormQuery: mocks.collectQuery,
  useCollectFeeMutation: mocks.collectMutation,
  useDownloadReceiptPdfMutation: mocks.downloadMutation,
}));
vi.mock('src/redux/finance/financeRoutingApi', () => ({
  useGetFinanceRoutingOptionsQuery: mocks.bankQuery,
}));
vi.mock('src/redux/finance/financeFeeStructure', () => ({
  useGetAcademicYearMonthsQuery: mocks.monthsQuery,
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation, options }: any) => {
    if (currentQueryAndMutation === mocks.collectQuery) return { data: mocks.data };
    if (currentQueryAndMutation === mocks.bankQuery)
      return { data: { bankAccounts: [{ id: 'school-bank', label: 'SBI' }] } };
    if (currentQueryAndMutation === mocks.monthsQuery) {
      if (options?.skip) return { data: undefined };
      mocks.monthsRequests();
      return {
        data: Array.from({ length: 12 }, (_, index) => ({
          month: (index + 5) % 12,
          year: index < 7 ? 2026 : 2027,
        })),
      };
    }
    return [mocks.collect, { isLoading: false }];
  },
}));
vi.mock('framer-motion', () => ({
  motion: {
    div: React.forwardRef(
      ({ initial, animate, transition, whileHover, whileTap, layout, ...props }: any, ref: any) => (
        <div ref={ref} {...props} />
      )
    ),
  },
  AnimatePresence: ({ children }: any) => children,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('@mui/x-date-pickers', () => ({ DatePicker: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, children, handleClose }: any) => open ? (
    <>
      {handleClose && <button type="button" onClick={handleClose}>Close</button>}
      {children}
    </>
  ) : null,
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: any) => children,
}));
vi.mock('src/components/shaking-text-field', () => ({
  default: ({ children }: any) => children,
}));
vi.mock(
  'src/screens/finance/FeeStructureAssign/Components/StudentFeeStructureAssignmentForm',
  () => ({
    default: () => null,
  })
);
vi.mock('../Components/StudentFeesSummaryCard', () => ({ StudentFeeSummaryCard: () => null }));
vi.mock('./FeeWaiverToggle', () => ({ default: () => null }));
vi.mock('./UnifiedReceiptDisplay', () => ({ default: () => null }));
vi.mock('./FeeCollectionOutcomePanel', () => ({ default: () => null }));
vi.mock('./FeeLedgerFilterBar', () => ({
  FEE_LEDGER_INITIAL_FILTERS: {
    activeTab: 'by-fee-head',
    month: 'All',
    feeHead: 'All',
    status: 'All',
    selectionFilters: {
      allPending: false,
      allCharges: false,
      firstSixMonths: false,
      lastSixMonths: false,
    },
  },
  default: ({
    filters,
    onFilterChange,
    onSelectionFilterChange,
    selectionStates,
    academicYearMonths,
    isMonthsLoading,
    entryCount,
  }: any) => (
    <div>
      <span>{entryCount} entries</span>
      <select
        aria-label="Month"
        value={filters.month}
        onChange={(event) => onFilterChange({ ...filters, month: event.target.value })}
      >
        <option value="All">All</option>
        <option value="5-2026">June 2026</option>
        <option value="6-2026">July 2026</option>
      </select>
      <select
        aria-label="Fee Head"
        value={filters.feeHead}
        onChange={(event) => onFilterChange({ ...filters, feeHead: event.target.value })}
      >
        <option value="All">All</option>
        <option value="tuition">Tuition</option>
        <option value="transport">Transport</option>
      </select>
      <select
        aria-label="Status"
        value={filters.status}
        onChange={(event) => onFilterChange({ ...filters, status: event.target.value })}
      >
        <option value="All">All</option>
        {Object.entries(FeeCollectionStatusType)
          .filter(([, value]) => typeof value === 'number')
          .map(([label, value]) => (
            <option key={label} value={String(value)}>
              {label}
            </option>
          ))}
      </select>
      <button
        type="button"
        onClick={() =>
          onFilterChange({
            ...filters,
            activeTab: filters.activeTab === 'by-month' ? 'by-fee-head' : 'by-month',
          })
        }
      >
        Switch ledger view
      </button>
      {Object.entries({
        allPending: 'All Pending',
        allCharges: 'All Charges',
        firstSixMonths: 'First 6 Month',
        lastSixMonths: 'Last 6 Month',
      }).map(([key, label]) => (
        <FormControlLabel
          key={key}
          label={label}
          control={
            <Checkbox
              checked={selectionStates[key].checked}
              indeterminate={selectionStates[key].indeterminate}
              disabled={
                (key === 'firstSixMonths' || key === 'lastSixMonths') &&
                (isMonthsLoading || !academicYearMonths?.length)
              }
              slotProps={{
                input: { 'aria-checked': selectionStates[key].indeterminate ? 'mixed' : undefined },
              }}
              onChange={(_, checked) => onSelectionFilterChange(key, checked)}
            />
          }
        />
      ))}
    </div>
  ),
}));
vi.mock('./preview/FeeCollectionPreviewDialog', () => ({
  default: ({ open, onConfirm, formValues }: any) => {
    mocks.previewItems = formValues.selectedItems;
    return open ? (
      <button type="button" onClick={onConfirm}>
        Review payment
      </button>
    ) : null;
  },
}));

const student = { id: 'diya', name: 'Diya Sweta Badgujar', pendingFees: 21996 } as any;
const lateFees = ['Jun', 'Jul', 'Transport Quarter 1', 'Aug'].map((period, index) => ({
  chargeId: `due-${index}`,
  sourceId: `due-${index}`,
  sourceType: 'LateFee',
  isSystemGenerated: true,
  name: `Late Fee - ${period} 2026`,
  amount: 100,
  paidAmount: 0,
  pendingAmount: 100,
  waivedAmount: 0,
  canWaive: true,
  status: FeeCollectionStatusType.Pending,
}));

const buildForm = (paid: boolean) => ({
  student: { isFeeStructureAssigned: true },
  summary: { totalFee: 2000, paidFee: paid ? 2000 : 0, pendingFee: paid ? 0 : 2000 },
  charges: lateFees,
  ledger: [
    {
      month: FeeMonth.June,
      year: 2026,
      totalDue: paid ? 0 : 2000,
      items: [
        {
          dueFeeId: 'due-0',
          feeHeadId: 'tuition',
          feeHeadName: 'Class 3 Tuition Fee',
          installmentLabel: 'Jun 2026',
          total: 2000,
          paid: paid ? 2000 : 0,
          due: paid ? 0 : 2000,
          lateFeeAmount: 0,
          status: paid ? FeeCollectionStatusType.Paid : FeeCollectionStatusType.Pending,
        },
      ],
    },
  ],
});

const selectReceivingBank = async () => {
  const bank = screen.queryByLabelText(/Receiving School Bank Account/);
  if (bank) {
    fireEvent.mouseDown(bank);
    fireEvent.click(await screen.findByRole('option', { name: 'SBI' }));
  }
};

const outstandingRow = () => within(screen.getByText('Total outstanding').parentElement!);

const ledger = () => {
  const region = screen.getByRole('region', { name: 'Fee ledger' });
  within(region)
    .queryAllByRole('button', { expanded: false })
    .forEach((button) => fireEvent.click(button));
  return within(region);
};
const rowCheckbox = (label: string) => {
  const row = ledger()
    .getAllByText(label)
    .find((node) => node.closest('tr'))!
    .closest('tr')!;
  return within(row).getByRole('checkbox');
};

const buildSelectionForm = () => {
  const data = buildForm(false);
  data.ledger = Array.from({ length: 12 }, (_, index) => {
    const month = (index + 5) % 12;
    const year = index < 7 ? 2026 : 2027;
    const paid = index < 5;
    return {
      month,
      year,
      totalDue: paid ? 0 : 2000,
      items: [
        {
          ...data.ledger[0].items[0],
          dueFeeId: `tuition-${index}`,
          installmentLabel: `${FeeMonth[month]} ${year}`,
          paid: paid ? 2000 : 0,
          due: paid ? 0 : 2000,
          status: paid
            ? FeeCollectionStatusType.Paid
            : index === 5
              ? FeeCollectionStatusType.Overdue
              : index === 6
                ? FeeCollectionStatusType.Partial
                : FeeCollectionStatusType.Pending,
        },
      ],
    };
  });
  data.ledger[5].items.push({
    ...data.ledger[5].items[0],
    dueFeeId: 'transport-q2',
    feeHeadId: 'transport',
    feeHeadName: 'Transport',
    installmentLabel: 'Quarter 2',
    total: 3000,
    due: 3000,
  });
  data.charges = [
    ...lateFees,
    {
      ...lateFees[0],
      chargeId: 'art',
      sourceId: 'art',
      sourceType: 'Charge',
      name: 'ART Charge',
      amount: 1111,
      pendingAmount: 1111,
    },
    {
      ...lateFees[0],
      chargeId: 'sports',
      sourceId: 'sports',
      sourceType: 'Charge',
      name: 'Sports Charge',
      amount: 1200,
      paidAmount: 1200,
      pendingAmount: 0,
      status: FeeCollectionStatusType.Paid,
    },
  ];
  return data;
};

const selectedAllocationCount = () =>
  within(screen.getByRole('table', { name: 'Selected collection items' }))
    .queryAllByRole('button', { name: /^(Payments|Charges) \(/ })
    .reduce((total, group) => total + Number(group.textContent?.match(/\((\d+)\)/)?.[1] ?? 0), 0);

const expectSelection = async (count: number, amount: number) => {
  expect(selectedAllocationCount()).toBe(count);
  await waitFor(() =>
    expect(screen.getByLabelText(/Amount to collect/)).toHaveValue(
      `₹ ${amount.toLocaleString('en-IN')}`
    )
  );
};

describe('Collect Fees presentation and shared ledger', () => {
  beforeEach(() => {
    mocks.data = buildForm(false);
    mocks.currentYear = { id: 'year-2026', year: 2026, name: '2026-2027' };
  });

  it('preserves completed and awaiting-payout refund metadata in both ledger mappings', () => {
    Object.assign(mocks.data.ledger[0].items[0], {
      total: 15000,
      paid: 3750,
      due: 0,
      concessionAmount: 11250,
      refundAmount: 15000,
      refundDescription: 'Earlier completed refund',
      pendingRefundAmount: 3750,
      pendingRefundDescription: 'RF-002 · School transfer',
    });
    render(<FeeCollectComponentForm student={student} />);
    const data = mocks.ledgerProps.mock.lastCall?.[0].data;
    const expected = {
      paid: 3750,
      concessionAmount: 11250,
      refundAmount: 15000,
      pendingRefundAmount: 3750,
      pendingRefundDescription: 'RF-002 · School transfer',
    };
    expect(data.monthWise[0].items[0]).toMatchObject(expected);
    expect(data.feeHeadWise[0].items[0]).toMatchObject(expected);
    fireEvent.click(screen.getByRole('row', { name: 'Open Class 3 Tuition Fee, June 2026' }));
    expect(
      within(screen.getByText('Refunded to date').parentElement!).getByText(
        formatNumber(15000, 'INR')
      )
    ).toBeVisible();
    expect(
      within(screen.getByText('Refund awaiting payout').parentElement!).getByText(
        formatNumber(3750, 'INR')
      )
    ).toBeVisible();
  }, 60000);

  it('explains why settled fees cannot be selected without asking for a selection', async () => {
    mocks.data = buildForm(true);
    mocks.data.charges = [];
    render(<FeeCollectComponentForm student={student} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'No outstanding fees or charges to collect. Items with no outstanding balance cannot be selected.'
    );
    expect(
      screen.queryByText('No payment is needed. There is no outstanding amount to collect.')
    ).not.toBeInTheDocument();
    const amount = screen.getByLabelText(/Amount to collect/);
    expect(amount).toBeDisabled();
    fireEvent.blur(amount);
    const feeGroup = screen.getByRole('checkbox', { name: 'Select Class 3 Tuition Fee' });
    expect(feeGroup).toBeDisabled();
    expect(feeGroup).toBeChecked();
    fireEvent.click(feeGroup);
    await waitFor(() =>
      expect(
        screen.queryByText('Select at least one fee item or charge to collect')
      ).not.toBeInTheDocument()
    );
    expect(screen.queryByText('Amount is required')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collect Payment' })).toBeDisabled();
  }, 30_000);

  it('does not report settled balances when unpaid charges or late fees remain', () => {
    mocks.data = buildForm(true);
    render(<FeeCollectComponentForm student={student} />);

    expect(screen.queryByText(/No outstanding fees or charges to collect/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Amount to collect/)).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: 'Select Additional Charges' })).toBeEnabled();
  }, 30_000);

  it('clears and disables an entered amount when refreshed balances are fully settled', async () => {
    mocks.data = {
      ...buildForm(false),
      allocationBasis: 'Installment',
      allocationDueFeeOrder: ['due-0'],
    };
    const view = render(<FeeCollectComponentForm student={student} />);
    const amount = screen.getByLabelText(/Amount to collect/);
    fireEvent.change(amount, { target: { value: '200' } });
    fireEvent.blur(amount);
    expect(amount).toHaveValue('₹ 200');

    mocks.data = {
      ...buildForm(true),
      charges: [],
      allocationBasis: 'Installment',
      allocationDueFeeOrder: [],
    };
    view.rerender(<FeeCollectComponentForm student={student} />);

    await waitFor(() => expect(amount).toHaveValue(''));
    expect(amount).toBeDisabled();
    expect(screen.queryByText('Amount is required')).not.toBeInTheDocument();
    expect(screen.queryByText(/Total allocated/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collect Payment' })).toBeDisabled();
  }, 30_000);

  it.each([
    {
      allowOnlineCollection: true,
      methods: [
        'Cash',
        'Cheque',
        'UPI',
        'Bank Transfer (NEFT/RTGS/IMPS)',
        'Credit Card',
        'Debit Card',
        'Demand Draft (DD)',
      ],
    },
    { allowOnlineCollection: false, methods: ['Cash', 'Cheque', 'Demand Draft (DD)'] },
  ])(
    'orders payment methods with online collection allowed: $allowOnlineCollection',
    async ({ allowOnlineCollection, methods }) => {
      mocks.data = { ...buildForm(false), allowOnlineCollection };
      render(<FeeCollectComponentForm student={student} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /Payment Method/ }));

      const options = within(await screen.findByRole('listbox')).getAllByRole('option');
      expect(options.map((option) => option.textContent)).toEqual(methods);
    },
    30_000
  );

  it('shows student information and outstanding balance above the collection', () => {
    mocks.data.student = {
      ...mocks.data.student,
      studentName: 'Diya',
      grNo: '10092',
      rollNo: '2',
      standardName: 'Class 3',
      divisionName: 'A',
    };
    render(<FeeCollectComponentForm student={student} />);
    expect(screen.getByText('Diya')).toBeVisible();
    expect(screen.getByText('Class 3 / A · GR 10092 · Roll 2')).toBeVisible();
    expect(screen.getByText('Total outstanding')).toBeVisible();
    expect(screen.queryByText('Total refunds')).not.toBeInTheDocument();
    expect(screen.queryByText('Total concessions')).not.toBeInTheDocument();
  }, 30_000);

  it('shows positive concessions, net charges, and completed refunds in the student card', () => {
    mocks.data = buildForm(false);
    mocks.data.summary.refundedAmount = 175;
    mocks.data.ledger[0].items[0].concessionAmount = 250;
    mocks.data.charges = [{ ...lateFees[0], waivedAmount: 25, pendingAmount: 75 }];
    render(<FeeCollectComponentForm student={student} />);

    for (const [label, amount] of [
      ['Total concessions', '₹ 250'],
      ['Total charges', '₹ 75'],
      ['Total refunds', '₹ 175'],
    ]) {
      expect(within(screen.getByText(label).parentElement!).getByText(amount)).toBeVisible();
    }
  });

  it('shows gross paid fees after a full refund and keeps settled installments unavailable', () => {
    mocks.data = buildForm(true);
    mocks.data.summary = { totalFee: 3000, paidFee: 2000, pendingFee: 0, refundedAmount: 2000 };
    mocks.data.charges = [];
    Object.assign(mocks.data.ledger[0].items[0], {
      total: 3000,
      concessionAmount: 1000,
      refundAmount: 2000,
    });
    render(<FeeCollectComponentForm student={student} />);

    for (const [label, amount] of [
      ['Paid fees', 2000],
      ['Total refunds', 2000],
      ['Total outstanding', 0],
    ] as const) {
      expect(
        within(screen.getByText(label).parentElement!).getByText(formatNumber(amount, 'INR'))
      ).toBeVisible();
    }

    const row = within(ledger().getByRole('row', { name: 'Open Class 3 Tuition Fee, June 2026' }));
    expect(row.getByText(formatNumber(2000, 'INR'))).toBeVisible();
    expect(row.getByText('Paid')).toBeVisible();
    expect(row.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByLabelText(/Amount to collect/)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Collect Payment' })).toBeDisabled();
  });

  it('keeps approved charges collectible without a scheduled fee assignment', () => {
    mocks.data.student.isFeeStructureAssigned = false;
    mocks.data.ledger = [];
    mocks.data.charges = [
      {
        chargeId: 'charge-only',
        sourceType: 'Charge',
        sourceId: 'charge-only',
        name: 'Library damage',
        amount: 250,
        paidAmount: 0,
        pendingAmount: 250,
        status: FeeCollectionStatusType.Pending,
      },
    ];
    render(<FeeCollectComponentForm student={student} />);
    expect(screen.queryByText('No Fee Structure Assigned')).not.toBeInTheDocument();
    expect(screen.getAllByText('Library damage').length).toBeGreaterThan(0);
  }, 30_000);

  it('preserves an edited partial amount and selection through grouping and sorting', async () => {
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    await expectSelection(1, 2000);
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Amount to collect/), { target: { value: '500' } });
    });
    fireEvent.click(screen.getByText('Switch ledger view'));
    expect(screen.getByLabelText(/Amount to collect/)).toHaveValue('₹ 500');
    expect(selectedAllocationCount()).toBe(1);
    expect(screen.queryByText('1 item selected')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sort by Pending' }));
    expect(
      screen.getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, June 2026' })
    ).toBeChecked();
    expect(screen.queryByLabelText(/Cash Received/)).not.toBeInTheDocument();
  }, 30_000);

  it('shows the fee breakdown by clicking the ledger row and keeps the selection on close', () => {
    render(<FeeCollectComponentForm student={student} />);
    const checkbox = screen.getByRole('checkbox', {
      name: 'Select Class 3 Tuition Fee, June 2026',
    });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('row', { name: 'Open Class 3 Tuition Fee, June 2026' }));
    expect(screen.getByText('Outstanding principal')).toBeVisible();
    expect(screen.getByText('Reconciliation amount')).toBeVisible();
    expect(screen.getByText('Concession')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(checkbox).toBeChecked();
  }, 30_000);

  it('selects fee and charge groups independently from their headers', async () => {
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Class 3 Tuition Fee' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Additional Charges' }));
    await expectSelection(5, 2400);
    expect(screen.getByRole('region', { name: 'Fee payments' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Charges' })).toBeVisible();
    const paymentsAccordion = screen.getByRole('button', { name: /^Payments \(/ });
    const chargesAccordion = screen.getByRole('button', { name: /^Charges \(/ });
    expect(paymentsAccordion).toHaveAttribute('aria-expanded', 'false');
    expect(chargesAccordion).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(paymentsAccordion);
    fireEvent.click(chargesAccordion);
    expect(paymentsAccordion).toHaveAttribute('aria-expanded', 'true');
    expect(chargesAccordion).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(chargesAccordion);
    expect(chargesAccordion).toHaveAttribute('aria-expanded', 'false');
    expect(paymentsAccordion).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(chargesAccordion);
    fireEvent.change(screen.getByLabelText(/Amount to collect/), { target: { value: '2350' } });
    expect(chargesAccordion).toHaveAttribute('aria-expanded', 'false');
    expect(paymentsAccordion).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
    expect(screen.getByLabelText(/Amount to collect/)).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Clear All' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Collect Payment' })).toBeDisabled();
  }, 30_000);

  it('synchronizes an individual installment checkbox with the amount to collect', async () => {
    mocks.data = buildForm(false);
    mocks.data.charges = [];
    render(<FeeCollectComponentForm student={student} />);

    const installment = rowCheckbox('June 2026');
    fireEvent.click(installment);
    await expectSelection(1, 2000);

    fireEvent.click(installment);
    await waitFor(() => expect(screen.getByLabelText(/Amount to collect/)).toHaveValue(''));
    expect(screen.getByRole('button', { name: 'Collect Payment' })).toBeDisabled();
  }, 30_000);
});

describe('Fee Collection automatic ledger selection', () => {
  beforeEach(() => {
    mocks.currentYear = { id: 'year-2026', year: 2026, name: '2026-2027' };
    mocks.data = buildForm(false);
    const tuition = mocks.data.ledger[0].items[0];
    mocks.data.ledger[0].items.push({
      ...tuition,
      dueFeeId: 'transport-june',
      feeHeadId: 'transport',
      feeHeadName: 'Transport',
    });
    mocks.data.ledger.push({
      month: FeeMonth.July,
      year: 2026,
      totalDue: 2000,
      items: [{ ...tuition, dueFeeId: 'tuition-july', installmentLabel: 'Jul 2026' }],
    });
    mocks.data.ledger[0].totalDue = 4000;
    mocks.data.summary = { totalFee: 6000, paidFee: 0, pendingFee: 6000 };
    mocks.data.allocationRevision = 'ledger-selection-revision';
  });

  it('automatically funds additional charges in order and accepts the full 29000 outstanding', async () => {
    mocks.data.allocationBasis = 'Installment';
    mocks.data.allocationDueFeeOrder = ['due-0', 'transport-june', 'tuition-july'];
    mocks.data.charges = [1000, 22000].map((amount, index) => ({
      ...lateFees[0],
      chargeId: 'charge-' + index,
      sourceId: 'charge-' + index,
      sourceType: 'Charge',
      name: 'Additional charge ' + index,
      amount,
      pendingAmount: amount,
    }));
    render(<FeeCollectComponentForm student={student} />);
    const amount = screen.getByLabelText(/Amount to collect/);
    for (const [value, selected] of [
      ['6000', []],
      ['6500', ['charge-0']],
      ['29000', ['charge-0', 'charge-1']],
      ['6500', ['charge-0']],
    ] as const) {
      fireEvent.change(amount, { target: { value } });
      await waitFor(() => expect(mocks.ledgerProps.mock.lastCall?.[0].charges).toEqual(selected));
      fireEvent.blur(amount);
      expect(screen.queryByText(/Amount cannot exceed/)).not.toBeInTheDocument();
    }
    fireEvent.change(amount, { target: { value: '29001' } });
    fireEvent.blur(amount);
    await screen.findByText(/Amount cannot exceed/);
    fireEvent.change(amount, { target: { value: '29000' } });
    await waitFor(() => expect(screen.queryByText(/Amount cannot exceed/)).not.toBeInTheDocument());
    await selectReceivingBank();
    fireEvent.click(screen.getByRole('button', { name: 'Collect Payment' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Review payment' }));
    await waitFor(() => expect(mocks.collect).toHaveBeenCalled());
    const command = mocks.collect.mock.lastCall?.[0];
    expect(command.automaticAllocation.chargeIds).toEqual(['charge-0', 'charge-1']);
    expect(command.chargePayments).toEqual([
      { chargeId: 'charge-0', amount: 1000 },
      { chargeId: 'charge-1', amount: 22000 },
    ]);
  }, 60_000);

  it('reviews only the funded installments without narrowing the collection candidates', async () => {
    mocks.data.allocationBasis = 'Installment';
    mocks.data.allocationDueFeeOrder = ['due-0', 'transport-june', 'tuition-july'];
    render(<FeeCollectComponentForm student={student} />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Amount to collect/), { target: { value: '2500' } });
    });
    expect(mocks.previewItems.map((item) => item.dueFeeId)).toEqual(['due-0', 'transport-june']);
  }, 60_000);

  it('updates funding for previously selected installments when the amount is edited', async () => {
    mocks.data.allocationBasis = 'FeeHead';
    mocks.data.allocationDueFeeOrder = ['due-0', 'tuition-july', 'transport-june'];
    render(<FeeCollectComponentForm student={student} />);
    const tuition = ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee' });
    fireEvent.click(tuition);
    const amount = screen.getByLabelText(/Amount to collect/);
    for (const [value, ids] of [
      ['500', ['due-0']],
      ['2500', ['due-0', 'tuition-july']],
    ] as const) {
      fireEvent.change(amount, { target: { value } });
      await waitFor(() =>
        expect(
          mocks.ledgerProps.mock.lastCall?.[0].selectedItems.map(
            (item: { dueFeeId: string }) => item.dueFeeId
          )
        ).toEqual(ids)
      );
    }
    expect(mocks.previewItems.map((item) => item.dueFeeId)).toEqual(['due-0', 'tuition-july']);
    fireEvent.change(amount, { target: { value: '500' } });
    fireEvent.click(
      ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, June 2026' })
    );
    await waitFor(() =>
      expect(
        mocks.ledgerProps.mock.lastCall?.[0].selectedItems.map(
          (item: { dueFeeId: string }) => item.dueFeeId
        )
      ).toEqual([])
    );
  }, 60_000);

  it('keeps other funded groups unchanged when a partially funded group is unchecked', async () => {
    mocks.data.allocationBasis = 'FeeHead';
    mocks.data.allocationDueFeeOrder = ['transport-june', 'due-0', 'tuition-july'];
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(ledger().getByRole('checkbox', { name: 'Select Transport' }));
    fireEvent.click(ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee' }));
    const amount = screen.getByLabelText(/Amount to collect/);
    fireEvent.change(amount, { target: { value: '2500' } });
    await waitFor(() => expect(amount).toHaveValue('₹ 2,500'));
    fireEvent.click(ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee' }));
    await waitFor(() => expect(amount).toHaveValue('₹ 2,000'));
    expect(ledger().getByRole('checkbox', { name: 'Select Transport, June 2026' })).toBeChecked();
    expect(
      ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, June 2026' })
    ).not.toBeChecked();
    expect(
      ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, July 2026' })
    ).not.toBeChecked();
  }, 60_000);

  it.each([
    {
      basis: 'Installment',
      order: ['due-0', 'transport-june', 'tuition-july'],
      first: 'Class 3 Tuition Fee',
      second: 'Transport',
    },
    {
      basis: 'FeeHead',
      order: ['transport-june', 'due-0', 'tuition-july'],
      first: 'Transport',
      second: 'Class 3 Tuition Fee',
    },
  ])(
    'highlights only funded ledger rows using $basis policy priority',
    async ({ basis, order, first, second }) => {
      mocks.data.allocationBasis = basis;
      mocks.data.allocationDueFeeOrder = order;
      render(<FeeCollectComponentForm student={student} />);
      const checkbox = (name: string) => ledger().getByRole('checkbox', { name });
      const firstBox = () => checkbox(`Select ${first}, June 2026`);
      const secondBox = () => checkbox(`Select ${second}, June 2026`);
      const lastBox = () => checkbox('Select Class 3 Tuition Fee, July 2026');
      const amount = screen.getByLabelText(/Amount to collect/);
      const transport = ledger().getByRole('button', { name: /^Transport/ });
      if (transport.getAttribute('aria-expanded') !== 'true') fireEvent.click(transport);
      const tuition = ledger().getByRole('button', { name: /^Class 3 Tuition Fee/ });
      if (tuition.getAttribute('aria-expanded') !== 'true') fireEvent.click(tuition);

      fireEvent.change(amount, { target: { value: '500' } });
      await waitFor(() => expect(firstBox()).toBeChecked());
      expect(secondBox()).not.toBeChecked();
      expect(lastBox()).not.toBeChecked();
      expect(amount).toHaveValue('₹ 500');
      fireEvent.click(screen.getByRole('button', { name: /^Payments \(/ }));
      expect(
        within(screen.getByRole('table', { name: 'Selected collection items' })).getAllByRole('row')
      ).toHaveLength(2);

      fireEvent.change(amount, { target: { value: '2500' } });
      await waitFor(() => expect(secondBox()).toBeChecked());
      expect(firstBox()).toBeChecked();
      expect(lastBox()).not.toBeChecked();
      expect(amount).toHaveValue('₹ 2,500');

      fireEvent.change(amount, { target: { value: '500' } });
      expect(secondBox()).not.toBeChecked();
      fireEvent.change(screen.getByLabelText('Fee Head'), { target: { value: 'tuition' } });
      fireEvent.change(screen.getByLabelText('Fee Head'), { target: { value: 'All' } });
      fireEvent.click(screen.getByText('Switch ledger view'));
      expect(firstBox()).toBeChecked();
      expect(secondBox()).not.toBeChecked();
      expect(amount).toHaveValue('₹ 500');

      fireEvent.change(amount, { target: { value: '' } });
      expect(firstBox()).not.toBeChecked();
      expect(secondBox()).not.toBeChecked();
      expect(lastBox()).not.toBeChecked();
      expect(screen.getByRole('button', { name: 'Collect Payment' })).toBeDisabled();
    },
    30_000
  );

  it('clears the amount when the last automatically funded row is unchecked and supports manual selection', async () => {
    mocks.data.allocationBasis = 'Installment';
    mocks.data.allocationDueFeeOrder = ['due-0', 'transport-june', 'tuition-july'];
    render(<FeeCollectComponentForm student={student} />);
    const amount = screen.getByLabelText(/Amount to collect/);
    fireEvent.change(amount, { target: { value: '500' } });
    const first = ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, June 2026' });
    await waitFor(() => expect(first).toBeChecked());
    fireEvent.click(first);
    expect(first).not.toBeChecked();
    expect(amount).toHaveValue('');
    const later = ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, July 2026' });
    fireEvent.click(later);
    await waitFor(() => expect(amount).toHaveValue('₹ 2,000'));
    fireEvent.change(amount, { target: { value: '500' } });
    expect(later).toBeChecked();
    expect(first).not.toBeChecked();
    expect(amount).toHaveValue('₹ 500');
    fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
    expect(later).not.toBeChecked();
    expect(amount).toHaveValue('');
  }, 30_000);
});

describe('Fee Collection selection presets', () => {
  beforeEach(() => {
    mocks.data = buildSelectionForm();
    mocks.currentYear = { id: 'year-2026', year: 2026, name: '2026-2027' };
    mocks.monthsRequests.mockClear();
  });

  it('uses server academic-year dates for a collector without Fee Structure calendar access', async () => {
    mocks.currentYear = { ...mocks.currentYear, startDate: '2026-06-01', endDate: '2027-05-31' };
    render(<FeeCollectComponentForm student={student} />);
    expect(mocks.monthsRequests).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: 'First 6 Month' })).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: 'Last 6 Month' })).toBeEnabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'First 6 Month' }));
    await expectSelection(2, 5000);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Last 6 Month' }));
    await expectSelection(8, 17000);
    expect(mocks.monthsRequests).not.toHaveBeenCalled();
  }, 30_000);

  it('uses the actual final six months when the academic period contains thirteen months', async () => {
    mocks.currentYear = { ...mocks.currentYear, startDate: '2026-06-01', endDate: '2027-06-30' };
    mocks.data.ledger.push({
      ...mocks.data.ledger[11],
      month: FeeMonth.June,
      year: 2027,
      items: [
        {
          ...mocks.data.ledger[11].items[0],
          dueFeeId: 'tuition-13',
          installmentLabel: 'June 2027',
        },
      ],
    });
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Last 6 Month' }));
    await expectSelection(6, 12000);
    expect(rowCheckbox('December 2026')).not.toBeChecked();
    expect(rowCheckbox('June 2027')).toBeChecked();
  }, 30_000);

  it.each([
    ['All Pending', 8, 17000],
    ['All Charges', 5, 1511],
    ['First 6 Month', 2, 5000],
    ['Last 6 Month', 6, 12000],
  ])(
    'applies %s on the first click using unpaid academic periods and synchronized checkout',
    async (label, count, amount) => {
      render(<FeeCollectComponentForm student={student} />);
      fireEvent.click(screen.getByRole('checkbox', { name: String(label) }));
      await expectSelection(Number(count), Number(amount));
      expect(rowCheckbox('June 2026')).toBeDisabled();
      expect(rowCheckbox('Sports Charge')).toBeDisabled();
      fireEvent.click(screen.getByRole('checkbox', { name: String(label) }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Clear All' })).toBeDisabled());
    },
    30_000
  );

  it('preserves overlapping filters and manual rows when each preset is unchecked', async () => {
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(rowCheckbox('December 2026'));
    fireEvent.click(rowCheckbox('ART Charge'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    expect(screen.getByRole('checkbox', { name: 'First 6 Month' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'First 6 Month' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Charges' }));
    await expectSelection(13, 18511);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    await expectSelection(8, 8511);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Charges' }));
    await expectSelection(4, 8111);
    fireEvent.click(screen.getByRole('checkbox', { name: 'First 6 Month' }));
    await expectSelection(2, 3111);
    expect(rowCheckbox('December 2026')).toBeChecked();
    expect(rowCheckbox('ART Charge')).toBeChecked();
  }, 30_000);

  it('shows a mixed preset after manual removal and restores its full scope with one click', async () => {
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    const novemberTuition = () =>
      ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, November 2026' });
    fireEvent.click(novemberTuition());
    expect(screen.getByRole('checkbox', { name: 'All Pending' })).toHaveAttribute(
      'aria-checked',
      'mixed'
    );
    await expectSelection(7, 15000);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    await expectSelection(8, 17000);
    expect(novemberTuition()).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    expect(screen.getByRole('button', { name: 'Clear All' })).toBeDisabled();
  }, 30_000);

  it('selects the full ledger across display filters without changing academic halves', async () => {
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.change(screen.getByLabelText('Fee Head'), { target: { value: 'transport' } });
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: String(FeeCollectionStatusType.Partial) },
    });
    expect(screen.getByText('No entries found for selected filters')).toBeVisible();
    fireEvent.click(screen.getByRole('checkbox', { name: 'First 6 Month' }));
    await expectSelection(2, 5000);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Last 6 Month' }));
    await expectSelection(8, 17000);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Charges' }));
    await expectSelection(13, 18511);
    fireEvent.click(screen.getByText('Switch ledger view'));
    await expectSelection(13, 18511);
  }, 30_000);

  it('keeps distinct installments in the same head and month independently selectable', async () => {
    mocks.data.ledger[5].items.push({
      ...mocks.data.ledger[5].items[0],
      dueFeeId: 'second-installment',
      installmentLabel: 'Second installment',
      due: 500,
    });
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    await expectSelection(9, 17500);
    const novemberTuition = () =>
      ledger().getAllByRole('checkbox', { name: 'Select Class 3 Tuition Fee, November 2026' });
    expect(novemberTuition()).toHaveLength(2);
    fireEvent.click(novemberTuition()[1]);
    await expectSelection(8, 17000);
    expect(novemberTuition()[0]).toBeChecked();
    expect(novemberTuition()[1]).not.toBeChecked();
  }, 30_000);

  it('reconciles selected fees and charges to refreshed unpaid balances', async () => {
    const view = render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Charges' }));
    await expectSelection(13, 18511);

    const refreshed = buildSelectionForm();
    Object.assign(refreshed.ledger[5].items[0], {
      due: 0,
      paid: 2000,
      status: FeeCollectionStatusType.Paid,
    });
    Object.assign(refreshed.ledger[6].items[0], { due: 500, paid: 1500 });
    Object.assign(refreshed.charges[4], {
      pendingAmount: 0,
      paidAmount: 1111,
      status: FeeCollectionStatusType.Paid,
    });
    mocks.data = refreshed;
    view.rerender(<FeeCollectComponentForm student={student} />);

    await expectSelection(11, 13900);
    expect(screen.getByRole('checkbox', { name: 'All Pending' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'All Charges' })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Pending' }));
    await expectSelection(4, 400);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Charges' }));
    expect(screen.getByRole('button', { name: 'Clear All' })).toBeDisabled();
  }, 30_000);
});

describe('Fee Collection independent additional charges', () => {
  beforeEach(() => {
    mocks.currentYear = { id: 'year-2026', year: 2026, name: '2026-2027' };
    mocks.data = buildForm(false);
    mocks.collect.mockReset();
    mocks.collect.mockReturnValue({ unwrap: async () => ({ studentName: student.name }) });
  });

  it.each(['Cash', 'UPI'])('submits a mixed %s collection only for the selected entries', async (method) => {
    const first = mocks.data.ledger[0];
    Object.assign(first.items[0], { due: 4000, total: 4000 });
    mocks.data.ledger.push({
      ...first,
      month: FeeMonth.July,
      items: [{ ...first.items[0], dueFeeId: 'unselected', installmentLabel: 'Jul 2026' }],
    });
    mocks.data.charges = [{
      ...lateFees[0],
      chargeId: 'annual-day', sourceId: 'annual-day', sourceType: 'Charge',
      name: 'Annual Day Participation', amount: 500, pendingAmount: 500,
    }];
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, June 2026' }));
    const charge = ledger().getByText('Annual Day Participation').closest('tr')!;
    fireEvent.click(within(charge).getByRole('checkbox'));
    if (method === 'UPI') {
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /Payment Method/ }));
      fireEvent.click(await screen.findByRole('option', { name: 'UPI' }));
      await selectReceivingBank();
      fireEvent.change(screen.getByLabelText(/UPI ID/), { target: { value: 'example@bank' } });
      fireEvent.change(screen.getByLabelText(/Transaction ID/), { target: { value: 'UPI431256780912' } });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Collect Payment' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Review payment' }));
    await waitFor(() => expect(mocks.collect).toHaveBeenCalledOnce());
    expect(mocks.collect.mock.calls[0][0]).toMatchObject({
      dueFeePayments: [{ dueFeeId: 'due-0', feeHeadId: 'tuition', amount: 4000 }],
      chargePayments: [{ chargeId: 'annual-day', amount: 500 }],
      lateFeePayments: [],
      payments: [{
        amount: 4500,
        ...(method === 'UPI' && { bankAccountId: 'school-bank', details: { upiTransactionId: 'UPI431256780912' } }),
      }],
    });
  }, 30_000);

  it('filters charges and fee rows uniformly, counts visible entries and shows a filtered empty state in both views', () => {
    mocks.data.ledger[0].items[0].status = 'Overdue';
    render(<FeeCollectComponentForm student={student} />);
    expect(screen.getByText('5 entries')).toBeVisible();
    ['by-fee-head', 'by-month'].forEach(() => {
      fireEvent.change(screen.getByLabelText('Status'), {
        target: { value: String(FeeCollectionStatusType.Overdue) },
      });
      expect(screen.getByText('1 entries')).toBeVisible();
      expect(ledger().getByText('Class 3 Tuition Fee')).toBeVisible();
      expect(ledger().queryAllByText('Additional Charges')[0] ?? null).not.toBeInTheDocument();
      [
        FeeCollectionStatusType.Paid,
        FeeCollectionStatusType.Partial,
        FeeCollectionStatusType.Reversed,
        FeeCollectionStatusType.InReconciliation,
      ].forEach((status) => {
        fireEvent.change(screen.getByLabelText('Status'), { target: { value: String(status) } });
        expect(screen.getByText('0 entries')).toBeVisible();
        expect(screen.getByText('No entries found for selected filters')).toBeVisible();
        expect(ledger().queryAllByText('Additional Charges')[0] ?? null).not.toBeInTheDocument();
      });
      fireEvent.change(screen.getByLabelText('Status'), {
        target: { value: String(FeeCollectionStatusType.Pending) },
      });
      expect(screen.getByText('4 entries')).toBeVisible();
      expect(ledger().getAllByText('Additional Charges')[0]).toBeVisible();
      expect(ledger().queryByText('Class 3 Tuition Fee')).not.toBeInTheDocument();
      lateFees.forEach((charge) => expect(screen.getByText(charge.name)).toBeVisible());
      fireEvent.click(screen.getByText('Switch ledger view'));
    });
  });

  it('All Charges selects unpaid charges across display filters and preserves manually selected hidden charges', async () => {
    mocks.data.ledger[0].items[0].status = FeeCollectionStatusType.Overdue;
    mocks.data.charges = [
      ...lateFees,
      {
        ...lateFees[0],
        chargeId: 'partial-charge',
        sourceId: 'partial-source',
        name: 'Partial late fee',
        paidAmount: 50,
        pendingAmount: 50,
        status: 'Partial',
      },
    ];
    render(<FeeCollectComponentForm student={student} />);
    const firstChargeRow = ledger().getByText(lateFees[0].name).closest('tr')!;
    fireEvent.click(within(firstChargeRow).getByRole('checkbox'));
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: String(FeeCollectionStatusType.Partial) },
    });
    expect(screen.getByText('1 entries')).toBeVisible();
    expect(ledger().queryAllByText('Additional Charges')[0] ?? null).toBeVisible();
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Charges' }));
    await waitFor(() => expect(selectedAllocationCount()).toBe(5));
    await selectReceivingBank();
    fireEvent.click(screen.getByRole('button', { name: 'Collect Payment' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Review payment' }));
    await waitFor(() => expect(mocks.collect).toHaveBeenCalledOnce());
    expect(mocks.collect.mock.calls[0][0].lateFeePayments).toEqual([
      ...lateFees.map((charge) => ({ dueFeeId: charge.sourceId, amount: 100 })),
      { dueFeeId: 'partial-source', amount: 50 },
    ]);
  }, 120_000);

  it.each([
    [FeeCollectionStatusType.Paid, 'Paid'],
    [FeeCollectionStatusType.Partial, 'Partial Pending'],
    [FeeCollectionStatusType.Reversed, 'Reversed'],
    [FeeCollectionStatusType.InReconciliation, 'InReconciliation'],
  ])('shows matching fee and charge rows for status %s', (status, apiLabel) => {
    Object.assign(mocks.data.ledger[0].items[0], {
      status: String(status),
      paid: status === FeeCollectionStatusType.Partial ? 500 : 2000,
      due: status === FeeCollectionStatusType.Partial ? 1500 : 0,
      reconciliationAmount: status === FeeCollectionStatusType.InReconciliation ? 2000 : 0,
    });
    mocks.data.charges = [
      {
        ...lateFees[0],
        status: apiLabel,
        paidAmount: status === FeeCollectionStatusType.Partial ? 50 : 100,
        pendingAmount: status === FeeCollectionStatusType.Partial ? 50 : 0,
        reconciliationAmount: status === FeeCollectionStatusType.InReconciliation ? 100 : 0,
      },
    ];
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: String(status) } });
    expect(screen.getByText('2 entries')).toBeVisible();
    expect(ledger().getAllByText('Additional Charges')[0]).toBeVisible();
    expect(screen.getByText(lateFees[0].name)).toBeVisible();
    expect(ledger().getByText('Class 3 Tuition Fee')).toBeVisible();
  });

  it('filters source late fees by month and fee head without assigning scope to unrelated manual charges', () => {
    mocks.data.charges = [
      ...lateFees,
      {
        ...lateFees[0],
        chargeId: 'manual',
        sourceId: 'manual',
        sourceType: 'Charge',
        name: 'Unscoped manual charge',
      },
    ];
    render(<FeeCollectComponentForm student={student} />);
    expect(screen.getByText('6 entries')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '5-2026' } });
    expect(screen.getByText('2 entries')).toBeVisible();
    expect(ledger().getByText(lateFees[0].name)).toBeVisible();
    expect(screen.queryByText('Unscoped manual charge')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Fee Head'), { target: { value: 'transport' } });
    expect(screen.getByText('0 entries')).toBeVisible();
    expect(screen.getByText('No entries found for selected filters')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: 'All' } });
    fireEvent.change(screen.getByLabelText('Fee Head'), { target: { value: 'All' } });
    expect(screen.getByText('6 entries')).toBeVisible();
    expect(ledger().getByText('Unscoped manual charge')).toBeVisible();
  });

  it('uses fresh fee and charge balances instead of the stale Collections row', () => {
    const view = render(<FeeCollectComponentForm student={student} />);
    expect(outstandingRow().getByText(formatNumber(2400, 'INR'))).toBeVisible();

    mocks.data = buildForm(true);
    view.rerender(<FeeCollectComponentForm student={student} />);
    expect(outstandingRow().getByText(formatNumber(400, 'INR'))).toBeVisible();
    expect(ledger().getAllByText('Additional Charges')[0]).toBeVisible();
    lateFees.forEach((charge) => expect(screen.getByText(charge.name)).toBeVisible());
  });

  it('collects only selected principal and keeps unpaid late fees selectable on reopening', async () => {
    const view = render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(ledger().getByRole('checkbox', { name: 'Select Class 3 Tuition Fee, June 2026' }));
    await selectReceivingBank();
    fireEvent.click(screen.getByRole('button', { name: 'Collect Payment' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Review payment' }));

    await waitFor(() => expect(mocks.collect).toHaveBeenCalledOnce());
    expect(mocks.collect.mock.calls[0][0]).toMatchObject({
      dueFeePayments: [{ dueFeeId: 'due-0', feeHeadId: 'tuition', amount: 2000 }],
      lateFeePayments: [],
      chargePayments: [],
      payments: [{ amount: 2000 }],
    });

    view.unmount();
    mocks.data = buildForm(true);
    render(<FeeCollectComponentForm student={student} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All Charges' }));
    await waitFor(() => {
      lateFees.forEach((charge) => {
        const row = ledger().getByText(charge.name).closest('tr')!;
        expect(within(row).getByRole('checkbox')).toBeChecked();
        expect(within(row).getByRole('checkbox')).toBeEnabled();
      });
    });
    expect(outstandingRow().getByText(formatNumber(400, 'INR'))).toBeVisible();
    await selectReceivingBank();
    fireEvent.click(screen.getByRole('button', { name: 'Collect Payment' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Review payment' }));
    await waitFor(() => expect(mocks.collect).toHaveBeenCalledTimes(2));
    expect(mocks.collect.mock.calls[1][0]).toMatchObject({
      dueFeePayments: [],
      chargePayments: [],
      lateFeePayments: lateFees.map((charge) => ({ dueFeeId: charge.sourceId, amount: 100 })),
      payments: [{ amount: 400 }],
    });
  }, 120_000);
});
