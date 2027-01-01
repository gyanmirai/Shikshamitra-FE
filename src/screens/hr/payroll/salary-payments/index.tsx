'use client';

import type { RootState } from 'src/redux/store';
import type { SalaryPayment } from 'src/redux/hr/salary-payments-api';

import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import { useMemo, useState, useEffect } from 'react';
import { Stack, Button, Typography } from '@mui/material';
import { useHRAccessKey } from 'src/hooks/use-hr-access-key';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import CustomizableTable from 'src/screens/hr/components/hr-table';

import { usePaymentPage } from './use-payment-page';
import { BankSheetDialog } from './bank-sheet-dialog';
import { usePaymentSelection } from './use-payment-selection';
import { RecordPaymentsDialog } from './record-payments-dialog';
import { PaymentExceptionDialog } from './payment-exception-dialog';
import { emptyPayments, PaymentControls } from './payment-controls';
import { usePayrollMonth } from '../payroll-cycle/use-payroll-month';
import { buildSelectionColumn, buildSalaryPaymentColumns } from './salary-payment-columns';
import { type PaymentAccess, salaryPaymentAccess, paymentReviewAction } from './payment-access';

const titles = { unpaid: 'Unpaid salaries', paid: 'Paid salaries', review: 'Payment exceptions' };

export default function SalaryPaymentsWorkspace({ onBack }: { onBack: () => void }) {
  const period = usePayrollMonth();
  const scopeKey = useHRAccessKey();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const access = useMemo(() => salaryPaymentAccess(permissions), [permissions]);
  if (!access.canView) return <HrNotice>You need permission to view payslips.</HrNotice>;
  return (
    <PaymentPeriod
      key={`${scopeKey}-${period[0].format('YYYY-MM')}`}
      {...{ period, scopeKey, access, onBack }}
    />
  );
}

type PeriodProps = {
  period: ReturnType<typeof usePayrollMonth>;
  scopeKey: string;
  access: PaymentAccess;
  onBack: () => void;
};
function PaymentPeriod({ period, scopeKey, ...props }: PeriodProps) {
  const page = usePaymentPage(period[0].format('YYYY-MM'), scopeKey);
  const { error, onRetry, isLoading } = page.table;
  const denied = error && 'status' in error && (error.status === 401 || error.status === 403);
  const [accessLost, setAccessLost] = useState(false);
  useEffect(() => {
    if (denied) setAccessLost(true);
    else if (!page.waiting) setAccessLost(false);
  }, [denied, page.waiting]);
  if (denied || accessLost || page.invalid)
    return (
      <HrNotice
        severity="warning"
        action={
          <Button size="small" disabled={isLoading} onClick={() => onRetry()}>
            Retry
          </Button>
        }
      >
        {denied || accessLost
          ? 'Access to salary payments must be verified again.'
          : 'Payment status could not be verified. Refresh the list before continuing.'}
      </HrNotice>
    );
  return <PaymentTable {...props} period={period} page={page} />;
}

function PaymentTable({
  period,
  access,
  onBack,
  page,
}: Omit<PeriodProps, 'scopeKey'> & { page: ReturnType<typeof usePaymentPage> }) {
  const monthYear = period[0].format('YYYY-MM');
  const monthLabel = period[0].format('MMMM YYYY');
  const { tab, rows, table } = page;
  const [review, setReview] = useState<SalaryPayment | null>(null);
  const batch = usePaymentSelection(page);
  const columns = buildSalaryPaymentColumns(tab, access, setReview);
  if (access.canRecord && tab === 'unpaid') columns.unshift(buildSelectionColumn(batch.column));
  const current = review && rows.find((row) => row.documentId === review.documentId);
  const mode = review && paymentReviewAction(review, access);
  const reviewCurrent =
    current &&
    paymentReviewAction(current, access) === mode &&
    current.isPaid === review?.isPaid &&
    current.paymentException?.id === review?.paymentException?.id;
  return (
    <Stack spacing={1} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
      <Stack
        direction="row"
        alignItems="center"
        flexWrap="wrap"
        gap={1}
        sx={{ px: 1, flexShrink: 0 }}
      >
        <Button
          size="small"
          color="inherit"
          startIcon={<Iconify icon="mdi:arrow-left" />}
          onClick={onBack}
        >
          Back to payslips
        </Button>
        <Typography component="h2" variant="subtitle1">
          Salary Payments
        </Typography>
      </Stack>
      {batch.notice && tab === 'unpaid' && (
        <HrNotice severity="warning" sx={{ flexShrink: 0 }}>
          {batch.notice}
        </HrNotice>
      )}
      <CustomizableTable
        key={tab}
        tableId={`hr-salary-payments-${tab}`}
        tableTitle={titles[tab]}
        exportContext={[monthLabel]}
        headerContent={<PaymentControls {...{ period, page, batch, access }} />}
        columns={columns}
        data={rows}
        getRowKey={(row) => row.documentId}
        {...table}
        refreshIndicator="none"
        noDataText={emptyPayments(page, monthLabel)}
        externalFiltersActive={Boolean(table.searchTerm.trim())}
        searchFieldProps={{
          placeholder: 'Search staff name or code',
          inputProps: { maxLength: 100 },
        }}
        showExport
        exportScope="all"
        showFullScreen
        wrapperProps={{ sx: { minWidth: 0, minHeight: 0, flex: 1, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
      />
      {review && mode && (
        <PaymentExceptionDialog
          row={review}
          monthLabel={monthLabel}
          mode={mode}
          current={Boolean(reviewCurrent)}
          onClose={() => setReview(null)}
        />
      )}
      {access.canPrepareSheet && batch.dialog === 'sheet' && (
        <BankSheetDialog
          monthYear={monthYear}
          monthLabel={monthLabel}
          rows={batch.sheetRows}
          leftOutCount={batch.count - batch.sheetRows.length}
          onRefresh={batch.refresh}
          onClose={batch.close}
        />
      )}
      {access.canRecord && batch.dialog === 'record' && (
        <RecordPaymentsDialog
          monthYear={monthYear}
          monthLabel={monthLabel}
          rows={batch.recordRows}
          leftOutCount={batch.count - batch.recordRows.length}
          onRecorded={batch.clear}
          onClose={batch.close}
        />
      )}
    </Stack>
  );
}
