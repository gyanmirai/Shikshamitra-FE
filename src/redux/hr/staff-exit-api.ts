import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

export const ExitCorrectionType = { ChangeLastDay: 1, UndoExit: 2 } as const;
export const ExitCorrectionStatus = { Pending: 1, Approved: 2, Declined: 3 } as const;

export interface StaffExitImpact {
  lastDay: string;
  attendanceAfterLastDayCount: number;
  firstAttendanceAfterLastDay: string | null;
  lastAttendanceAfterLastDay: string | null;
  leaves: {
    startDate: string;
    endDate: string;
    status: string;
    action: 'CANCEL' | 'SHORTEN' | 'CREDIT_REVIEW' | 'UNCHANGED';
  }[];
  paidMonths: { month: string; isPaid: boolean; paidUntil: string | null }[];
  openSettlementMonth: string | null;
  lockedSettlementMonths: string[];
}

export interface StaffExitCorrection {
  id: string;
  type: (typeof ExitCorrectionType)[keyof typeof ExitCorrectionType];
  status: (typeof ExitCorrectionStatus)[keyof typeof ExitCorrectionStatus];
  previousLastDay: string;
  newLastDay: string | null;
  reason: string;
  requestedAt: string;
  requestedByMe: boolean;
  decidedAt: string | null;
  decisionRemarks: string | null;
  signInOff: boolean;
}

const exitCorrectionsPath = (employeeId: string) =>
  `/employees/${encodeURIComponent(employeeId)}/exit-corrections`;

const staffExitApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStaffExitImpact: builder.query<StaffExitImpact, { employeeId: string; lastDay: string }>({
      query: ({ employeeId, lastDay }) => ({
        url: `${exitCorrectionsPath(employeeId)}/impact`,
        params: { lastDay },
      }),
      keepUnusedDataFor: 0,
    }),
    getStaffExitCorrections: builder.query<StaffExitCorrection[], string>({
      query: exitCorrectionsPath,
      providesTags: [employeeType.employee],
    }),
    requestStaffExitCorrection: builder.mutation<
      StaffExitCorrection,
      {
        employeeId: string;
        body: { type: StaffExitCorrection['type']; lastDay: string | null; reason: string };
      }
    >({
      query: ({ employeeId, body }) => ({
        url: exitCorrectionsPath(employeeId),
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => (error ? [] : [employeeType.employee]),
    }),
    decideStaffExitCorrection: builder.mutation<
      StaffExitCorrection,
      { employeeId: string; id: string; approve: boolean; remarks: string }
    >({
      query: ({ employeeId, id, approve, remarks }) => ({
        url: `${exitCorrectionsPath(employeeId)}/${id}/decision`,
        method: 'POST',
        body: { approve, remarks },
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [employeeType.employee, employeeType.hrDashboard, employeeType.runPayroll],
    }),
    restoreStaffSignIn: builder.mutation<void, string>({
      query: (employeeId) => ({
        url: `${exitCorrectionsPath(employeeId)}/restore-sign-in`,
        method: 'POST',
      }),
      invalidatesTags: (_result, error) => (error ? [] : [employeeType.employee]),
    }),
  }),
});

export const {
  useGetStaffExitImpactQuery,
  useGetStaffExitCorrectionsQuery,
  useRequestStaffExitCorrectionMutation,
  useDecideStaffExitCorrectionMutation,
  useRestoreStaffSignInMutation,
} = staffExitApi;
