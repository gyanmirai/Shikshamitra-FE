import type {
  AttendanceMetrics,
  AttendanceRegisterRequest,
} from 'src/redux/student/attendance-management/types';
import type {
  AttendanceReportType,
  AttendanceReportFormat,
  AttendanceReportGender,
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
    name: 'Eligible Attendance Register',
    description: 'Review attendance credit and recording completeness for eligible school days.',
    icon: 'mdi:clipboard-text-outline',
    categoryId: 'registers',
    period: 'register',
    fileName: 'eligible-attendance-register',
  },
  DailyStrengthAttendanceSummary: {
    name: 'Daily Strength & Attendance Summary',
    description:
      'See eligible student strength, submitted attendance and recording gaps by class and division for one day.',
    icon: 'mdi:calendar-check-outline',
    categoryId: 'daily-summaries',
    period: 'daily',
    fileName: 'daily-strength-attendance-summary',
  },
  DailyStrengthGenderSummary: {
    name: 'Daily Strength & Gender Summary',
    description:
      'See the same daily attendance breakdown by gender, including students whose gender is not recorded.',
    icon: 'mdi:chart-box-outline',
    categoryId: 'daily-summaries',
    period: 'daily',
    fileName: 'daily-strength-gender-summary',
  },
  MonthlyStrengthAttendanceSummary: {
    name: 'Monthly Strength & Attendance Summary',
    description:
      'Compare opening and closing strength, attendance student-days, and attendance percentage for a month.',
    icon: 'mdi:calendar-check-outline',
    categoryId: 'monthly-summaries',
    period: 'month',
    fileName: 'monthly-strength-attendance-summary',
  },
  MonthlyStrengthSummary: {
    name: 'Monthly Strength Summary',
    description:
      'See opening and closing eligible student strength by class and division for a month.',
    icon: 'mdi:chart-box-outline',
    categoryId: 'monthly-summaries',
    period: 'month',
    fileName: 'monthly-strength-summary',
  },
  MonthlyStrengthSummaryDateRange: {
    name: 'Monthly Strength Summary (Date Range)',
    description:
      'See opening and closing strength month by month within a selected academic-year date range.',
    icon: 'mdi:calendar-range-outline',
    categoryId: 'monthly-summaries',
    period: 'monthly-range',
    fileName: 'monthly-strength-summary-date-range',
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
  gender?: AttendanceReportGender
): AttendanceReportRequest {
  const period = attendanceReportDefinitions[reportType]?.period;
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
    report: isRegister ? undefined : request?.reportType,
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
    belowTarget: isRegister && request?.belowTargetOnly ? '1' : undefined,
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
    targetState:
      row.isBelowThreshold === true
        ? 'Below school target'
        : row.isBelowThreshold === false && row.percentage != null
          ? 'Meets school target'
          : '—',
  };
}
