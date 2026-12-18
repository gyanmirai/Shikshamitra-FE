import type { FormikProps } from 'formik';
import type { AcademicYear } from 'src/types/school';
import type {
  TransportReportOptions,
  TransportReportRequest,
  TransportReportDefinition,
} from 'src/redux/transport/report-workspace-api';

import dayjs from 'dayjs';
import { useRef } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Box, Stack, Button, Typography } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';
import {
  ReportConfigurationBody,
  ReportConfigurationFooter,
} from 'src/components/common-report/ReportConfigurationLayout';

import {
  selectLabel,
  exportInput,
  filterFields,
  isReportDate,
  isFilterField,
  allFilterValue,
  type FilterField,
  type ReportErrors,
} from './report-model';

const dateFields = ['from', 'to', 'asOf'] as const;
type DateField = (typeof dateFields)[number];
type SelectField = Exclude<FilterField, DateField>;
const isDateField = (field: FilterField): field is DateField =>
  dateFields.some((date) => date === field);

const fieldsSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 2,
};

type Choice = { value: string | number; label: string };

function choicesFor(
  field: SelectField,
  definition: TransportReportDefinition,
  catalog: TransportReportOptions,
  request: TransportReportRequest
): Choice[] {
  if (field === 'status' && definition.statuses) {
    return definition.statuses.map((value) => ({ value, label: selectLabel(value) }));
  }
  if (field === 'direction') {
    const directions = definition.directions ?? ['Pickup', 'Drop', 'Both'];
    return directions.map((value) => ({
      value,
      label: value === 'Both' ? 'Pickup & Drop' : value,
    }));
  }
  if (field === 'expiryDays') {
    return [15, 30, 60].map((value) => ({ value, label: `${value} days` }));
  }
  const options =
    field === 'documentType'
      ? (definition.documentTypes ?? catalog.options[field] ?? [])
      : (catalog.options[field] ?? []);
  return options
    .filter(
      (option) =>
        field !== 'divisionId' ||
        !request.standardId ||
        !option.standardId ||
        option.standardId === request.standardId
    )
    .map(({ id, name }) => ({ value: id, label: name }));
}

function dateBoundary(value?: string) {
  return value ? value.slice(0, 10) : undefined;
}

export function validateReportFilters(
  request: TransportReportRequest,
  definition: TransportReportDefinition,
  catalog: TransportReportOptions,
  year: Partial<AcademicYear>
): ReportErrors {
  const errors: ReportErrors = {};
  if (!request.academicYearId) errors.academicYearId = 'Select an academic year.';
  if (
    request.reportType !== definition.id ||
    !catalog.reportTypes.some(({ id }) => id === request.reportType)
  ) {
    errors.reportType = 'This report is unavailable with your current access.';
  }
  if (request.format !== 'pdf' && request.format !== 'excel') errors.format = 'Select a format.';
  const start = dateBoundary(year.startDate);
  const end = dateBoundary(year.endDate);
  definition.filters.filter(isFilterField).forEach((field) => {
    if (isDateField(field)) {
      const value = request[field];
      if (value && !isReportDate(value)) errors[field] = 'Enter a valid date.';
      else if (value && ((start && value < start) || (end && value > end))) {
        errors[field] = 'Choose a date in the selected academic year.';
      }
    } else {
      const value = request[field];
      if (
        value != null &&
        !choicesFor(field, definition, catalog, request).some((option) => option.value === value)
      ) {
        errors[field] = `Select an available ${filterFields[field].toLowerCase()}.`;
      }
    }
  });
  if (request.from && request.to && !errors.from && !errors.to && request.from > request.to) {
    errors.to = 'End date must be on or after the start date.';
  }
  return errors;
}

function ReportDate({
  form,
  field,
  year,
  help,
}: {
  form: FormikProps<TransportReportRequest>;
  field: DateField;
  year: Partial<AcademicYear>;
  help?: string;
}) {
  const value = form.values[field];
  const invalid = form.errors[field];
  return (
    <DatePicker
      label={filterFields[field]}
      format="DD-MM-YYYY"
      value={value ? dayjs(value, 'YYYY-MM-DD', true) : null}
      minDate={year.startDate ? dayjs(dateBoundary(year.startDate), 'YYYY-MM-DD', true) : undefined}
      maxDate={year.endDate ? dayjs(dateBoundary(year.endDate), 'YYYY-MM-DD', true) : undefined}
      onChange={(date) => form.setFieldValue(field, date ? date.format('YYYY-MM-DD') : undefined)}
      slotProps={{
        textField: {
          name: field,
          size: 'small',
          fullWidth: true,
          error: Boolean(invalid),
          helperText: invalid ?? help,
        },
        field: { clearable: true },
      }}
    />
  );
}

function dateRangeHelp(definition: TransportReportDefinition) {
  if (['DailyAttendance', 'AttendanceExceptions', 'DailyRouteOperations'].includes(definition.id)) {
    return 'Leave both dates blank to report the current service date in this academic year.';
  }
  if (definition.id === 'MonthlySummary') {
    return 'Leave both dates blank to report the current month in this academic year.';
  }
  return 'Leave dates blank to cover the selected academic year.';
}

export default function TransportReportFilters({
  definition,
  catalog,
  initialRequest,
  year,
  scopeLabel,
  onPreview,
  onQueue,
  isQueueing,
}: {
  definition: TransportReportDefinition;
  catalog: TransportReportOptions;
  initialRequest: TransportReportRequest;
  year: Partial<AcademicYear>;
  scopeLabel: string;
  onPreview: (request: TransportReportRequest) => void;
  onQueue?: (request: TransportReportRequest) => Promise<void>;
  isQueueing: boolean;
}) {
  const submitAction = useRef<'preview' | 'queue'>('preview');
  const form = useFormik({
    initialValues: {
      ...initialRequest,
      ...(definition.filters.includes('expiryDays') && {
        expiryDays: initialRequest.expiryDays ?? 30,
      }),
    },
    validate: (request) => validateReportFilters(request, definition, catalog, year),
    onSubmit: async (request) => {
      if (submitAction.current === 'queue') await onQueue?.(exportInput(request));
      else onPreview(exportInput(request));
    },
  });
  const fields = definition.filters.filter(isFilterField);
  const renderSelect = (field: SelectField) => {
    const options = choicesFor(field, definition, catalog, form.values);
    const selected = form.values[field] ?? allFilterValue;
    const selectionUnavailable =
      selected !== allFilterValue && !options.some((option) => option.value === selected);
    return (
      <CustomSelect
        key={field}
        name={field}
        label={filterFields[field]}
        size="small"
        value={selected}
        options={[
          ...(field === 'expiryDays' ? [] : [{ value: allFilterValue, label: 'All' }]),
          ...(selectionUnavailable ? [{ value: selected, label: 'Unavailable selection' }] : []),
          ...options,
        ]}
        isSearch={options.length > 5}
        disabledValues={selectionUnavailable ? [selected] : []}
        error={Boolean(form.errors[field])}
        helperText={form.errors[field]}
        onChange={(next) => {
          const value = next === allFilterValue ? undefined : next;
          form.setValues({
            ...form.values,
            [field]: value,
            ...(field === 'standardId' && { divisionId: undefined }),
          });
        }}
      />
    );
  };

  return (
    <Stack
      component="form"
      noValidate
      onSubmit={(event) => {
        const { submitter } = event.nativeEvent as SubmitEvent;
        submitAction.current = submitter?.getAttribute('value') === 'queue' ? 'queue' : 'preview';
        form.handleSubmit(event);
      }}
      sx={{ flex: 1, minHeight: 0, minWidth: 0 }}
    >
      <ReportConfigurationBody>
        <Stack spacing={1.5}>
          <FormSectionHeader icon="mdi:school-outline" title="Report Scope" />
          <Typography variant="body2" color="text.secondary">
            {scopeLabel}
          </Typography>
          <Box sx={fieldsSx}>
            {fields.map((field) =>
              isDateField(field) ? (
                <ReportDate
                  key={field}
                  form={form}
                  field={field}
                  year={year}
                  help={
                    field === 'asOf'
                      ? 'Defaults to the current date in this academic year.'
                      : undefined
                  }
                />
              ) : (
                renderSelect(field)
              )
            )}
          </Box>
          {fields.includes('from') && fields.includes('to') && (
            <Typography variant="caption" color="text.secondary">
              {dateRangeHelp(definition)}
            </Typography>
          )}
        </Stack>
        {form.submitCount > 0 && Object.keys(form.errors).length > 0 && (
          <Typography role="alert" variant="body2" color="error.main">
            {form.errors.academicYearId ||
              form.errors.reportType ||
              'Correct the highlighted report filters.'}
          </Typography>
        )}
        {onQueue && (
          <Stack spacing={1.5}>
            <FormSectionHeader icon="mdi:file-document-outline" title="Export Format" />
            <Box sx={fieldsSx}>
              <ShakingTextField error={Boolean(form.errors.format)}>
                <CustomSelect
                  label="Format"
                  name="format"
                  size="small"
                  required
                  value={form.values.format}
                  options={[
                    { value: 'pdf', label: 'PDF' },
                    { value: 'excel', label: 'Excel' },
                  ]}
                  onChange={(format) => form.setFieldValue('format', format)}
                  error={Boolean(form.errors.format)}
                  helperText={form.errors.format}
                />
              </ShakingTextField>
            </Box>
          </Stack>
        )}
      </ReportConfigurationBody>
      <ReportConfigurationFooter>
        {form.dirty && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.resetFilter} />}
            disabled={form.isSubmitting || isQueueing}
            onClick={() => form.resetForm()}
          >
            Reset filters
          </Button>
        )}
        <Button
          type="submit"
          size="small"
          variant={onQueue ? 'outlined' : 'contained'}
          disabled={form.isSubmitting || isQueueing}
          startIcon={<Iconify icon={GlobalIcons.eye} />}
        >
          Preview
        </Button>
        {onQueue && (
          <Button
            type="submit"
            value="queue"
            size="small"
            variant="contained"
            disabled={form.isSubmitting || isQueueing}
            loading={isQueueing || (form.isSubmitting && submitAction.current === 'queue')}
            startIcon={<Iconify icon="mdi:tray-arrow-down" />}
          >
            Queue export
          </Button>
        )}
      </ReportConfigurationFooter>
    </Stack>
  );
}
