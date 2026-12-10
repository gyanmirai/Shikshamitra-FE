import type { ReactNode } from 'react';
import type { AssignmentPreview } from 'src/redux/finance/studentFeeAssignment';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import CustomTooltip from 'src/components/custom-tooltip';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, IconButton, Typography } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField } from 'src/screens/finance/components/detail-view';

export type AssignmentFeeQuote = Pick<
  AssignmentPreview,
  'currency' | 'fullYearTotal' | 'proratedTotal'
> &
  Partial<Pick<AssignmentPreview, 'heads' | 'lines'>> & { isPartial?: boolean };

export function AssignmentFeeTotals({
  quote,
  pending,
  showTotal = true,
}: {
  quote?: AssignmentFeeQuote;
  pending?: boolean;
  showTotal?: boolean;
}) {
  if (!showTotal && quote?.fullYearTotal == null) return null;
  const money = (value: number) => formatNumber(value, quote?.currency ?? 'INR');
  return (
    <Box aria-live="polite" sx={{ py: 1.5, borderTop: 1, borderColor: 'divider' }}>
      <DetailGrid desktopColumns={2}>
        {quote?.fullYearTotal != null && (
          <DetailField label="Full-year fees" value={money(quote.fullYearTotal)} />
        )}
        {showTotal && (
          <DetailField
            label="Total fees"
            value={
              quote?.isPartial
                ? 'Enter remaining fee amounts'
                : quote
                  ? money(quote.proratedTotal)
                  : pending
                    ? 'Calculating…'
                    : 'Not calculated'
            }
          />
        )}
      </DetailGrid>
    </Box>
  );
}

export function AssignmentFeeInstallments({
  feeHeadId,
  quote,
  renderAmounts,
}: {
  feeHeadId: string;
  quote?: AssignmentFeeQuote;
  renderAmounts?: (amounts: {
    monthlyRate?: string;
    assignedAmount?: string;
    breakdown?: ReactNode;
  }) => ReactNode;
}) {
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const head = quote?.heads?.find((item) => item.feeHeadId === feeHeadId && item.included);
  if (!head || !quote || (quote.isPartial && head.effectiveAmount == null)) {
    return renderAmounts?.({}) ?? null;
  }
  const lines = quote.lines?.filter((line) => line.feeHeadId === feeHeadId) ?? [];
  const money = (value: number) => formatNumber(value, quote.currency);
  const isMonthly =
    !head.isOneTime &&
    lines.length > 0 &&
    lines.every(
      (line) =>
        line.coverageStartDate &&
        line.coverageEndDate &&
        line.coverageStartDate.slice(0, 7) === line.coverageEndDate.slice(0, 7)
    ) &&
    new Set(lines.map((line) => line.coverageStartDate?.slice(0, 7))).size === lines.length;
  const monthlyAmounts =
    head.amountBasis !== 'MonthlyRate' && isMonthly ? lines.map((line) => line.proratedAmount) : [];
  const lowestMonthlyAmount = Math.min(...monthlyAmounts);
  const highestMonthlyAmount = Math.max(...monthlyAmounts);
  const monthlyRate = !monthlyAmounts.length
    ? undefined
    : lowestMonthlyAmount === highestMonthlyAmount
      ? money(lowestMonthlyAmount)
      : `${money(lowestMonthlyAmount)}–${money(highestMonthlyAmount)}`;
  const assignedAmount = money(head.obligation);
  const breakdownType = isMonthly ? 'Monthly' : 'Installment';
  const breakdownTitle = `${breakdownType} breakdown for ${head.feeHeadName}`;
  const viewLabel = `View ${breakdownType.toLowerCase()} breakdown for ${head.feeHeadName}`;
  const breakdown = lines.length > 0 && (
    <>
      <CustomTooltip title={viewLabel}>
        <IconButton
          type="button"
          size="small"
          aria-label={viewLabel}
          aria-haspopup="dialog"
          onClick={() => setBreakdownOpen(true)}
          sx={{ minWidth: 28, minHeight: 28 }}
        >
          <Iconify icon={GlobalIcons.eye} width={14} />
        </IconButton>
      </CustomTooltip>
      {breakdownOpen && (
        <CustomDialog
          open
          title={breakdownTitle}
          titleInfo="Review the assigned charges and due dates for this fee head."
          handleClose={() => setBreakdownOpen(false)}
          hasForm={false}
          guardUnsavedChanges={false}
          maxWidth="sm"
        >
          <DialogScrollContent>
            <Stack spacing={2}>
              <DetailField label="Assigned amount" value={assignedAmount} />
              <CustomizableTable
                variant="embedded"
                tableId={`assignment-fee-breakdown-${feeHeadId}`}
                tableTitle={isMonthly ? 'Monthly charges' : 'Assigned installments'}
                columns={[
                  { id: 'period', label: isMonthly ? 'Month' : 'Installment', rowHeader: true },
                  { id: 'dueDate', label: 'Due date' },
                  { id: 'amount', label: 'Amount', align: 'right' },
                ]}
                data={lines.map((line) => ({
                  _id: line.dueFeeId ?? line.sequence,
                  period: isMonthly
                    ? fDate(line.coverageStartDate?.slice(0, 10), 'MMM YYYY')
                    : line.installmentLabel,
                  dueDate: line.dueDate ? fDate(line.dueDate.slice(0, 10), 'DD MMM YYYY') : '—',
                  amount: money(line.proratedAmount),
                }))}
                showToolbar={false}
                isSearch={false}
                isFilter={false}
                isPagination={false}
                isShowedDense={false}
                tableContainerProps={{ sx: { height: 'auto' } }}
              />
            </Stack>
          </DialogScrollContent>
        </CustomDialog>
      )}
    </>
  );
  if (renderAmounts) return renderAmounts({ monthlyRate, assignedAmount, breakdown });

  return (
    <Stack spacing={0.5} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {monthlyRate && <Typography variant="caption">{monthlyRate} / month</Typography>}
      <Stack direction="row" spacing={0.5} alignItems="center" justifyContent={{ sm: 'flex-end' }}>
        <Typography variant="body2" fontWeight="fontWeightMedium">
          {assignedAmount} assigned
        </Typography>
        {breakdown}
      </Stack>
    </Stack>
  );
}
