import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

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

export const attendanceRegisterReadTags = [
  employeeType.attendance,
  employeeType.employee,
  employeeType.attendanceRule,
  employeeType.runPayroll,
  employeeType.salarySlip,
];

// Direct entry needs this read before the staff directory and attendance editors load.
export const attendanceRegisterApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getGroupedAttendanceRegister: builder.query({
      query: (params: GetGroupedAttendanceRegisterParams) => ({
        url: '/hr/attendance/register/grouped',
        method: 'GET',
        timeout: 30_000,
        params: buildAttendanceRegisterParams(params),
      }),
      providesTags: attendanceRegisterReadTags,
    }),
  }),
});

export const { useGetGroupedAttendanceRegisterQuery, useLazyGetGroupedAttendanceRegisterQuery } =
  attendanceRegisterApi;
