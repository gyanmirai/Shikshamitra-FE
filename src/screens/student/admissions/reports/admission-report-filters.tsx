import type { FormikProps } from 'formik';
import type {
  AdmissionReportType,
  AdmissionReportOptions,
  AdmissionReportRequest,
  AdmissionReportOffering,
} from 'src/redux/student/admissions/admission-reports-api';

import dayjs from 'dayjs';
import { useRef } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import { Box, Stack, Button, TextField, Typography } from '@mui/material';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';
import {
  ReportConfigurationBody,
  ReportConfigurationFooter,
} from 'src/components/common-report/ReportConfigurationLayout';

import { admissionTrackLabels } from '../admission-offering-model';
import { ADMISSION_APPLICATION_STATUS_LABELS } from '../application-status';
import {
  reportExportInput,
  validateReportRequest,
  allReportFilterValues,
} from './admission-report-model';
import {
  INQUIRY_SOURCE_OPTIONS,
  INQUIRY_STATUS_OPTIONS,
} from '../inquiry-management/admission-inquiry-list-options';

type SelectOption = { value: string | number; label: string };
type SelectField =
  | 'format'
  | 'cycleId'
  | 'boardId'
  | 'mediumId'
  | 'standardId'
  | 'track'
  | 'offeringId'
  | 'source'
  | 'inquiryStatus'
  | 'counsellorId'
  | 'followUp'
  | 'isTransferred'
  | 'dateBy'
  | 'applicationStatus'
  | 'pendingWith'
  | 'decisionStatus'
  | 'finalizationStatus'
  | 'activationStatus'
  | 'documentSection'
  | 'documentStatus'
  | 'required'
  | 'groupBy';

const fieldsSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 2,
};

const namedOptions = (items: { id: string; name: string }[]) =>
  items.map(({ id, name }) => ({ value: id, label: name }));

const choice = (values: Record<string, string>): SelectOption[] =>
  Object.entries(values).map(([value, label]) => ({ value, label }));

const uniqueOptions = (
  items: AdmissionReportOffering[],
  getOption: (item: AdmissionReportOffering) => SelectOption
) => {
  const options = new Map<string | number, SelectOption>();
  items.forEach((item) => {
    const option = getOption(item);
    if (option.value && !options.has(option.value)) options.set(option.value, option);
  });
  return Array.from(options.values());
};

const applicationStatuses = Object.entries(ADMISSION_APPLICATION_STATUS_LABELS).map(
  ([value, label]) => ({ value: Number(value), label })
);
const documentStatuses = {
  missing: 'Missing',
  pendingReview: 'Pending review',
  accepted: 'Accepted',
  replacementRequested: 'Replacement requested',
};
const documentSections = {
  admissions: 'Admission documents',
  setup: 'Student setup documents',
} as const;
const defaultDateLabel = {
  Inquiry: 'Inquiry dates',
  Applications: 'Application dates',
  Decisions: 'Decision dates',
  Documents: 'Document activity dates',
  Overview: 'Activity dates',
};

export default function AdmissionReportFilters({
  reportType,
  yearId,
  yearName,
  options,
  savedRequest,
  onPreview,
  onQueue,
  isQueueing,
}: {
  reportType: AdmissionReportType;
  yearId: string;
  yearName: string;
  options: AdmissionReportOptions;
  savedRequest?: AdmissionReportRequest;
  onPreview: (request: AdmissionReportRequest) => void;
  onQueue?: (request: AdmissionReportRequest) => Promise<void>;
  isQueueing?: boolean;
}) {
  const submitAction = useRef<'preview' | 'queue'>('preview');
  const initialValues: AdmissionReportRequest = savedRequest
    ? reportExportInput(savedRequest)
    : { reportType, academicYearId: yearId, format: 'pdf' };
  initialValues.format ??= 'excel';
  if (reportType === 'Documents' && !initialValues.documentSection) {
    initialValues.documentSection = options.documentSections?.includes('admissions')
      ? 'admissions'
      : options.documentSections?.[0];
  }
  const form = useFormik({
    initialValues,
    validate: (values) => validateReportRequest(values, options),
    onSubmit: async (values) => {
      const request = {
        ...values,
        search: values.search?.trim() || undefined,
        stage: values.stage?.trim() || undefined,
        documentType: values.documentType?.trim() || undefined,
      };
      if (submitAction.current === 'queue') await onQueue?.(request);
      else onPreview(request);
    },
  });

  const { values, errors, submitCount } = form;
  const inCycle = options.offerings.filter(
    (offering) => !values.cycleId || offering.cycleId === values.cycleId
  );
  const inBoard = inCycle.filter(
    (offering) => !values.boardId || offering.boardId === values.boardId
  );
  const inMedium = inBoard.filter(
    (offering) => !values.mediumId || offering.mediumId === values.mediumId
  );
  const inClass = inMedium.filter(
    (offering) => !values.standardId || offering.standardId === values.standardId
  );
  const inTrack = inClass.filter(
    (offering) => values.track == null || offering.track === values.track
  );

  const filter = (
    field: SelectField,
    label: string,
    fieldOptions: SelectOption[],
    anyLabel: string | null,
    resetFields: Partial<AdmissionReportRequest> = {},
    searchable = false
  ) => {
    const raw = values[field];
    const value =
      typeof raw === 'boolean' ? String(raw) : (raw ?? (anyLabel ? allReportFilterValues : ''));
    const hasValue =
      value !== '' &&
      value !== allReportFilterValues &&
      !fieldOptions.some((option) => option.value === value);
    const select = (
      <CustomSelect
        label={label}
        name={field}
        required={!anyLabel}
        size="small"
        value={value}
        onChange={(next) => {
          const selected =
            next === allReportFilterValues
              ? undefined
              : field === 'isTransferred' || field === 'required'
                ? next === 'true'
                : next;
          form.setValues({ ...values, [field]: selected, ...resetFields });
        }}
        options={[
          ...(anyLabel ? [{ value: allReportFilterValues, label: anyLabel }] : []),
          ...(hasValue ? [{ value, label: 'Unavailable selection' }] : []),
          ...fieldOptions,
        ]}
        disabledValues={hasValue ? [value] : []}
        isSearch={searchable && fieldOptions.length > 5}
        error={Boolean(errors[field])}
        helperText={errors[field]}
      />
    );
    return anyLabel ? (
      select
    ) : (
      <ShakingTextField error={Boolean(errors[field])}>{select}</ShakingTextField>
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
            {yearName}
          </Typography>
          <Box sx={fieldsSx}>
            {filter(
              'cycleId',
              'Admission period',
              namedOptions(options.cycles),
              'All permitted periods',
              {
                boardId: undefined,
                mediumId: undefined,
                standardId: undefined,
                track: undefined,
                offeringId: undefined,
              },
              true
            )}
            {filter(
              'boardId',
              'Board',
              uniqueOptions(inCycle, (item) => ({
                value: item.boardId,
                label: item.boardName ?? 'Board',
              })),
              'All permitted boards',
              {
                mediumId: undefined,
                standardId: undefined,
                offeringId: undefined,
                track: undefined,
              }
            )}
            {filter(
              'mediumId',
              'Medium',
              uniqueOptions(inBoard, (item) => ({
                value: item.mediumId,
                label: item.mediumName ?? 'Medium',
              })),
              'All permitted mediums',
              { standardId: undefined, offeringId: undefined, track: undefined }
            )}
            {filter(
              'standardId',
              'Class',
              uniqueOptions(inMedium, (item) => ({
                value: item.standardId,
                label: item.standardName ?? item.name,
              })),
              'All permitted classes',
              { offeringId: undefined, track: undefined },
              true
            )}
            {filter(
              'track',
              'Admission type',
              [...new Set(inClass.map((offering) => offering.track))].map((value) => ({
                value,
                label: admissionTrackLabels[value] ?? String(value),
              })),
              'All admission types',
              { offeringId: undefined }
            )}
            {filter(
              'offeringId',
              'Offering',
              namedOptions(inTrack),
              'All permitted offerings',
              {},
              true
            )}
          </Box>
        </Stack>

        <Stack spacing={1.5}>
          <FormSectionHeader icon="mdi:filter-variant" title="Report Filters" />
          <Box sx={fieldsSx}>
            <ReportTextField form={form} field="search" label="Search report" />
            {reportType === 'Applications' &&
              filter(
                'dateBy',
                'Filter dates by',
                choice({
                  started: 'Application started',
                  submitted: 'Application submitted',
                }),
                'Application started (default)'
              )}
            {reportType === 'Decisions' &&
              filter(
                'dateBy',
                'Filter dates by',
                choice({
                  decision: 'Decision date',
                  finalized: 'Finalized date',
                }),
                'Decision date (default)'
              )}
            <Box sx={{ gridColumn: { sm: '1 / -1' }, ...fieldsSx }}>
              <ReportDateField
                form={form}
                field="from"
                label={`${defaultDateLabel[reportType]} from`}
              />
              <ReportDateField
                form={form}
                field="to"
                label={`${defaultDateLabel[reportType]} to`}
              />
            </Box>
            {reportType === 'Inquiry' && (
              <>
                {filter('source', 'Source', INQUIRY_SOURCE_OPTIONS, 'All sources')}
                {filter('inquiryStatus', 'Inquiry status', INQUIRY_STATUS_OPTIONS, 'All statuses')}
                {filter(
                  'counsellorId',
                  'Counsellor',
                  namedOptions(options.counsellors),
                  'All counsellors',
                  {},
                  true
                )}
                {filter(
                  'followUp',
                  'Follow-up',
                  choice({
                    due: 'Due today',
                    overdue: 'Overdue',
                    scheduled: 'Scheduled',
                    none: 'None',
                  }),
                  'All follow-ups'
                )}
                {filter(
                  'isTransferred',
                  'Transferred to application',
                  choice({ true: 'Yes', false: 'No' }),
                  'All inquiries'
                )}
              </>
            )}
            {reportType === 'Applications' && (
              <>
                <ReportTextField form={form} field="stage" label="Stage" />
                {filter(
                  'applicationStatus',
                  'Application status',
                  applicationStatuses,
                  'All statuses',
                  {},
                  true
                )}
                {filter(
                  'pendingWith',
                  'Pending with',
                  choice({ parent: 'Parent', staff: 'Staff' }),
                  'Anyone'
                )}
              </>
            )}
            {reportType === 'Decisions' && (
              <>
                {filter(
                  'decisionStatus',
                  'Decision status',
                  choice({
                    pending: 'Pending',
                    approved: 'Approved',
                    waitlisted: 'Waitlisted',
                    rejected: 'Rejected',
                    withdrawn: 'Withdrawn',
                  }),
                  'All decisions'
                )}
                {filter(
                  'finalizationStatus',
                  'Finalization status',
                  choice({ pending: 'Pending', finalized: 'Finalized' }),
                  'All statuses'
                )}
                {filter(
                  'activationStatus',
                  'Student activation',
                  choice({ pending: 'Pending', activated: 'Activated' }),
                  'All statuses'
                )}
              </>
            )}
            {reportType === 'Documents' && (
              <>
                {filter(
                  'documentSection',
                  'Document section',
                  (options.documentSections ?? []).map((value) => ({
                    value,
                    label: documentSections[value],
                  })),
                  null,
                  { documentStatus: undefined }
                )}
                <ReportTextField form={form} field="documentType" label="Document type" />
                {filter(
                  'documentStatus',
                  'Document status',
                  choice({
                    ...documentStatuses,
                    ...(values.documentSection !== 'setup' &&
                    options.documentSections?.includes('admissions')
                      ? { waived: 'Waived' }
                      : {}),
                  }),
                  'All statuses'
                )}
                {filter(
                  'required',
                  'Requirement',
                  choice({ true: 'Required', false: 'Optional' }),
                  'All documents'
                )}
              </>
            )}
            {reportType === 'Overview' &&
              filter(
                'groupBy',
                'Group activity by',
                choice({ day: 'Day', month: 'Month' }),
                'Month (default)'
              )}
          </Box>
        </Stack>

        {submitCount > 0 && Object.keys(errors).length > 0 && (
          <Typography role="alert" variant="body2" color="error.main">
            {errors.academicYearId ||
              errors.reportType ||
              'Correct the highlighted report filters.'}
          </Typography>
        )}
        {onQueue && (
          <Stack spacing={1.5}>
            <FormSectionHeader icon="mdi:file-document-outline" title="Export Format" />
            <Box sx={fieldsSx}>
              {filter('format', 'Format', choice({ pdf: 'PDF', excel: 'Excel' }), null)}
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
            loading={isQueueing || (form.isSubmitting && submitAction.current === 'queue')}
            disabled={form.isSubmitting || isQueueing}
            startIcon={<Iconify icon="mdi:tray-arrow-down" />}
          >
            Queue export
          </Button>
        )}
      </ReportConfigurationFooter>
    </Stack>
  );
}

function ReportTextField({
  form,
  field,
  label,
}: {
  form: FormikProps<AdmissionReportRequest>;
  field: 'stage' | 'documentType' | 'search';
  label: string;
}) {
  return (
    <TextField
      name={field}
      size="small"
      label={label}
      placeholder={field === 'documentType' ? 'Document name or code' : undefined}
      value={form.values[field] ?? ''}
      onChange={form.handleChange}
      inputProps={{ maxLength: 128 }}
    />
  );
}

function ReportDateField({
  form,
  field,
  label,
}: {
  form: FormikProps<AdmissionReportRequest>;
  field: 'from' | 'to';
  label: string;
}) {
  const date = form.values[field];
  const invalid = form.errors[field];
  return (
    <DatePicker
      label={label}
      format="DD-MM-YYYY"
      value={date ? dayjs(date, 'YYYY-MM-DD', true) : null}
      onChange={(value) => {
        form.setFieldValue(field, value ? value.format('YYYY-MM-DD') : undefined);
      }}
      slotProps={{
        textField: {
          name: field,
          size: 'small',
          fullWidth: true,
          error: Boolean(invalid),
          helperText: invalid,
        },
        field: { clearable: true },
      }}
    />
  );
}
