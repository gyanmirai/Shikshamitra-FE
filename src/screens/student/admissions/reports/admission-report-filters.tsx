import type { ReactNode } from 'react';
import type { FormikProps } from 'formik';
import type {
  AdmissionReportType,
  AdmissionReportOptions,
  AdmissionReportRequest,
  AdmissionReportOffering,
  AdmissionDocumentSection,
} from 'src/redux/student/admissions/admission-reports-api';

import dayjs from 'dayjs';
import { useRef } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import ReportCheckboxSelect from 'src/components/common-report/ReportCheckboxSelect';
import { Box, Stack, Button, TextField, Typography } from '@mui/material';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';
import { useGetAdmissionReportDocumentTypesQuery } from 'src/redux/student/admissions/admission-reports-api';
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
import {
  reportFilterValues,
  updateReportFilter,
  inquiryFilterFields,
  reportScopeOfferings,
  usesReportCheckboxes,
  decisionFilterFields,
  documentFilterFields,
  overviewFilterFields,
  applicationFilterFields,
} from './admission-report-multi-filters';

import type { AdmissionMultiFilter } from './admission-report-multi-filters';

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
  pendingReview: 'Pending Review',
  accepted: 'Accepted',
  replacementRequested: 'Replacement Requested',
};
const documentSections = {
  admissions: 'Admissions',
  setup: 'Student Enrollment',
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
  owner,
  savedRequest,
  onPreview,
  onQueue,
  isQueueing,
}: {
  reportType: AdmissionReportType;
  yearId: string;
  yearName: string;
  options: AdmissionReportOptions;
  owner?: string;
  savedRequest?: AdmissionReportRequest;
  onPreview: (request: AdmissionReportRequest) => void;
  onQueue?: (request: AdmissionReportRequest) => Promise<void>;
  isQueueing?: boolean;
}) {
  const submitAction = useRef<'preview' | 'queue'>('preview');
  const initialValues: AdmissionReportRequest = savedRequest
    ? reportExportInput(savedRequest)
    : { reportType, academicYearId: yearId, format: 'excel' };
  if (reportType === 'Applications') {
    if (!savedRequest) initialValues.applicationFilters = { dateFields: [] };
    else if (!initialValues.applicationFilters?.dateFields && !initialValues.dateBy)
      initialValues.dateBy = 'started';
  }
  if (reportType === 'Decisions') {
    initialValues.decisionFilters ??= savedRequest ? {} : { dateFields: [] };
    if (savedRequest && !initialValues.decisionFilters.dateFields && !initialValues.dateBy)
      initialValues.dateBy = 'decision';
  }
  initialValues.format ??= 'excel';
  if (reportType === 'Documents' && !initialValues.documentSection) {
    initialValues.documentSection = options.documentSections?.includes('admissions')
      ? 'admissions'
      : options.documentSections?.[0];
  }
  if (reportType === 'Documents') initialValues.documentFilters ??= {};
  if (reportType === 'Overview') {
    initialValues.overviewFilters ??= {};
    initialValues.groupBy ??= savedRequest ? 'month' : 'week';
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
  const usesCheckboxes = usesReportCheckboxes(reportType);
  const isOverview = reportType === 'Overview';
  const checkboxScope = usesCheckboxes
    ? reportScopeOfferings(values, options.offerings)
    : undefined;
  const inCycle =
    checkboxScope?.[1] ??
    options.offerings.filter((offering) => !values.cycleId || offering.cycleId === values.cycleId);
  const inBoard =
    checkboxScope?.[2] ??
    inCycle.filter((offering) => !values.boardId || offering.boardId === values.boardId);
  const inMedium =
    checkboxScope?.[3] ??
    inBoard.filter((offering) => !values.mediumId || offering.mediumId === values.mediumId);
  const inClass =
    checkboxScope?.[4] ??
    inMedium.filter((offering) => !values.standardId || offering.standardId === values.standardId);
  const inTrack =
    checkboxScope?.[5] ??
    inClass.filter((offering) => values.track == null || offering.track === values.track);

  const checkboxFilter = (
    field: AdmissionMultiFilter | 'isTransferred',
    label: string,
    fieldOptions: SelectOption[],
    error?: string,
    isLoading = false
  ) => {
    const selected =
      field === 'isTransferred'
        ? values.isTransferred == null
          ? []
          : [String(values.isTransferred)]
        : reportFilterValues(values, field);
    const byValue = new Map(fieldOptions.map((option) => [String(option.value), option]));
    selected.forEach((value) => {
      const key = String(value);
      if (!byValue.has(key)) byValue.set(key, { value, label: 'Unavailable Selection' });
    });
    return (
      <ReportCheckboxSelect
        name={field}
        label={label}
        selected={selected.map(String)}
        options={Array.from(byValue, ([value, option]) => ({ value, label: option.label }))}
        onChange={(next) => {
          const choices = next.flatMap((key) => {
            const option = byValue.get(key);
            return option ? [option.value] : [];
          });
          form.setValues(
            field === 'isTransferred'
              ? {
                  ...values,
                  isTransferred: choices.length === 1 ? choices[0] === 'true' : undefined,
                }
              : updateReportFilter(values, field, choices, options.offerings)
          );
        }}
        error={Boolean(error)}
        helperText={error}
        isLoading={isLoading}
      />
    );
  };

  const filter = (
    field: SelectField,
    label: string,
    fieldOptions: SelectOption[],
    anyLabel: string | null,
    resetFields: Partial<AdmissionReportRequest> = {}
  ) => {
    const checkboxFields: Partial<Record<SelectField, AdmissionMultiFilter>> =
      reportType === 'Decisions'
        ? decisionFilterFields
        : reportType === 'Applications'
          ? applicationFilterFields
          : reportType === 'Documents'
            ? documentFilterFields
            : reportType === 'Overview'
              ? overviewFilterFields
              : inquiryFilterFields;
    const checkboxField = usesCheckboxes && checkboxFields[field];
    if (checkboxField) return checkboxFilter(checkboxField, label, fieldOptions, errors[field]);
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
          ...(anyLabel ? [{ value: allReportFilterValues, label: 'All' }] : []),
          ...(hasValue ? [{ value, label: 'Unavailable selection' }] : []),
          ...fieldOptions,
        ]}
        disabledValues={hasValue ? [value] : []}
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

  const stageOfferingIds = new Set(checkboxScope?.[6].map((offering) => offering.id));
  const stages = Array.from(
    new Set(
      (options.applicationStages ?? [])
        .filter((stage) => stageOfferingIds.has(stage.offeringId))
        .map((stage) => stage.name)
    )
  ).map((name) => ({ value: name, label: name }));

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
          {savedRequest && (
            <Typography variant="body2" color="text.secondary">
              {yearName}
            </Typography>
          )}
          <Box sx={fieldsSx}>
            {
              filter(
                'cycleId',
                usesCheckboxes ? 'Admission Period' : 'Admission period',
                namedOptions(options.cycles),
                'All permitted periods',
                {
                  boardId: undefined,
                  mediumId: undefined,
                  standardId: undefined,
                  track: undefined,
                  offeringId: undefined,
                }
              )}
            {
              filter(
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
            {
              filter(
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
              { offeringId: undefined, track: undefined }
            )}
            {
              filter(
                'track',
                usesCheckboxes ? 'Admission Type' : 'Admission type',
                [...new Set(inClass.map((offering) => offering.track))].map((value) => ({
                  value,
                  label: admissionTrackLabels[value] ?? String(value),
                })),
                'All admission types',
                { offeringId: undefined }
              )}
            {filter('offeringId', 'Offering', namedOptions(inTrack), 'All permitted offerings')}
          </Box>
        </Stack>

        <Stack spacing={1.5}>
          <FormSectionHeader icon="mdi:filter-variant" title="Report Filters" />
          <Box sx={fieldsSx}>
            {(!usesCheckboxes || savedRequest?.search?.trim()) && (
              <ReportTextField
                form={form}
                field="search"
                label={usesCheckboxes ? 'Saved Search' : 'Search report'}
              />
            )}
            {reportType === 'Applications' &&
              filter(
                'dateBy',
                'Filter Dates By',
                choice({
                  started: 'Started Date',
                  submitted: 'Submitted Date',
                }),
                'All'
              )}
            {reportType === 'Decisions' &&
              filter(
                'dateBy',
                'Filter Dates By',
                choice({
                  decision: 'Decision Date',
                  finalized: 'Finalized Date',
                }),
                'All'
              )}
            <Box sx={{ gridColumn: { sm: '1 / -1' }, ...fieldsSx }}>
                <ReportDateField
                  form={form}
                  field="from"
                  label={
                    reportType === 'Decisions' || isOverview
                      ? 'From'
                      : `${defaultDateLabel[reportType]} from`
                  }
                />
                <ReportDateField
                  form={form}
                  field="to"
                  label={
                    reportType === 'Decisions' || isOverview
                      ? 'To'
                      : `${defaultDateLabel[reportType]} to`
                  }
                />
              </Box>
            {reportType === 'Inquiry' && (
              <>
                {filter('source', 'Source', INQUIRY_SOURCE_OPTIONS, 'All sources')}
                {filter('inquiryStatus', 'Inquiry Status', INQUIRY_STATUS_OPTIONS, 'All statuses')}
                {checkboxFilter(
                  'handlerIds',
                  'Last Handled By',
                  namedOptions(options.inquiryHandlers ?? [])
                )}
                {checkboxFilter(
                  'followUpActorIds',
                  'Latest Follow-up By',
                  namedOptions(options.followUpActors ?? [])
                )}
                {values.counsellorId &&
                  filter(
                    'counsellorId',
                    'Assigned Counsellor (Saved Filter)',
                    namedOptions(options.counsellors),
                    'All'
                  )}
                {filter(
                  'followUp',
                  'Follow-up Status',
                  choice({
                    due: 'Due Today',
                    overdue: 'Overdue',
                    scheduled: 'Scheduled',
                    none: 'No Open Follow-up',
                  }),
                  'All follow-ups'
                )}
                {checkboxFilter(
                  'isTransferred',
                  'Application Started',
                  choice({ true: 'Yes', false: 'No' })
                )}
              </>
            )}
            {reportType === 'Applications' && (
              <>
                {checkboxFilter('stageNames', 'Stage', stages)}
                {values.stage !== undefined && values.stage !== null && (
                  <ReportTextField form={form} field="stage" label="Saved Stage Search" />
                )}
                {filter('applicationStatus', 'Status', applicationStatuses, 'All')}
                {filter(
                  'pendingWith',
                  'Pending With',
                  choice({ parent: 'Parent', staff: 'Staff' }),
                  'All'
                )}
              </>
            )}
            {reportType === 'Decisions' && (
              <>
                {filter(
                  'decisionStatus',
                  'Decision',
                  choice({
                    pending: 'Pending',
                    approved: 'Approved',
                    waitlisted: 'Waitlisted',
                    rejected: 'Rejected',
                    withdrawn: 'Withdrawn',
                  }),
                  'All'
                )}
                {filter(
                  'finalizationStatus',
                  'Finalization',
                  choice({ pending: 'Pending', finalized: 'Finalized' }),
                  'All'
                )}
                {filter(
                  'activationStatus',
                  'Activation',
                  choice({ pending: 'Pending', activated: 'Activated' }),
                  'All'
                )}
              </>
            )}
            {reportType === 'Documents' && (
              <Stack spacing={2} sx={{ gridColumn: '1 / -1' }}>
                {filter(
                  'documentSection',
                  'Section',
                  (options.documentSections ?? []).map((value) => ({
                    value,
                    label: documentSections[value],
                  })),
                  null,
                  {
                    documentType: undefined,
                    documentStatus: undefined,
                    documentFilters: { ...values.documentFilters, documentTypes: [], statuses: [] },
                  }
                )}
                {values.documentType && (
                  <ReportTextField form={form} field="documentType" label="Saved Document Type" />
                )}
                {owner && values.documentSection ? (
                  <DocumentTypeOptions
                    owner={owner}
                    academicYearId={yearId}
                    section={values.documentSection}
                  >
                    {(types, loading) =>
                      checkboxFilter(
                        'documentTypes',
                        'Document Type',
                        types.map((name) => ({ value: name, label: name })),
                        undefined,
                        loading
                      )
                    }
                  </DocumentTypeOptions>
                ) : (
                  checkboxFilter('documentTypes', 'Document Type', [])
                )}
                {filter(
                  'documentStatus',
                  'Verification Status',
                  choice({
                    ...documentStatuses,
                    waived: 'Waived',
                  }),
                  'All'
                )}
                {filter(
                  'required',
                  'Requirement',
                  choice({ required: 'Required', optional: 'Optional' }),
                  'All'
                )}
              </Stack>
            )}
            {isOverview && (
              <Box sx={{ gridColumn: '1 / -1' }}>
                {filter(
                  'groupBy',
                  'Group By',
                  choice({ day: 'Day', week: 'Week', month: 'Month' }),
                  null
                )}
              </Box>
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
        <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.resetFilter} />}
            disabled={form.isSubmitting || isQueueing || !form.dirty}
            onClick={() => form.resetForm()}
          >
            Reset filters
          </Button>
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

function DocumentTypeOptions({
  owner,
  academicYearId,
  section,
  children,
}: {
  owner: string;
  academicYearId: string;
  section: AdmissionDocumentSection;
  children: (types: string[], loading: boolean) => ReactNode;
}) {
  const options = useGetAdmissionReportDocumentTypesQuery({
    owner,
    academicYearId,
    documentSection: section,
  });
  return (
    <Stack spacing={0.5}>
      {children(options.currentData ?? [], options.isFetching && !options.currentData)}
      {options.isError && (
        <Button size="small" color="error" onClick={() => options.refetch()}>
          Retry document types
        </Button>
      )}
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
