import type { DateRange } from 'src/components/custom-date-range-picker';
import type {
  CommunicationReportFormat,
  CommunicationReportOption,
  CommunicationReportOptions,
  CommunicationReportPreview,
  CommunicationReportFilters,
} from 'src/redux/communication/communicationReportsApi';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { mixed, object } from 'yup';
import { useRef, useState } from 'react';
import { toDateOnly } from 'src/utils/date-only';
import ShakingTextField from 'src/components/shaking-text-field';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { Box, Alert, Paper, Stack, Button, MenuItem, TextField, Typography, TablePagination } from '@mui/material';
import { CurriculumReportPreviewTable } from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewTable';
import {
  useQueueCommunicationReportMutation,
  usePreviewCommunicationReportMutation,
} from 'src/redux/communication/communicationReportsApi';

const pageSize = 25;
const announcementStatuses = ['Draft', 'Scheduled', 'Sending', 'Delivered', 'Completed', 'Failed', 'Deleted'];
const scheduleStatuses = ['Scheduled', 'Ongoing', 'Completed', 'Cancelled'];
const dateBases = [
  ['published', 'Published date'],
  ['created', 'Created date'],
  ['scheduled', 'Scheduled date'],
  ['due', 'Due date'],
];

type Form = {
  search: string;
  status: string;
  dateBasis: string;
  dateRange: DateRange;
};

type Props = {
  report: CommunicationReportOption;
  options: CommunicationReportOptions;
  onQueued: () => void;
};

export function CommunicationReportBuilder({ report, options, onQueued }: Props) {
  const [format, setFormat] = useState<CommunicationReportFormat>('excel');
  const [inputError, setInputError] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<CommunicationReportPreview>();
  const [preview, previewState] = usePreviewCommunicationReportMutation();
  const [queue, queueState] = useQueueCommunicationReportMutation();
  const inFlight = useRef(false);
  const revision = useRef(0);
  const minDate = dayjs(options.startDate);
  const maxDate = dayjs(options.endDate);
  const groups = report.category === 'Group Management';
  const announcement = report.category === 'Announcements';
  const busy = previewState.isLoading || queueState.isLoading;

  const form = useFormik<Form>({
    initialValues: { search: '', status: '', dateBasis: 'published', dateRange: [minDate, maxDate] },
    validationSchema: object({
      dateRange: mixed<DateRange>().defined().test('academic-year-range', (range, context) => {
        if (groups) return true;
        const [start, end] = range;
        if (!start?.isValid() || !end?.isValid()) return context.createError({ message: 'Enter both dates.' });
        if (end.isBefore(start, 'day')) return context.createError({ message: 'End date must be on or after start date.' });
        if (start.isBefore(minDate, 'day') || end.isAfter(maxDate, 'day')) {
          return context.createError({ message: 'Choose dates within the selected academic year.' });
        }
        return true;
      }),
    }),
    onSubmit: async ({ search, status, dateBasis, dateRange }) => {
      const [start, end] = dateRange;
      const filters: CommunicationReportFilters = {
        academicYearId: options.academicYearId,
        search: search.trim() || undefined,
        ...(!groups && {
          fromDate: start ? toDateOnly(start) : undefined,
          toDate: end ? toDateOnly(end) : undefined,
          status: status || undefined,
        }),
        ...(announcement && { dateBasis }),
      };
      if (!inputError) await runPreview(filters, 1);
    },
  });

  function invalidatePreview() {
    revision.current += 1;
    setResult(undefined);
    setError(undefined);
  }

  function update<K extends keyof Form>(field: K, value: Form[K]) {
    invalidatePreview();
    form.setFieldValue(field, value);
  }

  async function runPreview(filters: CommunicationReportFilters, page: number) {
    if (inFlight.current) return;
    inFlight.current = true;
    revision.current += 1;
    const version = revision.current;
    setError(undefined);
    try {
      const data = await preview({ reportType: report.id, filters, format, page, pageSize }).unwrap();
      if (revision.current === version) setResult(data);
    } catch (exception) {
      if (revision.current === version) {
        setResult(undefined);
        setError(parseApiProblemDetail(exception).detail || 'Could not preview this report.');
      }
    } finally {
      inFlight.current = false;
    }
  }

  async function exportReport() {
    if (!result || inputError || inFlight.current) return;
    inFlight.current = true;
    setError(undefined);
    try {
      await queue({ reportType: report.id, filters: result.normalizedFilters, format }).unwrap();
      onQueued();
    } catch (exception) {
      setError(parseApiProblemDetail(exception).detail || 'Could not queue this report.');
    } finally {
      inFlight.current = false;
    }
  }

  const dateError = inputError || form.errors.dateRange;
  const missingDates = !groups && form.values.dateRange.some((date) => !date);

  return (
    <Stack spacing={2} sx={{ p: { xs: 1.5, lg: 2 }, minWidth: 0 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack component="form" onSubmit={form.handleSubmit} spacing={2}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' } }}>
            <TextField label="Academic year" size="small" value={options.academicYear} slotProps={{ input: { readOnly: true } }} />
            <TextField select label="Format" size="small" value={format} disabled={busy}
              onChange={(event) => setFormat(event.target.value as CommunicationReportFormat)}>
              <MenuItem value="excel">Excel</MenuItem>
              <MenuItem value="pdf">PDF</MenuItem>
            </TextField>
            {announcement && (
              <TextField select label="Date basis" size="small" value={form.values.dateBasis} disabled={busy}
                onChange={(event) => update('dateBasis', event.target.value)}>
                {dateBases.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
              </TextField>
            )}
            {!groups && (
              <ShakingTextField error={Boolean(dateError)} sx={{ gridColumn: '1 / -1' }}>
                <CustomDateRangePicker label="Date range" dateFormat="DD/MM/YYYY" allowManualInput
                  value={form.values.dateRange} minDate={minDate} maxDate={maxDate} disabled={busy}
                  error={Boolean(dateError)} helperText={dateError}
                  onInputErrorChange={(value) => {
                    setInputError(value);
                    if (value) invalidatePreview();
                  }}
                  onAccept={() => setInputError(null)}
                  onChange={(range) => update('dateRange', range)}
                />
              </ShakingTextField>
            )}
            {!groups && (
              <TextField select label="Status" size="small" value={form.values.status} disabled={busy}
                slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                onChange={(event) => update('status', event.target.value)}>
                <MenuItem value="">All</MenuItem>
                {(announcement ? announcementStatuses : scheduleStatuses).map((status) => (
                  <MenuItem key={status} value={status}>{status}</MenuItem>
                ))}
              </TextField>
            )}
            <TextField label={groups ? 'Group search' : 'Title search'} size="small" value={form.values.search}
              disabled={busy} slotProps={{ htmlInput: { maxLength: 120 } }}
              onChange={(event) => update('search', event.target.value)} />
          </Box>
          <Stack direction="row" gap={1.5} justifyContent="flex-end" flexWrap="wrap">
            <Button type="submit" variant="outlined" size="small" loading={previewState.isLoading}
              disabled={busy || missingDates || Boolean(dateError)}>Preview</Button>
            <Button type="button" variant="contained" size="small" loading={queueState.isLoading}
              disabled={!result || busy || Boolean(dateError)} onClick={() => { exportReport(); }}>
              Queue export
            </Button>
          </Stack>
        </Stack>
      </Paper>
      {error && <Alert severity="error">{error}</Alert>}
      {(result || previewState.isLoading) && (
        <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', minHeight: 180, overflow: 'hidden' }}>
          <Stack sx={{ p: 1.5 }} spacing={0.5}>
            <Typography variant="subtitle2">Report preview</Typography>
            <Typography variant="caption" color="text.secondary">
              {[result?.academicYear, ...(result?.appliedFilters ?? [])].filter(Boolean).join(' · ')}
            </Typography>
          </Stack>
          <CurriculumReportPreviewTable
            columns={(result?.columns ?? []).map((column) => ({
              ...column, align: column.kind === 'number' ? 'right' : 'left',
            }))}
            rows={result?.rows ?? []} rowsPerPage={5} isLoading={previewState.isLoading} label={report.label}
          />
          {result && (
            <TablePagination component="div" count={result.totalCount} page={result.page - 1} rowsPerPage={result.pageSize}
              rowsPerPageOptions={[]} disabled={busy}
              onPageChange={(_, page) => { runPreview(result.normalizedFilters, page + 1); }}
            />
          )}
        </Paper>
      )}
    </Stack>
  );
}
