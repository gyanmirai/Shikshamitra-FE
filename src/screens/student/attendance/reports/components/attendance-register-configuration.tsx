import type {
  AttendanceReportType,
  AttendanceReportRequest,
} from 'src/redux/student/attendance-management/report-api';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { StudentFeedback } from 'src/components/student-feedback';
import { Box, Grid, Stack, Button, Typography, LinearProgress } from '@mui/material';
import ReportCheckboxSelect from 'src/components/common-report/ReportCheckboxSelect';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';
import {
  ReportConfigurationBody,
  ReportConfigurationFooter,
} from 'src/components/common-report/ReportConfigurationLayout';

import { AttendanceReportFilters } from './AttendanceReportFilters';
import AttendanceRegisterPreview from './attendance-register-preview';
import { useAttendanceRegisterScope } from '../use-attendance-register-scope';
import {
  attendanceReportRequest,
  attendanceReportDefinitions,
} from '../attendance-report-model';
import { attendanceScopeFields, attendanceCriteriaFilters } from '../attendance-report-criteria';

export default function AttendanceRegisterConfiguration({
  owner,
  reportType,
  onQueue,
  busy,
}: {
  owner: string;
  reportType: AttendanceReportType;
  onQueue?: (request: AttendanceReportRequest) => void;
  busy: boolean;
}) {
  const [previewRequest, setPreviewRequest] = useState<AttendanceReportRequest | null>(null);
  const { period } = attendanceReportDefinitions[reportType];
  const scope = useAttendanceRegisterScope(period, reportType);
  const {
    context,
    range,
    assignedClassesOnly,
    criteria,
    options,
  } = scope;
  const format = context.params.get('format') === 'pdf' ? 'pdf' : 'excel';
  const request = attendanceReportRequest(scope.request, reportType, format, undefined, criteria);
  const dateMessage = {
    register: 'Select a valid date range with From on or before To.',
    daily: 'Select a valid attendance date.',
    month: 'Select a valid month.',
    'monthly-range': 'Select a valid date range with From on or before To.',
  }[period];
  const canPreview = scope.hasScope && scope.valid && !scope.loadingScope && !context.isScopeError;
  const scopeLabel = [
    context.currentYear?.name,
    assignedClassesOnly && 'My assigned classes',
    ...attendanceScopeFields.map(([key, , , label]) => criteria[key].length
      ? options[key].filter((option) => criteria[key].includes(option.value)).map((option) => option.label).join(', ')
      : `All ${label.toLowerCase()}${label === 'Class' ? 'es' : 's'}`),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Stack sx={{ flex: 1, minHeight: 0 }}>
      <ReportConfigurationBody spacing={2}>
        <FormSectionHeader title="Report Scope" icon="mdi:school-outline" />
        {scope.hasLinkedYear && context.currentYear?.name && <Typography variant="body2" color="text.secondary">{context.currentYear.name}</Typography>}
        {assignedClassesOnly && <Typography variant="caption" color="text.secondary">Limited to my assigned classes.</Typography>}
        <Grid container spacing={2}>
          {attendanceScopeFields.map(([key, , , label]) => (
            <Grid key={key} size={{ xs: 12, sm: 6 }}>
              <ReportCheckboxSelect name={key} label={label} selected={criteria[key]} options={options[key]}
                disabled={scope.loadingScope || context.isScopeError || busy}
                error={!scope.loadingScope && criteria[key].some((id) => !options[key].some((option) => option.value === id))}
                onChange={(selected) => scope.changeCriteria(key, selected)} />
            </Grid>
          ))}
        </Grid>
        <FormSectionHeader title="Report Filters" icon="mdi:filter-variant" />
        <AttendanceReportFilters
          period={period}
          range={range}
        />
        <Grid container spacing={2}>
          {attendanceCriteriaFilters(reportType).map(({ key, label, choices }) => (
            <Grid key={key} size={{ xs: 12, sm: 6 }}>
              <ReportCheckboxSelect name={key} label={label} selected={criteria[key]} options={choices}
                disabled={scope.loadingScope || busy} onChange={(selected) => scope.changeCriteria(key, selected)} />
            </Grid>
          ))}
        </Grid>
        {scope.loadingScope && <LinearProgress aria-label="Loading attendance report scope" />}
        {!scope.loadingScope && (!scope.hasScope || context.isScopeError) && (
          <StudentFeedback
            notificationKey="attendance-register-export-scope"
            presentation="inline"
            severity="warning"
          >
            {scope.hasLinkedYear || assignedClassesOnly || scope.invalidLinkedPlacement
              ? 'The academic year or class scope in this link is unavailable.'
              : 'No academic scope is available for this report.'}
          </StudentFeedback>
        )}
        {!scope.valid && (
          <StudentFeedback
            notificationKey="attendance-register-export-dates"
            presentation="inline"
            severity="warning"
          >
            {scope.outsideYear ? 'Select a period within the chosen academic year.' : dateMessage}
          </StudentFeedback>
        )}
        {onQueue && (
          <>
            <FormSectionHeader title="Export Format" icon="mdi:file-document-outline" />
            <Box sx={{ width: '100%', maxWidth: 245 }}>
              <CustomSelect
                fullWidth
                size="small"
                label="Format"
                value={format}
                options={[
                  { value: 'pdf', label: 'PDF' },
                  { value: 'excel', label: 'Excel' },
                ]}
                onChange={(value) =>
                  context.update({ format: value === 'excel' ? 'excel' : 'pdf' })
                }
              />
            </Box>
          </>
        )}
      </ReportConfigurationBody>
      <ReportConfigurationFooter>
        <Button size="small" variant="outlined" disabled={busy || scope.loadingScope} onClick={scope.resetCriteria} startIcon={<Iconify icon={GlobalIcons.resetFilter} />}>
          Reset filters
        </Button>
        <Button
          size="small"
          variant={onQueue ? 'outlined' : 'contained'}
          startIcon={<Iconify icon={GlobalIcons.eye} />}
          disabled={!canPreview || busy}
          onClick={() => setPreviewRequest(request)}
        >
          Preview
        </Button>
        {onQueue && (
          <Button
            size="small"
            variant="contained"
            loading={busy}
            disabled={!canPreview || busy}
            startIcon={<Iconify icon="mdi:tray-arrow-down" />}
            onClick={() => onQueue(request)}
          >
            Queue export
          </Button>
        )}
      </ReportConfigurationFooter>
      {previewRequest && (
        <AttendanceRegisterPreview
          owner={owner}
          request={previewRequest}
          scopeLabel={scopeLabel}
          busy={busy}
          onClose={() => setPreviewRequest(null)}
          onQueue={onQueue && (() => onQueue(previewRequest))}
        />
      )}
    </Stack>
  );
}
