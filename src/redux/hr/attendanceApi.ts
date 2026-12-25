import { academicType, employeeType, workShiftType } from 'src/redux/tagTypes';

import { employeeApi } from './employeeApi';

export type AttendanceUploadPreview = {
  previewToken: string | null;
  canConfirm: boolean;
  payrollMonth?: string | null;
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    createCount: number;
    replaceCount: number;
  };
  rows: {
    rowNumber: number;
    action: 'create' | 'replace' | 'invalid';
    attendanceDate: string;
    employeeCode: string;
    employeeName?: string | null;
    timeIn?: string | null;
    timeOut?: string | null;
    status?: string | null;
    remarks?: string | null;
    errors: string[];
    warnings: string[];
  }[];
};

type AttendanceUploadResult = {
  processedRows: number;
  createdCount: number;
  replacedCount: number;
};

export type PagedResult<T> = {
  items: T[];
  totalCount: number;
};

export interface GetDayAttendanceParams {
  attendanceDate: string;
  department?: string;
  isTeaching?: boolean;
  roleId?: string;
  search?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface TakeAttendanceDayResponse {
  totalCount: number;
  date: string;
  isDayLocked: boolean;
  isHoliday?: boolean;
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
  holidayName?: string | null;
  holidayReason?: string | null;
  items: Array<{
    employeeId: string;
    isTeaching?: boolean;
    isHoliday?: boolean;
    holidayName?: string | null;
    holidayReason?: string | null;
    holidayWorkReason?: string | null;
    isApprovedLeave?: boolean;
    isOwnAttendance?: boolean;
    canEditOwnAttendance?: boolean;
    approvedLeaveId?: string | null;
    approvedLeaveKind?: 'FullDay' | 'HalfDay' | null;
    approvedLeaveLabel?: string | null;
    schoolLocalTimeIn?: string | null;
    schoolLocalTimeOut?: string | null;
    approvedExpectedWorkStart?: string | null;
    approvedExpectedWorkEnd?: string | null;
    hasApprovedShiftRelativeHalfDay?: boolean;
    hasSavedAttendance?: boolean;
    requiresExplicitPunchEdit?: boolean;
    manualCorrectionBlocked?: boolean;
    captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
    source?: string;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export interface LockAttendanceDayParams {
  attendanceDate: string;
}

export interface GetAttendanceRegisterParams {
  startDate: string;
  endDate: string;
  academicYearId?: string;
  educationMediumStageId?: string;
  educationMediumStageIds?: string[];
  sorting?: string;
  employeeId?: string;
  employeeGroup?: 'Teaching' | 'NonTeaching';
  department?: string;
  roleId?: string;
  isTeaching?: boolean;
  status?: 'Present' | 'HalfDayLeave' | 'FullDayLeave';
  payrollState?: 'All' | 'Editable' | 'Locked';
  search?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface GetGroupedAttendanceRegisterParams extends GetAttendanceRegisterParams {
  includeDays?: boolean;
  exceptionFilter?: 'All' | 'NeedsAttention' | 'Absent' | 'HalfDay' | 'MissingPunch' | 'Locked';
}

const compactParams = (params: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );

export const buildAttendanceRegisterParams = (params: GetAttendanceRegisterParams) => {
  const { educationMediumStageIds = [], ...rest } = params;
  return compactParams({
    ...rest,
    ...Object.fromEntries(
      [...new Set(educationMediumStageIds)].map((id, index) => [
        `educationMediumStageIds[${index}]`,
        id,
      ])
    ),
    skipCount: params.skipCount ?? 0,
    maxResultCount: params.maxResultCount ?? 50,
  });
};

export const markAttendanceReadTags = [
  employeeType.attendance,
  employeeType.employee,
  employeeType.attendanceRule,
  workShiftType.workShift,
];

export const attendanceRegisterReadTags = [
  employeeType.attendance,
  employeeType.employee,
  employeeType.attendanceRule,
  employeeType.runPayroll,
  employeeType.salarySlip,
];

export const attendancePayrollInvalidationTags = [
  employeeType.attendance,
  employeeType.runPayroll,
  employeeType.hrDashboard,
  academicType.substitutionAvailability,
  academicType.substitutionAffectedLectures,
  academicType.substitutionSuggestions,
  academicType.substitutionDashboard,
];

export const buildGetDayAttendanceQueryParams = ({
  attendanceDate,
  department,
  isTeaching,
  roleId,
  search,
  skipCount = 0,
  maxResultCount = 50,
}: GetDayAttendanceParams) => ({
  attendanceDate,
  department,
  isTeaching,
  roleId,
  search,
  skipCount,
  maxResultCount,
});

export const attendanceApi = employeeApi.injectEndpoints({
  endpoints: (builder) => ({
    getAttendanceDateWise: builder.query({
      query: ({ attendanceDate, status, page = 1, pageSize = 10, academicYearId, search }) => ({
        url: '/attendance-tracking/date-wise',
        method: 'GET',
        params: { attendanceDate, status, page, pageSize, academicYearId, search },
      }),
      providesTags: [employeeType.attendance],
    }),
    getAttendanceEmployeeWise: builder.query({
      query: ({
        employeeId,
        startDate,
        endDate,
        status,
        page = 1,
        pageSize = 10,
        academicYearId,
        search,
      }) => ({
        url: '/attendance-tracking/employee-wise',
        method: 'GET',
        params: { employeeId, startDate, endDate, status, page, pageSize, academicYearId, search },
      }),
      providesTags: [employeeType.attendance],
    }),

    getPaginatedAttendance: builder.query({
      query: ({ date, page = 0, pageSize = 20, search }) => ({
        url: '/attendance/employees',
        method: 'GET',
        params: { date, page, pageSize, search },
      }),
      providesTags: [employeeType.attendance],
    }),
    updateAttendance: builder.mutation({
      query: (body) => ({
        url: '/attendance/employees',
        method: 'PUT',
        body,
      }),
      invalidatesTags: attendancePayrollInvalidationTags,
    }),
    importAttendance: builder.mutation({
      query: (body) => ({
        url: '/attendance/import',
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        body,
      }),
      invalidatesTags: attendancePayrollInvalidationTags,
    }),
    previewAttendance: builder.mutation<AttendanceUploadPreview, FormData>({
      query: (body) => ({
        url: '/attendance-import/preview',
        method: 'POST',
        body,
      }),
    }),
    confirmAttendance: builder.mutation<AttendanceUploadResult, { previewToken: string }>({
      query: (body) => ({
        url: '/attendance-import/confirm',
        method: 'POST',
        body,
      }),
      invalidatesTags: attendancePayrollInvalidationTags,
    }),
    downloadAttendanceTemplate: builder.mutation({
      query: () => ({
        url: '/attendance-import/template',
        method: 'GET',
        responseHandler: (response) => response.blob(),
      }),
    }),
    saveDayAttendance: builder.mutation({
      query: (body) => ({
        url: '/hr/attendance/take-attendance/day/save',
        method: 'POST',
        body,
      }),
      // A rejected save must not trigger a background read that discards an unsaved draft.
      invalidatesTags: (_result, error) => (error ? [] : attendancePayrollInvalidationTags),
    }),

    lockDayAttendance: builder.mutation({
      query: ({ attendanceDate }: LockAttendanceDayParams) => ({
        url: '/hr/attendance/take-attendance/day/lock',
        method: 'POST',
        params: { attendanceDate },
      }),
      invalidatesTags: [employeeType.attendance],
    }),
    unlockDayAttendance: builder.mutation({
      query: ({ attendanceDate }: LockAttendanceDayParams) => ({
        url: '/hr/attendance/take-attendance/day/lock',
        method: 'DELETE',
        params: { attendanceDate },
      }),
      invalidatesTags: [employeeType.attendance],
    }),

    getDayAttendance: builder.query({
      query: (params: GetDayAttendanceParams) => ({
        url: '/hr/attendance/take-attendance/day',
        method: 'GET',
        params: buildGetDayAttendanceQueryParams(params),
      }),
      providesTags: markAttendanceReadTags,
    }),

    getAttendanceRegister: builder.query({
      query: (params: GetAttendanceRegisterParams) => ({
        url: '/hr/attendance/register',
        method: 'GET',
        params: buildAttendanceRegisterParams(params),
      }),
      providesTags: [employeeType.attendance],
    }),
    getGroupedAttendanceRegister: builder.query({
      query: (params: GetGroupedAttendanceRegisterParams) => ({
        url: '/hr/attendance/register/grouped',
        method: 'GET',
        timeout: 30_000,
        params: buildAttendanceRegisterParams(params),
      }),
      providesTags: attendanceRegisterReadTags,
    }),
    adjustAttendanceRegister: builder.mutation({
      query: (body) => ({
        url: '/hr/attendance/register/adjust',
        method: 'POST',
        body,
      }),
      invalidatesTags: [employeeType.attendance, employeeType.runPayroll],
    }),
    bulkAdjustAttendanceRegister: builder.mutation({
      query: (body) => ({
        url: '/hr/attendance/register/bulk-adjust',
        method: 'POST',
        body,
      }),
      invalidatesTags: [employeeType.attendance, employeeType.runPayroll],
    }),
  }),
});

export const {
  useGetAttendanceDateWiseQuery,
  useGetAttendanceEmployeeWiseQuery,
  useLazyGetAttendanceEmployeeWiseQuery,
  useGetPaginatedAttendanceQuery,
  useUpdateAttendanceMutation,
  useImportAttendanceMutation,
  usePreviewAttendanceMutation,
  useConfirmAttendanceMutation,
  useDownloadAttendanceTemplateMutation,
  useSaveDayAttendanceMutation,
  useLockDayAttendanceMutation,
  useUnlockDayAttendanceMutation,
  useGetDayAttendanceQuery,
  useGetAttendanceRegisterQuery,
  useGetGroupedAttendanceRegisterQuery,
  useLazyGetGroupedAttendanceRegisterQuery,
  useAdjustAttendanceRegisterMutation,
  useBulkAdjustAttendanceRegisterMutation,
} = attendanceApi;
