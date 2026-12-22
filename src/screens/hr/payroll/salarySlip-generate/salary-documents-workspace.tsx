'use client';

import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useId, useState } from 'react';
import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { hrPermissions } from 'src/constants/hr-menus';
import { formatNumber } from 'src/utils/formate_number';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { usePopover, CustomPopover } from 'src/components/custom-popover';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import {
  Box,
  Alert,
  Stack,
  Button,
  MenuItem,
  TextField,
  IconButton,
  Typography,
} from '@mui/material';
import {
  useGetPayslipSettingsQuery,
  useGetPayrollRegisterLayoutsQuery,
  useSavePayrollRegisterLayoutMutation,
} from 'src/redux/hr/payslip-api';

import { PayrollRegisterColumns } from './payroll-register-columns';
import { usePayrollMonth } from '../payroll-cycle/use-payroll-month';
import { usePayslipEmployeeSearch } from './use-payslip-employee-search';
import { useHrReportPermissions } from '../../reports/hooks/useHrReportPermissions';
import { HrReportPreviewTable } from '../../reports/components/HrReportPreviewTable';
import {
  useSalaryDocumentPreview,
  type SalaryDocumentRequest,
} from './use-salary-document-preview';
import {
  salaryDocumentFields,
  standardSalaryDocumentColumns,
  mandatorySalaryDocumentColumns,
} from './salary-document-fields';

const statementDefaultColumns = [...mandatorySalaryDocumentColumns, 'status'];
type RegisterLayout = 'school' | 'personal';
const registerColumns = (ids?: string[]) => {
  const supported = new Set<string>(salaryDocumentFields.map(([id]) => id));
  return [
    ...new Set([
      ...mandatorySalaryDocumentColumns,
      ...(ids?.length ? ids : standardSalaryDocumentColumns).filter((id) => supported.has(id)),
    ]),
  ];
};

export default function SalaryDocumentsWorkspace({
  kind,
  active = true,
}: {
  kind: 'statement' | 'register';
  active?: boolean;
}) {
  const permissions = useHrReportPermissions();
  const statement = kind === 'statement';
  const grants = useSelector((state: RootState) => state.auth.permissions);
  const canReadSettings = hasGrantedPermission(
    grants,
    `${hrPermissions.payroll.generateSalarySlip}.View`
  );
  const settings = useGetPayslipSettingsQuery(undefined, { skip: !statement || !canReadSettings });
  const layouts = useGetPayrollRegisterLayoutsQuery(undefined, {
    skip: statement || !permissions.canView || !canReadSettings || !active,
  });
  const [saveLayout] = useSavePayrollRegisterLayoutMutation();
  const [layoutSource, setLayoutSource] = useState<RegisterLayout>();
  const [editedColumns, setEditedColumns] = useState<string[]>();
  const activeLayout = layoutSource ?? (layouts.currentData?.personal ? 'personal' : 'school');
  const visibleRegisterColumns =
    editedColumns ?? registerColumns(layouts.currentData?.[activeLayout]?.columns);
  const [employee, setEmployee] = useState<{ id: string; label: string } | null>(null);
  const [payrollMonth, setPayrollMonth] = usePayrollMonth();
  const [from, setFrom] = useState(payrollMonth.subtract(5, 'month').format('YYYY-MM'));
  const to = payrollMonth.format('YYYY-MM');
  const [columns, setColumns] = useState<string[]>(() =>
    kind === 'statement' ? statementDefaultColumns : standardSalaryDocumentColumns
  );
  const [page, setPage] = useState({ number: 1, size: 25 });
  const [searchTerm, setSearchTerm] = useState('');
  const notesId = useId();
  const {
    open: notesOpen,
    anchorEl: notesAnchor,
    onOpen: openNotes,
    onClose: closeNotes,
  } = usePopover();
  const fetchEmployees = usePayslipEmployeeSearch();
  const title = statement ? 'Employee salary statement' : 'School payroll register';
  const ready = permissions.canView && !!to && (!statement || (!!employee && !!from && from <= to));
  const request: SalaryDocumentRequest = {
    reportType: title,
    dataSource: statement ? 'payroll_statement' : 'payroll_register',
    columns: statement
      ? [...new Set([...mandatorySalaryDocumentColumns, ...columns])]
      : visibleRegisterColumns,
    page: page.number,
    pageSize: page.size,
    filters: {
      employeeIds: statement && employee ? [employee.id] : undefined,
      includeDrafts: false,
      month: statement ? undefined : to,
      fromDate: statement ? `${from}-01` : undefined,
      toDate: statement ? `${to}-01` : undefined,
    },
  };
  const exportTable = useHrTableExport('hr-salary-documents', request);
  const { previewView, hasTableCriteria, error, clearHiddenColumnCriteria } =
    useSalaryDocumentPreview({
      request,
      active,
      ready,
      closeNotes,
      resetPage: () => setPage((current) => ({ ...current, number: 1 })),
    });
  const editRegisterColumns = (selectedIds: string[]) => {
    clearHiddenColumnCriteria(selectedIds);
    setEditedColumns(selectedIds);
  };
  const applyRegisterLayout = (source: RegisterLayout) => {
    clearHiddenColumnCriteria(registerColumns(layouts.currentData?.[source]?.columns));
    setLayoutSource(source);
    setEditedColumns(undefined);
  };
  const saveRegisterLayout = async (target: RegisterLayout) => {
    try {
      await saveLayout({
        target,
        layout: {
          columns: visibleRegisterColumns,
          concurrencyStamp: layouts.currentData?.[target]?.concurrencyStamp,
        },
      }).unwrap();
    } catch (saveError) {
      await layouts.refetch();
      throw saveError;
    }
    setLayoutSource(target);
    setEditedColumns(undefined);
  };
  const result = previewView.data;
  const preview =
    !statement && result
      ? {
          ...result,
          columns: (result.columns ?? []).filter((column) =>
            visibleRegisterColumns.includes(column.id)
          ),
        }
      : result;
  const finalizedCoverage =
    !statement &&
    preview?.queryWarnings?.find((warning) => /^\d+ of \d+ staff finalized /.test(warning));
  const loading = previewView.isLoading;
  const preset = settings.data?.presentation?.statementColumns;
  const columnControl = (
    <TextField
      select
      label="Document columns"
      size="small"
      value={columns}
      SelectProps={{
        multiple: true,
        renderValue: (selected) => `${(selected as string[]).length} columns selected`,
      }}
      onChange={(event) =>
        setColumns(
          typeof event.target.value === 'string'
            ? event.target.value.split(',')
            : event.target.value
        )
      }
      helperText={
        statement ? 'Identity, totals, and all nonzero deductions always appear.' : undefined
      }
    >
      {salaryDocumentFields.map(([id, label]) => (
        <MenuItem key={id} value={id} disabled={mandatorySalaryDocumentColumns.includes(id)}>
          {label}
        </MenuItem>
      ))}
    </TextField>
  );
  const presetButton = (
    <Button
      size="small"
      onClick={() =>
        setColumns([
          ...new Set([
            ...mandatorySalaryDocumentColumns,
            ...(preset?.length
              ? preset
              : statement
                ? statementDefaultColumns
                : standardSalaryDocumentColumns),
          ]),
        ])
      }
    >
      Use school column preset
    </Button>
  );
  if (!permissions.canView)
    return (
      <HrNotice role="alert" severity="info">
        HR Reports View permission is required to preview salary documents.
      </HrNotice>
    );
  const refreshButton = (
    <Button
      size="small"
      variant="outlined"
      startIcon={<Iconify icon="mdi:refresh" width={18} />}
      disabled={!ready || loading}
      onClick={() => previewView.refetch()}
    >
      Refresh preview
    </Button>
  );
  const controls = statement ? (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'minmax(0, 2fr) repeat(2, minmax(0, 1fr))',
            lg: 'minmax(230px, 360px) repeat(2, minmax(150px, 205px))',
          },
        }}
      >
        <PaginatedSearchSelect
          id="salary-statement-staff"
          label="Staff member"
          value={employee}
          size="small"
          minChars={2}
          debounceMs={400}
          fetchOptions={fetchEmployees}
          filterOptions={(options) => options}
          onChange={(_, value) => {
            setEmployee(value);
            setPage({ ...page, number: 1 });
          }}
          getOptionLabel={(option: { label: string }) => option.label}
          isOptionEqualToValue={(option, value) => option.id === value.id}
        />
        <TextField
          label="From month"
          type="month"
          size="small"
          value={from}
          onChange={(event) => {
            setFrom(event.target.value);
            setPage({ ...page, number: 1 });
          }}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="To month"
          type="month"
          size="small"
          value={to}
          onChange={(event) => {
            setPayrollMonth(dayjs(`${event.target.value}-01`));
            setPage({ ...page, number: 1 });
          }}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Box>
      {from > to && (
        <Alert severity="warning">The end month must be on or after the start month.</Alert>
      )}

      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={1}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', lg: 'center' }}
      >
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            aria-label="Quick pay periods"
          >
            {[3, 6, 12].map((months) => (
              <Button
                key={months}
                size="small"
                variant="outlined"
                onClick={() => {
                  setFrom(
                    dayjs(`${to}-01`)
                      .subtract(months - 1, 'month')
                      .format('YYYY-MM')
                  );
                  setPage({ ...page, number: 1 });
                }}
              >
                Last {months} months
              </Button>
            ))}
          </Stack>
          <Box
            component="details"
            sx={{
              '& > summary': {
                cursor: 'pointer',
                typography: 'body2',
                fontWeight: 600,
                py: 0.75,
              },
            }}
          >
            <Box component="summary">Document options</Box>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              alignItems={{ sm: 'flex-start' }}
              sx={{ pt: 1 }}
            >
              {columnControl}
              {presetButton}
            </Stack>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent="flex-end">
          {refreshButton}
        </Stack>
      </Stack>
    </Stack>
  ) : (
    <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap spacing={1}>
      <DatePicker
        label="Payroll month"
        views={['year', 'month']}
        openTo="month"
        closeOnSelect
        format="MMMM YYYY"
        value={payrollMonth}
        onChange={(value) => {
          if (!value?.isValid()) return;
          setPayrollMonth(value);
          setPage((current) => ({ ...current, number: 1 }));
        }}
        slotProps={{ textField: { size: 'small' } }}
        sx={{ width: { xs: '100%', sm: 220 } }}
      />
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="flex-end"
        flexWrap="wrap"
        useFlexGap
        spacing={1}
        sx={{ ml: 'auto' }}
      >
        {refreshButton}
      </Stack>
    </Stack>
  );
  return (
    <Stack sx={{ minWidth: 0, flex: 1, minHeight: { xs: 460, sm: 0 } }}>
      <HrReportPreviewTable
        operationalProps={{
          ...previewView.tableProps,
          tableId: statement ? 'hr-employee-statement' : 'hr-school-payroll-register',
          columnsControl: !statement && (
            <PayrollRegisterColumns
              columns={visibleRegisterColumns}
              source={activeLayout}
              modified={Boolean(editedColumns)}
              layouts={layouts.currentData}
              loadFailed={layouts.isError}
              onChange={editRegisterColumns}
              onApply={applyRegisterLayout}
              onSave={saveRegisterLayout}
              onRetry={() => layouts.refetch()}
            />
          ),
          headerContent: (
            <Stack spacing={1.5}>
              {controls}
              {finalizedCoverage && (
                <Typography variant="body2" color="text.secondary">
                  {finalizedCoverage}
                </Typography>
              )}
              {preview?.totals && preview.rows.length > 0 && (
                <Stack
                  direction="row"
                  useFlexGap
                  flexWrap="wrap"
                  spacing={1.5}
                  alignItems="baseline"
                >
                  <Typography variant="subtitle2">
                    {statement
                      ? hasTableCriteria
                        ? 'Displayed row totals'
                        : 'Period totals'
                      : 'Included finalized payroll totals'}
                  </Typography>
                  {(['totalEarnings', 'totalDeduction', 'netPay'] as const).map((field) => (
                    <Typography key={field} variant="body2" color="text.secondary">
                      {salaryDocumentFields.find(([id]) => id === field)?.[1]}{' '}
                      <Box component="strong" sx={{ color: 'text.primary' }}>
                        {preview.totals?.[field] == null
                          ? 'Unavailable'
                          : formatNumber(preview.totals[field], 'INR', { fractionDigits: 2 })}
                      </Box>
                    </Typography>
                  ))}
                </Stack>
              )}
            </Stack>
          ),
          exportDisabled:
            !ready || loading || (!statement && layouts.isLoading) || !preview?.totalCount,
          searchTerm,
          onSearchInputChange: setSearchTerm,
          onClearCriteria: () => {
            setSearchTerm('');
            previewView.resetCriteria();
          },
          searchFieldProps: {
            placeholder: statement ? 'Search statement' : 'Search staff or payroll details',
            disabled: !ready,
          },
          error: error ? { data: { detail: error } } : undefined,
          onRetry: previewView.refetch,
        }}
        onExport={exportTable}
        preview={preview}
        headerAction={
          preview?.queryWarnings?.length ? (
            <>
              <Button
                size="small"
                color="inherit"
                startIcon={<Iconify icon="mdi:information-outline" width={16} />}
                aria-expanded={notesOpen}
                aria-haspopup="dialog"
                aria-controls={notesOpen ? notesId : undefined}
                onClick={openNotes}
              >
                Report notes ({preview.queryWarnings.length})
              </Button>
              <CustomPopover
                open={notesOpen}
                anchorEl={notesAnchor}
                onClose={closeNotes}
                slotProps={{
                  arrow: { placement: 'top-left' },
                  paper: {
                    id: notesId,
                    role: 'dialog',
                    'aria-label': 'Report notes',
                    sx: { width: 360, maxWidth: 'calc(100vw - 32px)' },
                  },
                }}
              >
                <Stack spacing={1} sx={{ p: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="subtitle2">Report notes</Typography>
                    <IconButton size="small" aria-label="Close report notes" onClick={closeNotes}>
                      <Iconify icon="mdi:close" width={18} />
                    </IconButton>
                  </Stack>
                  {preview.queryWarnings.map((warning) => (
                    <Typography key={warning} variant="body2" color="text.secondary">
                      {warning}
                    </Typography>
                  ))}
                </Stack>
              </CustomPopover>
            </>
          ) : undefined
        }
        reportName={title}
        sourceLabel={
          statement && employee && ready
            ? `${employee.label} · ${dayjs(`${from}-01`).format('MMM YYYY')} to ${payrollMonth.format('MMM YYYY')}`
            : 'issued payroll'
        }
        emptyMessage={
          statement && !ready
            ? 'Choose a staff member and a valid pay period to preview a statement.'
            : 'No issued payroll was found for this selection.'
        }
        isLoading={loading}
        onPageChange={(number, size) => setPage({ number, size })}
      />
    </Stack>
  );
}
