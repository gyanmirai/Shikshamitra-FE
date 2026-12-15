import type {
  AttendanceReportType,
  AttendanceReportRequest,
} from 'src/redux/student/attendance-management/report-api';

import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { StudentFeedback } from 'src/components/student-feedback';
import { Box, Stack, Button, Typography, LinearProgress } from '@mui/material';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';

import { AttendanceReportFilters } from './AttendanceReportFilters';
import AttendanceRegisterPreview from './attendance-register-preview';
import { AttendanceClassFilters } from '../../setting/attendance-context';
import { useAttendanceRegisterScope } from '../use-attendance-register-scope';
import {
  attendanceGenderOptions,
  attendanceReportRequest,
  readAttendanceReportGender,
  attendanceReportDefinitions,
} from '../attendance-report-model';

const allGenders = '__all__';
const genderOptions = [{ value: allGenders, label: 'All genders' }, ...attendanceGenderOptions];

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
  const monthly = period === 'month' || period === 'monthly-range';
  const scope = useAttendanceRegisterScope(period);
  const {
    context,
    range,
    assignedClassesOnly,
    assignedClassLabel,
    assignedDivisionLabel,
    belowTargetOnly,
  } = scope;
  const format = context.params.get('format') === 'excel' ? 'excel' : 'pdf';
  const gender = monthly ? readAttendanceReportGender(context.params.get('gender')) : undefined;
  const request = attendanceReportRequest(scope.request, reportType, format, gender);
  const dateMessage = {
    register: 'Select a valid date range with From on or before To.',
    daily: 'Select a valid attendance date.',
    month: 'Select a valid month.',
    'monthly-range': 'Select a valid date range with From on or before To.',
  }[period];
  const canPreview = scope.hasScope && scope.valid && !scope.loadingScope && !context.isScopeError;
  const scopeLabel = [
    context.currentYear?.name,
    !assignedClassesOnly && context.currentBoard?.name,
    !assignedClassesOnly && context.currentMedium?.name,
    assignedClassesOnly
      ? assignedClassLabel
      : context.standards.find(({ id }) => id === context.standardId)?.name || 'All classes',
    assignedClassesOnly
      ? assignedDivisionLabel
      : context.divisions.find(({ id }) => id === context.divisionId)?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Stack sx={{ flex: 1, minHeight: 0 }}>
      <Stack spacing={2} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: { xs: 2, lg: 3 } }}>
        <FormSectionHeader title="Report Scope" icon="mdi:school-outline" />
        {context.currentYear && (
          <Typography variant="body2" color="text.secondary">
            {context.currentYear.name}
          </Typography>
        )}
        {assignedClassesOnly ? (
          <Typography variant="body2">
            {[assignedClassLabel || 'My assigned classes', assignedDivisionLabel]
              .filter(Boolean)
              .join(' · ')}
          </Typography>
        ) : (
          <AttendanceClassFilters context={context} />
        )}
        <AttendanceReportFilters
          period={period}
          range={range}
          belowTargetOnly={belowTargetOnly}
          onBelowTargetChange={(checked) =>
            context.update({ belowTarget: checked ? '1' : undefined, page: undefined })
          }
        />
        {monthly && (
          <Box sx={{ width: { xs: '100%', sm: 245 } }}>
            <CustomSelect
              fullWidth
              size="small"
              label="Gender"
              value={gender ?? allGenders}
              options={genderOptions}
              onChange={(value) =>
                context.update({ gender: readAttendanceReportGender(String(value)) })
              }
            />
          </Box>
        )}
        {scope.loadingScope && <LinearProgress aria-label="Loading attendance report scope" />}
        {!scope.loadingScope && (!scope.hasScope || context.isScopeError) && (
          <StudentFeedback
            notificationKey="attendance-register-export-scope"
            presentation="inline"
            severity="warning"
          >
            {scope.hasLinkedYear || assignedClassesOnly || scope.invalidLinkedPlacement
              ? 'The academic year or class scope in this link is unavailable.'
              : 'Select an academic year, board, and medium to preview attendance.'}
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
            <Box sx={{ width: { xs: '100%', sm: 245 } }}>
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
      </Stack>
      <Stack
        component="footer"
        direction="row"
        flexWrap="wrap"
        justifyContent="flex-end"
        gap={1}
        sx={{ flexShrink: 0, px: { xs: 2, lg: 3 }, py: 1.5, borderTop: 1, borderColor: 'divider' }}
      >
        <Button
          size="small"
          variant={onQueue ? 'outlined' : 'contained'}
          startIcon={<Iconify icon="mdi:eye-outline" />}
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
            disabled={!canPreview}
            startIcon={<Iconify icon="mdi:tray-arrow-down" />}
            onClick={() => onQueue(request)}
          >
            Queue export
          </Button>
        )}
      </Stack>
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
