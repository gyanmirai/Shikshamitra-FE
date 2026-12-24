import type {
  AttendanceMetrics,
  AttendanceRegisterRequest,
} from 'src/redux/student/attendance-management/types';
import type {
  AttendanceReportType,
  AttendanceReportFormat,
  AttendanceReportGender,
  AttendanceReportCriteria,
  AttendanceReportRequest,
} from 'src/redux/student/attendance-management/report-api';

import dayjs from 'dayjs';
import { studentPaths } from 'src/constants/student-menu';
import { attendancePercentage } from 'src/redux/student/attendance-management/types';

import { recordsQueryUrl } from '../../records/records-url-state';

export const registerReportType = 'EligibleRegister';
export type AttendanceReportPeriod = 'register' | 'daily' | 'month' | 'monthly-range';

export const attendanceReportDefinitions = {
  EligibleRegister: {
    name: 'Student Attendance Register',
    description: 'Review attendance credit and recording completeness for eligible school days.',
    icon: 'mdi:clipboard-text-outline',
    categoryId: 'registers',
    period: 'register',
    fileName: 'student-attendance-register',
  },
  DailyStrengthAttendanceSummary: {
    name: 'Daily Attendance Summary',
    description:
      'See eligible student strength, submitted attendance and recording gaps by class and division for one day.',
    icon: 'mdi:calendar-check-outline',
    categoryId: 'daily-summaries',
    period: 'daily',
    fileName: 'daily-attendance-summary',
  },
  DailyStrengthGenderSummary: {
    name: 'Daily Attendance by Gender',
    description:
      'See the same daily attendance breakdown by gender, including students whose gender is not recorded.',
    icon: 'mdi:chart-box-outline',
    categoryId: 'daily-summaries',
    period: 'daily',
    fileName: 'daily-attendance-by-gender',
  },
  MonthlyStrengthAttendanceSummary: {
    name: 'Monthly Attendance Summary',
    description:
      'Compare opening and closing strength, attendance student-days, and attendance percentage for a month.',
    icon: 'mdi:calendar-check-outline',
    categoryId: 'monthly-summaries',
    period: 'month',
    fileName: 'monthly-attendance-summary',
  },
  MonthlyStrengthSummary: {
    name: 'Monthly Student Strength',
    description:
      'See opening and closing eligible student strength by class and division for a month.',
    icon: 'mdi:chart-box-outline',
    categoryId: 'monthly-summaries',
    period: 'month',
    fileName: 'monthly-student-strength',
  },
  MonthlyStrengthSummaryDateRange: {
    name: 'Student Strength Trend',
    description:
      'See opening and closing strength month by month within a selected academic-year date range.',
    icon: 'mdi:calendar-range-outline',
    categoryId: 'monthly-summaries',
    period: 'monthly-range',
    fileName: 'student-strength-trend',
  },
} satisfies Record<
  AttendanceReportType,
  {
    name: string;
    description: string;
    icon: string;
    categoryId: string;
    period: AttendanceReportPeriod;
    fileName: string;
  }
>;
export const attendanceReportTypes = Object.keys(
  attendanceReportDefinitions
) as AttendanceReportType[];

export function readAttendanceReportType(type?: string | null) {
  return attendanceReportTypes.find((reportType) => reportType === type);
}

export const attendanceGenderOptions: { value: AttendanceReportGender; label: string }[] = [
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
  { value: 'Other', label: 'Other' },
  { value: 'NotRecorded', label: 'Not recorded' },
];

export function readAttendanceReportGender(value: string | null) {
  return attendanceGenderOptions.find((option) => option.value === value)?.value;
}

export function attendanceReportRequest(
  scope: Omit<AttendanceRegisterRequest, 'skipCount' | 'maxResultCount'>,
  reportType: AttendanceReportType,
  format: AttendanceReportFormat,
  gender?: AttendanceReportGender,
  criteria?: AttendanceReportCriteria
): AttendanceReportRequest {
  const period = attendanceReportDefinitions[reportType]?.period;
  if (criteria) {
    const { boardId, educationMediumId, standardId, divisionId, ...base } = scope;
    return { ...attendanceReportRequest(base, reportType, format), reportType, belowTargetOnly: false, criteria };
  }
  if (period === 'register') return { ...scope, format };
  const request = { ...scope, reportType, format, belowTargetOnly: false };
  if (period === 'daily') return { ...request, endDate: scope.startDate };
  if (period === 'month' && scope.startDate) {
    const month = dayjs(scope.startDate);
    return {
      ...request,
      gender,
      startDate: month.startOf('month').format('YYYY-MM-DD'),
      endDate: month.endOf('month').format('YYYY-MM-DD'),
    };
  }
  return { ...request, gender };
}

const historyKeys = ['type', 'search', 'page', 'size', 'sort', 'direction'];

function attendanceHistoryQuery(params: Pick<URLSearchParams, 'get'>) {
  const query = new URLSearchParams();
  historyKeys.forEach((key) => {
    const value = params.get(key);
    if (value) query.set(key, value);
  });
  return query.toString();
}

export function attendanceHistoryHref(savedQuery: string) {
  const query = attendanceHistoryQuery(new URLSearchParams(savedQuery));
  return recordsQueryUrl(studentPaths.attendance.reports, query, {});
}

export function attendancePickerHref(
  request?: AttendanceReportRequest,
  historyParams?: Pick<URLSearchParams, 'get'>
) {
  const period = attendanceReportDefinitions[request?.reportType ?? registerReportType]?.period;
  const isRegister = period === 'register';
  return recordsQueryUrl(studentPaths.attendance.reports, '', {
    view: 'picker',
    report: request ? request.reportType ?? registerReportType : undefined,
    history: historyParams && attendanceHistoryQuery(historyParams),
    year: request?.academicYearId,
    board: request?.boardId,
    medium: request?.educationMediumId,
    class: request?.standardId,
    division: request?.divisionId,
    attendanceDate: period === 'daily' ? request?.startDate.slice(0, 10) : undefined,
    month: period === 'month' ? request?.startDate.slice(0, 7) : undefined,
    monthlyFrom: period === 'monthly-range' ? request?.startDate.slice(0, 10) : undefined,
    monthlyTo: period === 'monthly-range' ? request?.endDate.slice(0, 10) : undefined,
    from: isRegister ? request?.startDate.slice(0, 10) : undefined,
    to: isRegister ? request?.endDate.slice(0, 10) : undefined,
    gender:
      period === 'month' || period === 'monthly-range' ? (request?.gender ?? undefined) : undefined,
    boards: request?.criteria?.boardIds.join(',') || undefined,
    mediums: request?.criteria?.mediumIds.join(',') || undefined,
    classes: request?.criteria?.classIds.join(',') || undefined,
    divisions: request?.criteria?.divisionIds.join(',') || undefined,
    genders: request?.criteria?.genders.join(',') || undefined,
    attendanceStatuses: request?.criteria?.attendanceStatuses.join(',') || undefined,
    recordingStatuses: request?.criteria?.recordingStatuses.join(',') || undefined,
    belowTarget: undefined,
    assignedOnly: request?.assignedClassesOnly ? '1' : undefined,
    format: request?.format,
  });
}

export function attendanceRegisterDisplayRow(row: AttendanceMetrics) {
  return {
    ...row,
    percentageLabel: attendancePercentage(row.percentage),
    completion: `${row.recordedDays}/${row.expectedDays}`,
    calculationState: row.isProvisional
      ? 'Provisional'
      : row.expectedDays === 0
        ? 'Not expected'
        : 'Complete',
  };
}
