'use client';

import type {
  RecordsReportInput,
  ScopedRecordsReportType,
} from 'src/redux/student/records/student-record-reports-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import CustomSelect from 'src/components/custom-select';
import { Grid, Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';
import { reportFieldMotion } from 'src/components/common-report/report-selection-motion';
import {
  ReportConfigurationBody,
  ReportConfigurationFooter,
} from 'src/components/common-report/ReportConfigurationLayout';

import ScopedStudentReportPreview from './ScopedStudentReportPreview';
import { useScopedStudentReportForm } from '../hooks/use-scoped-student-report-form';
import StudentReportScopeFields, { StudentReportFilterFields } from './StudentReportScopeFields';
import {
  studentListScopeLabels,
  studentListFilterDescriptions,
} from '../utils/student-list-report-model';
import {
  formatReportExitDates,
  formatReportBirthdayDates,
  formatReportAdmissionDates,
  reportAdmissionTrackLabels,
  scopedStudentReportDefinitions,
} from '../utils/compliance-report-model';

const reportAccessMessages: Partial<Record<ScopedRecordsReportType, string>> = {
  BirthdayWishList: 'Student Reports and Birthdays view access are required.',
  LeftStudentList: 'Student Reports, Student List and Transitions view access are required.',
  NewStudentAdmissions:
    'Student Reports, Student List, Admission Applications and Student Onboarding view access are required.',
  AdmissionCategoryList:
    'Student Reports, Student List and Admission Applications view access are required.',
};

function scopeOptionLabel(
  id: string | undefined,
  options: { id: string; name: string }[],
  selectedLabel: string,
  allLabel: string
) {
  if (!id) return allLabel;
  return options.find((item) => item.id === id)?.name ?? selectedLabel;
}

export default function ScopedStudentReportForm({
  reportType,
  savedRequest,
  queueBusy,
  onQueue,
}: {
  reportType: ScopedRecordsReportType;
  savedRequest?: RecordsReportInput;
  queueBusy?: boolean;
  onQueue: (request: RecordsReportInput, previewed?: boolean) => Promise<void>;
}) {
  const editor = useScopedStudentReportForm(reportType, { savedRequest, queueBusy, onQueue });
  const definition = scopedStudentReportDefinitions[reportType];
  const isCompliance = Boolean(definition.columns);
  const hasReportFilters =
    editor.showAgeAsOf ||
    editor.showExitDates ||
    editor.showUdiseDates ||
    editor.showBirthdayDates ||
    (editor.showStudent && editor.canRead && Boolean(editor.year?.id)) ||
    editor.showAdmissionDates ||
    editor.showAdmissionTrack ||
    editor.listReportFilters.length > 0;
  const { request } = editor;
  const busy = editor.isQueueing || editor.form.isSubmitting;
  const actionsDisabled = busy || !editor.scopeReady || !editor.validScope;
  const admissionDates = request && formatReportAdmissionDates(request);
  const scopeLabel = [
    editor.year?.name,
    ...(request?.listFilters
      ? [
          ...studentListScopeLabels(request.listFilters, editor.boards, 'boardIds'),
          ...studentListScopeLabels(request.listFilters, editor.mediums, 'mediumIds', [
            editor.boards,
          ]),
          ...studentListScopeLabels(request.listFilters, editor.standards, 'standardIds', [
            editor.mediums,
            editor.boards,
          ]),
          ...studentListScopeLabels(request.listFilters, editor.divisions, 'divisionIds', [
            editor.standards,
            editor.mediums,
            editor.boards,
          ]),
          ...studentListFilterDescriptions(request.reportType, request.listFilters),
        ]
      : [
          scopeOptionLabel(
            request?.boardId,
            editor.boards,
            'Selected board',
            reportType === 'GujaratCompliance'
              ? 'All available GSEB boards'
              : 'All available boards'
          ),
          scopeOptionLabel(
            request?.mediumId,
            editor.mediums,
            'Selected medium',
            'All available mediums'
          ),
          scopeOptionLabel(
            request?.standardId,
            editor.standards,
            'Selected class',
            'All available classes'
          ),
          scopeOptionLabel(
            request?.divisionId,
            editor.divisions,
            'Selected division',
            'All available divisions'
          ),
        ]),
    request?.ageAsOf && `Age as of ${formatDateOnly(request.ageAsOf, 'DD-MM-YYYY')}`,
    request?.reportType === 'BirthdayWishList' &&
      `Birthday dates ${formatReportBirthdayDates(request)}`,
    request?.reportType === 'LeftStudentList' && `Exit dates: ${formatReportExitDates(request)}`,
    admissionDates && `Activation dates ${admissionDates}`,
    request?.admissionTrack &&
      `Admission category ${reportAdmissionTrackLabels[request.admissionTrack]}`,
    request?.studentId && 'One selected student',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Stack
      component="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (actionsDisabled) return;
        const { submitter } = event.nativeEvent as SubmitEvent;
        editor.submit(submitter?.getAttribute('value') === 'queue' ? 'queue' : 'preview');
      }}
      sx={{ flex: 1, minHeight: 0, minWidth: 0 }}
    >
      <ReportConfigurationBody>
        <Stack spacing={1.5}>
          <FormSectionHeader
            title="Report Scope"
            icon="mdi:school-outline"
            descriptionTooltip={
              isCompliance
                ? 'Scope is limited to active eligible Student Records within your access. Identifiers are masked.'
                : 'Choose the board, medium, class or division to include. Change the academic year in the header, then reopen the report to use it.'
            }
          />
          {(savedRequest || !editor.enhanced || !editor.year?.name) && (
            <Typography variant="body2" color="text.secondary">
              {editor.year?.name ??
                'Select an academic year in the header, then reopen this report.'}
            </Typography>
          )}
          {!editor.canRead && (
            <StudentFeedback
              notificationKey="student-scoped-report-access"
              presentation="inline"
              severity="info"
            >
              {reportAccessMessages[reportType] ??
                (isCompliance
                  ? 'Student Reports, Student List and Identity Compliance view access are required.'
                  : 'Student Reports and Student List view access are required.')}
            </StudentFeedback>
          )}
          <StudentReportScopeFields editor={editor} />
          {editor.options.isError && (
            <StudentFeedback
              notificationKey="student-scoped-report-scope"
              presentation="inline"
              severity="error"
              action={
                <Button size="small" onClick={() => editor.options.refetch()}>
                  Retry
                </Button>
              }
            >
              Report scope could not be loaded.
            </StudentFeedback>
          )}
          {editor.scopeReady && !editor.validScope && (
            <Typography role="alert" color="error.main" variant="body2">
              {editor.yearAvailable
                ? 'A saved filter is no longer available. Choose an available scope.'
                : 'This academic year is no longer available. Open a report for an available year.'}
            </Typography>
          )}
        </Stack>
        {hasReportFilters && (
          <Stack spacing={1.5}>
            <FormSectionHeader title="Report Filters" icon="mdi:filter-variant" />
            <StudentReportFilterFields editor={editor} />
          </Stack>
        )}
        {isCompliance && (
          <Stack spacing={1.5}>
            <FormSectionHeader
              title="Report Columns"
              icon={GlobalIcons.documentIcon}
              descriptionTooltip="Identifiers remain masked in previews and exported files. Generating the report leaves verification, consent, benefit and UDISE sync status as saved."
            />
            <Typography variant="body2">{definition.columns}</Typography>
          </Stack>
        )}
        {editor.canGenerate && (
          <Stack spacing={1.5}>
            <FormSectionHeader
              icon="mdi:file-document-outline"
              title="Export Format"
              descriptionTooltip="Choose the file format for the queued export."
            />
            <Grid container sx={[reportFieldMotion, { '--report-field-delay': '240ms' }]}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <CustomSelect
                  fullWidth
                  size="small"
                  name="format"
                  label="Format"
                  value={editor.form.values.format}
                  disabled={busy}
                  options={[
                    { value: 'pdf', label: 'PDF' },
                    { value: 'excel', label: 'Excel' },
                  ]}
                  onChange={(format) => {
                    editor.form.setFieldValue('format', format);
                    editor.setRequest(null);
                  }}
                />
              </Grid>
            </Grid>
          </Stack>
        )}
      </ReportConfigurationBody>
      <ReportConfigurationFooter>
        <Button
            type="button"
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.resetFilter} />}
            disabled={busy || !editor.form.dirty}
            onClick={editor.resetFilters}
          >
            Reset filters
          </Button>
        <Button
          type="submit"
          variant={editor.canGenerate ? 'outlined' : 'contained'}
          size="small"
          startIcon={<Iconify icon={GlobalIcons.eye} />}
          disabled={actionsDisabled}
        >
          Preview
        </Button>
        {editor.canGenerate && (
          <Button
            type="submit"
            value="queue"
            size="small"
            variant="contained"
            loading={editor.isQueueing}
            disabled={actionsDisabled}
            startIcon={<Iconify icon="mdi:tray-arrow-down" />}
          >
            Queue export
          </Button>
        )}
      </ReportConfigurationFooter>
      {request && editor.canRead && (
        <ScopedStudentReportPreview
          request={request}
          title={definition.title}
          scopeLabel={scopeLabel}
          canGenerate={editor.canGenerate}
          onClose={() => editor.setRequest(null)}
          onQueue={(previewRequest) => onQueue(previewRequest, true)}
          isQueueing={editor.isQueueing}
          onClearFilters={editor.clearFilters}
        />
      )}
    </Stack>
  );
}
