import type { RootState } from 'src/redux/store';
import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';
import { formatReportHistoryDate } from 'src/components/common-report/ReportHistoryFile';

import { useStudentReportScopeOptions } from '../hooks/use-student-report-scope-options';
import {
  listScopeFields,
  isDemographicReport,
  studentListScopeLabels,
  studentListReportFilters,
} from '../utils/student-list-report-model';
import {
  studentReportTitle,
  formatReportExitDates,
  studentReportPopulation,
  studentReportFormatLabel,
  formatReportBirthdayDates,
  formatReportAdmissionDates,
  reportAdmissionTrackLabels,
} from '../utils/compliance-report-model';

export default function StudentReportScopeDialog({
  job,
  onClose,
}: {
  job: RecordsReportJob;
  onClose: () => void;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const isBirthday = job.reportType === 'BirthdayWishList';
  const canReadOptions = hasGrantedPermission(
    permissions,
    isBirthday ? 'Students.Records.Birthdays.View' : 'Students.Records.StudentList.View'
  );
  const options = useStudentReportScopeOptions(
    job.reportType,
    job.request.academicYearId,
    canReadOptions
  );
  const data = options.currentData;
  const population = studentReportPopulation(job.reportType);
  const admissionDates = formatReportAdmissionDates(job.request);
  const admissionCategory = job.request.admissionTrack
    ? reportAdmissionTrackLabels[job.request.admissionTrack]
    : 'All categories';
  const loading = options.isFetching && !data && !options.isError;
  const name = (
    id: string | undefined,
    choices: { id: string; name: string }[] | undefined,
    all: string
  ) => {
    if (!id) return all;
    if (loading) return undefined;
    return (
      choices?.find((choice) => choice.id === id)?.name ??
      'Unavailable in your current academic scope'
    );
  };
  const { listFilters } = job.request;
  const levels = [
    data?.boards ?? [],
    data?.mediums ?? [],
    data?.standards ?? [],
    data?.divisions ?? [],
  ];
  const scopeFacts = listFilters
    ? listScopeFields.map(([, field], index) => [
        ['Board', 'Medium', 'Class', 'Division'][index],
        loading && listFilters[field]?.length
          ? undefined
          : studentListScopeLabels(
              listFilters,
              levels[index],
              field,
              levels.slice(0, index).reverse()
            ).join(', '),
      ])
    : [
        [
          'Board',
          name(job.request.boardId, data?.boards, job.reportType === 'GujaratCompliance'
            ? 'All permitted GSEB boards' : 'All permitted boards'),
        ],
        ['Medium', name(job.request.mediumId, data?.mediums, 'All permitted mediums')],
        ['Class', name(job.request.standardId, data?.standards, 'All permitted classes')],
        ['Division', name(job.request.divisionId, data?.divisions, 'All permitted divisions')],
      ];
  const filterFacts = listFilters
    ? (studentListReportFilters[job.reportType] ?? []).map(({ field, label, choices }) => [
        label,
        (listFilters[field] ?? [])
          .map((value) => choices.find((choice) => choice.value === value)?.label ?? value)
          .join(', ') || 'All',
      ])
    : [];
  const facts = [
    ['Report', studentReportTitle(job.reportType)],
    ['Format', studentReportFormatLabel(job.format)],
    ['Created', formatReportHistoryDate(job.creationTime)],
    ['Status', job.status],
    [
      'Academic year',
      name(job.request.academicYearId, data?.academicYears, 'All permitted academic years'),
    ],
    ...scopeFacts,
    ...filterFacts,
    ...(listFilters?.minimumAge != null ? [['Minimum age (years)', String(listFilters.minimumAge)]] : []),
    ...(listFilters?.maximumAge != null ? [['Maximum age (years)', String(listFilters.maximumAge)]] : []),
    ...(listFilters && job.reportType === 'DivisionStrength' ? [['Include empty divisions', listFilters.includeEmptyDivisions === false ? 'No' : 'Yes']] : []),
    ...(listFilters && isDemographicReport(job.reportType) ? [['Breakdown', listFilters.showClassDivisionBreakdown ? 'Class & Division' : 'Overall']] : []),
    ...(listFilters?.lastUdiseExportFrom ? [['Last UDISE export from', formatDateOnly(listFilters.lastUdiseExportFrom, 'DD-MM-YYYY')]] : []),
    ...(listFilters?.lastUdiseExportTo ? [['Last UDISE export to', formatDateOnly(listFilters.lastUdiseExportTo, 'DD-MM-YYYY')]] : []),
    ...(population ? [['Population', population]] : []),
    ...(job.request.ageAsOf
      ? [['Age as of', formatDateOnly(job.request.ageAsOf)]]
      : []),
    ...(job.reportType === 'LeftStudentList'
      ? [['Exit dates', formatReportExitDates(job.request)]]
      : []),
    ...(isBirthday ? [['Birthday dates', formatReportBirthdayDates(job.request)]] : []),
    ...(admissionDates ? [['Activation dates', admissionDates]] : []),
    ...(job.reportType === 'AdmissionCategoryList' && !listFilters
      ? [['Admission category', admissionCategory]]
      : []),
    ...(job.request.studentId && job.reportType !== 'StudentDetailForm'
      ? [['Student filter', 'One selected student']]
      : []),
    ...(job.request.status ? [['Status filter', job.request.status]] : []),
  ];
  return (
    <CustomDialog
      open
      title="Report Request Scope"
      titleInfo="This is the scope saved with this generated report, independent of the current global year. Labels are resolved only within your current access."
      handleClose={onClose}
      hasForm={false}
      guardUnsavedChanges={false}
      maxWidth="sm"
    >
      <DialogScrollContent>
        <FormSectionCard
          title="Saved Request"
          icon={GlobalIcons.report}
          descriptionTooltip="Generation and regeneration use this saved scope. Current policy and access are rechecked before creating or downloading a file."
        >
          {options.isError && (
            <Typography role="alert" variant="body2" color="error.main">
              Academic labels could not be loaded. Saved filters remain intact.
            </Typography>
          )}
          <Stack
            spacing={1}
            role="region"
            aria-label="Saved report scope"
            aria-busy={options.isFetching}
            sx={skeletonReducedMotionSx}
          >
            {facts.map(([label, value]) => (
              <Stack key={label} spacing={0.25}>
                <Typography variant="caption" color="text.secondary">
                  {label}
                </Typography>
                {value === undefined ? (
                  <Skeleton width="50%" height={22} />
                ) : (
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {value}
                  </Typography>
                )}
              </Stack>
            ))}
          </Stack>
        </FormSectionCard>
      </DialogScrollContent>
      <DialogActions>
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
