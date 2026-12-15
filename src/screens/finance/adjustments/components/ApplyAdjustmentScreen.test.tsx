import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';

import ApplyAdjustmentScreen from './ApplyAdjustmentScreen';
import { AdjustmentStatusEnum } from '../enums/adjustment.enum';
import { mapDetailToAdjustmentRequest } from '../utils/mapAdjustmentDetail';

import type { FeeAdjustmentDetailDto } from '../types/adjustmentApi.types';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

const detail: FeeAdjustmentDetailDto = {
  id: 'request',
  kind: 0,
  availableActions: ['Approve'],
  voucherNumber: 'ADJ-QA',
  academicYearId: 'year',
  studentId: 'student',
  studentName: 'Test Student',
  requestedByUserId: 'creator',
  adjustmentType: 0,
  adjustmentTypeName: 'Fee adjustment',
  reason: 'Review the saved adjustment',
  status: AdjustmentStatusEnum.Pending,
  statusName: 'Pending',
  requestedAmount: 11996,
  remainingAmount: 11996,
  appliedAmount: 0,
  createdAt: '2026-12-02T00:00:00Z',
  sourceLines: [
    { dueFeeId: 'july', installmentLabel: 'July 2026', month: 7, paidAmount: 7904, adjustableAmount: 2092, requestedAmount: 2000 },
    { dueFeeId: 'august', installmentLabel: 'August 2026', month: 8, paidAmount: 0, adjustableAmount: 9996, requestedAmount: 9996 },
  ].map((line) => ({ ...line, year: 2026, feeHeadId: 'school', feeHeadName: 'School Fees' })),
  targetAllocations: [],
};

const state = vi.hoisted(() => ({ installmentReduction: false }));
const renderTable = vi.hoisted(() => vi.fn((_props: ICustomizableTableProps) => null));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/customizabaleTable', () => ({ default: renderTable }));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: any) => children,
}));
vi.mock('react-redux', () => ({
  useSelector: (select: any) => select({ auth: { user: { sub: 'checker' } } }),
}));
vi.mock('../../hooks/useFinancePermissions', () => ({
  useFinancePermissions: () => ({ canView: true, canAdd: false, canApprove: true }),
}));
vi.mock('src/redux/finance/adjustments/adjustmentApi', () => ({
  useGetFeeAdjustmentQuery: () => ({ currentData: detail }),
}));
vi.mock('../hooks/useApplyAdjustment', () => ({
  useApplyAdjustment: () => ({
    items: [],
    notes: '',
    isInstallmentReduction: state.installmentReduction,
    summary: {
      approvedAdjustmentAmount: 11996,
      totalPendingFees: 9996,
      totalAppliedAmount: 11996,
      remainingAdjustmentBalance: 0,
    },
    selectedLines: state.installmentReduction
      ? detail.sourceLines.map((line) => ({
        ...line,
        installmentId: line.dueFeeId,
        originalPendingAmount: line.adjustableAmount,
        appliedAmount: line.requestedAmount,
        finalPendingAmount: line.adjustableAmount - line.requestedAmount,
      }))
      : [{
      installmentId: 'september',
      dueFeeId: 'september',
      installmentLabel: 'September 2026',
      feeHeadId: 'school',
      feeHeadName: 'School Fees',
      originalPendingAmount: 12996,
      appliedAmount: 11996,
      finalPendingAmount: 1000,
    }],
  }),
}));

it('shows the source and receiving installments for reserved paid credit', () => {
  state.installmentReduction = false;
  renderTable.mockClear();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplyAdjustmentScreen
        adjustment={mapDetailToAdjustmentRequest(detail)}
        approvedBy="Checker"
        onBack={vi.fn()}
        onApplied={vi.fn()}
      />
    </ThemeProvider>
  );

  expect(screen.getByText(/will be applied to 1 destination installment/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Source Fee Lines' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Destination Fee Lines' })).toBeInTheDocument();

  const tables = renderTable.mock.calls.map(([props]) => props);
  const sources = tables.find((props) => props.tableId === 'adjustment-source-lines-table');
  expect(sources?.data).toEqual([
    expect.objectContaining({ installmentLabel: 'July 2026', requestedAmount: 2000 }),
    expect.objectContaining({ installmentLabel: 'August 2026', requestedAmount: 9996 }),
  ]);

  const destinations = tables.find((props) => props.tableId === 'adjustment-allocation-preview');
  expect(destinations?.columns).toContainEqual(
    expect.objectContaining({ id: 'appliedAmount', label: 'Applying now' })
  );
  expect(destinations?.data).toEqual([
    expect.objectContaining({
      installmentLabel: 'September 2026',
      appliedAmount: 11996,
      finalPendingAmount: 1000,
    }),
  ]);
});

it('previews the adjusted installments and remaining balances in one table', () => {
  state.installmentReduction = true;
  renderTable.mockClear();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ApplyAdjustmentScreen
        adjustment={mapDetailToAdjustmentRequest(detail)}
        approvedBy="Checker"
        onBack={vi.fn()}
        onApplied={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.getByRole('heading', { name: 'Adjusted Installments' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Destination Fee Lines' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Source Fee Lines' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Approve adjustment' })).toBeEnabled();
  const [table] = renderTable.mock.calls[0];
  expect(table.data).toEqual([
    expect.objectContaining({ installmentLabel: 'July 2026', appliedAmount: 2000, finalPendingAmount: 92 }),
    expect.objectContaining({ installmentLabel: 'August 2026', appliedAmount: 9996, finalPendingAmount: 0 }),
  ]);
});
