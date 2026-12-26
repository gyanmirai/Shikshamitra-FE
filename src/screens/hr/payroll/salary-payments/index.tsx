'use client';

import type { RootState } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';

import { useSelector } from 'react-redux';
import { useMemo, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { hrPermissions } from 'src/constants/hr-menus';
import { CustomTabs } from 'src/components/custom-tabs';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Tab, Stack, Button, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import { useGetSalaryPaymentsQuery } from 'src/redux/hr/salary-payments-api';
import { matchesTableRowFilters } from 'src/components/customizabaleTable/hooks/table-row-filter';

import { BankSheetDialog } from './bank-sheet-dialog';
import { salaryPaymentLimit } from './salary-payment-labels';
import { RecordPaymentsDialog } from './record-payments-dialog';
import { usePayrollMonth } from '../payroll-cycle/use-payroll-month';
import { buildSelectionColumn, buildSalaryPaymentColumns } from './salary-payment-columns';

const none: ReadonlySet<string> = new Set();

export default function SalaryPaymentsWorkspace({ onBack }: { onBack: () => void }) {
  const [month, setMonth] = usePayrollMonth();
  const monthYear = month.format('YYYY-MM');
  const monthLabel = month.format('MMMM YYYY');
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canRecord = hasGrantedPermission(
    permissions,
    `${hrPermissions.payroll.generateSalarySlip}.Add`
  );
  // The sheet shows full account numbers, so it needs the same access as a staff bank record.
  const canPrepareSheet =
    canRecord &&
    hasGrantedPermission(permissions, hrPermissions.payroll.payrollStructureActions.add) &&
    hasGrantedPermission(permissions, `${hrPermissions.employee.list}.Edit`);

  const [tab, setTab] = useState<'unpaid' | 'paid'>('unpaid');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<IParams['filters']>([]);
  const [dialog, setDialog] = useState<'sheet' | 'record' | null>(null);
  const [selection, setSelection] = useState({ month: monthYear, ids: none });
  const payments = useGetSalaryPaymentsQuery(monthYear, {
    refetchOnMountOrArgChange: 15,
    refetchOnFocus: true,
  });
  const items = payments.isError ? undefined : payments.currentData?.items;
  const unpaid = useMemo(() => items?.filter((row) => !row.isPaid) ?? [], [items]);
  const paid = useMemo(() => items?.filter((row) => row.isPaid) ?? [], [items]);
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = tab === 'paid' ? paid : unpaid;
    return term
      ? list.filter((row) =>
          `${row.employeeName} ${row.employeeCode ?? ''}`.toLowerCase().includes(term)
        )
      : list;
  }, [paid, search, tab, unpaid]);

  const selected = selection.month === monthYear ? selection.ids : none;
  const chosen = useMemo(
    () => unpaid.filter((row) => selected.has(row.documentId)),
    [selected, unpaid]
  );
  const sheetRows = chosen.filter((row) => !row.sheetIssue);
  const recordRows = chosen.filter((row) => !row.correctionPending && !row.isOwnPayslip);
  const canSelect = canRecord && tab === 'unpaid';
  const dataColumns = useMemo(() => buildSalaryPaymentColumns(tab === 'paid'), [tab]);
  const columns = useMemo(() => {
    if (!canSelect) return dataColumns;
    const selectionColumn = buildSelectionColumn({
      rows: rows.filter((row) => matchesTableRowFilters(row, filters, dataColumns)),
      selected,
      onChange: (ids, checked) =>
        setSelection((current) => {
          const next = new Set(current.month === monthYear ? current.ids : none);
          ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
          return { month: monthYear, ids: next };
        }),
    });
    return [selectionColumn, ...dataColumns];
  }, [canSelect, dataColumns, filters, monthYear, rows, selected]);
  const overLimit = chosen.length > salaryPaymentLimit;
  const actionsBlocked = overLimit || payments.isFetching;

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
      {overLimit && (
        <HrNotice severity="warning" sx={{ flexShrink: 0 }}>
          Select up to {salaryPaymentLimit} staff at a time.
        </HrNotice>
      )}
      <CustomizableTable
        key={tab}
        tableId={`hr-salary-payments-${tab}`}
        tableTitle={tab === 'paid' ? 'Paid salaries' : 'Unpaid salaries'}
        exportContext={[monthLabel]}
        headerContent={
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            alignItems={{ md: 'center' }}
            justifyContent="space-between"
            gap={1}
            sx={{ px: 2, pt: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}
          >
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} gap={1}>
              <DatePicker
                label="Pay period"
                value={month}
                views={['month', 'year']}
                onChange={setMonth}
                slotProps={{ textField: { size: 'small' } }}
                sx={{ width: { xs: '100%', sm: 210 } }}
              />
              <CustomTabs
                density="compact"
                value={tab}
                onChange={(_, value: 'unpaid' | 'paid') => {
                  setTab(value);
                  setFilters([]);
                }}
                aria-label="Payment status"
              >
                <Tab value="unpaid" label={`Unpaid (${unpaid.length})`} />
                <Tab value="paid" label={`Paid (${paid.length})`} />
              </CustomTabs>
            </Stack>
            {canSelect && (
              <Stack direction="row" flexWrap="wrap" gap={1} sx={{ flexShrink: 0 }}>
                {canPrepareSheet && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Iconify icon={GlobalIcons.download} />}
                    disabled={actionsBlocked || !sheetRows.length}
                    onClick={() => setDialog('sheet')}
                  >
                    Download bank sheet ({sheetRows.length})
                  </Button>
                )}
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Iconify icon={GlobalIcons.paymentSummary} />}
                  disabled={actionsBlocked || !recordRows.length}
                  onClick={() => setDialog('record')}
                >
                  Record payments ({recordRows.length})
                </Button>
              </Stack>
            )}
          </Stack>
        }
        columns={columns}
        data={rows}
        getRowKey={(row) => row.documentId}
        isLoading={payments.isFetching && !payments.currentData}
        isRefreshing={payments.isFetching && Boolean(payments.currentData)}
        refreshIndicator="none"
        error={payments.error}
        onRetry={payments.refetch}
        noDataText={
          tab === 'paid'
            ? `No payments recorded for ${monthLabel}.`
            : paid.length
              ? `Every issued payslip for ${monthLabel} is recorded as paid.`
              : `No issued payslips for ${monthLabel}. Lock payroll first.`
        }
        externalFiltersActive={Boolean(search.trim())}
        onFiltersChange={setFilters}
        serverSideSearch
        searchTerm={search}
        onSearchInputChange={setSearch}
        searchFieldProps={{
          placeholder: 'Search staff name or code',
          inputProps: { maxLength: 100 },
        }}
        defaultRowsPerPage={25}
        rowsPerPageOptions={[10, 25, 50, 100]}
        showExport
        exportScope="all"
        showFullScreen={false}
        wrapperProps={{ sx: { minWidth: 0, minHeight: 0, flex: 1, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
      />
      {dialog === 'sheet' && (
        <BankSheetDialog
          monthYear={monthYear}
          monthLabel={monthLabel}
          rows={sheetRows}
          leftOutCount={chosen.length - sheetRows.length}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'record' && (
        <RecordPaymentsDialog
          monthYear={monthYear}
          monthLabel={monthLabel}
          rows={recordRows}
          leftOutCount={chosen.length - recordRows.length}
          onRecorded={() => setSelection({ month: monthYear, ids: none })}
          onClose={() => setDialog(null)}
        />
      )}
    </Stack>
  );
}
