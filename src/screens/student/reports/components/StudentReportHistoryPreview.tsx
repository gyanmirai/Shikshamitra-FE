import type { RootState } from 'src/redux/store';
import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { useSelector } from 'react-redux';
import { formatDateOnly } from 'src/utils/date-only';
import { hasGrantedPermission } from 'src/utils/permissions';

import ScopedStudentReportPreview from './ScopedStudentReportPreview';
import { studentReportJobFormat } from '../utils/student-report-file';
import { useStudentReportScopeOptions } from '../hooks/use-student-report-scope-options';
import {
  studentListScopeLabels,
  studentListFilterDescriptions,
} from '../utils/student-list-report-model';
import {
  studentReportTitle,
  formatReportExitDates,
  reportRegenerationInput,
  formatReportBirthdayDates,
  formatReportAdmissionDates,
  reportAdmissionTrackLabels,
} from '../utils/compliance-report-model';

function savedScopeLabel(
  id: string | undefined,
  options: { id: string; name: string }[] | undefined,
  fallback: string
) {
  if (!id) return undefined;
  return options?.find((option) => option.id === id)?.name ?? fallback;
}

export default function StudentReportHistoryPreview({
  job,
  onClose,
  onDownload,
  isDownloading,
}: {
  job: RecordsReportJob;
  onClose: () => void;
  onDownload?: () => void | Promise<void>;
  isDownloading: boolean;
}) {
  const request = reportRegenerationInput(job.request);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canReadOptions = hasGrantedPermission(
    permissions,
    job.reportType === 'BirthdayWishList'
      ? 'Students.Records.Birthdays.View'
      : 'Students.Records.StudentList.View'
  );
  const options = useStudentReportScopeOptions(
    job.reportType,
    request.academicYearId,
    canReadOptions
  );
  const academic = canReadOptions ? options.currentData : undefined;
  const admissionDates = formatReportAdmissionDates(request);
  const scopeLabel = [
    request.academicYearId
      ? savedScopeLabel(request.academicYearId, academic?.academicYears, 'Selected academic year')
      : 'All permitted academic years',
    ...(request.listFilters
      ? [
          ...studentListScopeLabels(request.listFilters, academic?.boards ?? [], 'boardIds'),
          ...studentListScopeLabels(request.listFilters, academic?.mediums ?? [], 'mediumIds', [
            academic?.boards ?? [],
          ]),
          ...studentListScopeLabels(request.listFilters, academic?.standards ?? [], 'standardIds', [
            academic?.mediums ?? [],
            academic?.boards ?? [],
          ]),
          ...studentListScopeLabels(request.listFilters, academic?.divisions ?? [], 'divisionIds', [
            academic?.standards ?? [],
            academic?.mediums ?? [],
            academic?.boards ?? [],
          ]),
          ...studentListFilterDescriptions(request.reportType, request.listFilters),
        ]
      : [
          savedScopeLabel(request.boardId, academic?.boards, 'Selected board'),
          savedScopeLabel(request.mediumId, academic?.mediums, 'Selected medium'),
          savedScopeLabel(request.standardId, academic?.standards, 'Selected class'),
          savedScopeLabel(request.divisionId, academic?.divisions, 'Selected division'),
        ]),
    request.ageAsOf && `Age as of ${formatDateOnly(request.ageAsOf)}`,
    job.reportType === 'BirthdayWishList' && `Birthday dates ${formatReportBirthdayDates(request)}`,
    job.reportType === 'LeftStudentList' && `Exit dates ${formatReportExitDates(request)}`,
    admissionDates && `Activation dates ${admissionDates}`,
    request.admissionTrack &&
      `Admission category ${reportAdmissionTrackLabels[request.admissionTrack]}`,
    request.studentId && 'One selected student',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ScopedStudentReportPreview
      request={request}
      title={studentReportTitle(job.reportType)}
      scopeLabel={scopeLabel}
      format={studentReportJobFormat(job)}
      readOnly
      onClose={onClose}
      onDownload={onDownload}
      isDownloading={isDownloading}
    />
  );
}
