import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

export const FinalSettlementNotice = { None: 0, DeductFromPay: 1, PayInLieu: 2 } as const;

export interface FinalSettlementLine {
  name: string;
  amount: number;
  isEarning: boolean;
  reason: string;
  earningComponentId: string | null;
}

interface FinalSettlementTerms {
  leaveDays: number;
  leaveComponentId: string | null;
  notice: (typeof FinalSettlementNotice)[keyof typeof FinalSettlementNotice];
  noticeDays: number;
  noticeComponentId: string | null;
  lines: FinalSettlementLine[];
}

export interface FinalSettlementRecord extends FinalSettlementTerms {
  id: string;
  lastDay: string;
  payMonth: string;
  leaveAmount: number;
  noticeAmount: number;
  total: number;
  concurrencyStamp: string;
}

export interface FinalSettlement {
  lastDay: string;
  payMonth: string | null;
  paidAfterExitMonth: boolean;
  dailyRate: number | null;
  leaveDaysAvailable: number;
  suggestedLeaveDays: number;
  pendingLeaveDays: number;
  leaveYearClosed: boolean;
  agreedNoticeDays: number | null;
  noticeGivenOn: string | null;
  noticeDaysShort: number | null;
  current: FinalSettlementRecord | null;
  payroll: { netPay: number; blockingIssues: string[] } | null;
  locked: FinalSettlementRecord[];
}

export type SaveFinalSettlement = FinalSettlementTerms & { concurrencyStamp: string | null };

const settlementPath = (employeeId: string) =>
  `/employees/${encodeURIComponent(employeeId)}/final-settlement`;

const staffFinalSettlementApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStaffFinalSettlement: builder.query<FinalSettlement, string>({
      query: settlementPath,
      providesTags: [employeeType.employee, employeeType.runPayroll],
      keepUnusedDataFor: 0,
    }),
    saveStaffFinalSettlement: builder.mutation<
      FinalSettlement,
      { employeeId: string; body: SaveFinalSettlement }
    >({
      query: ({ employeeId, body }) => ({ url: settlementPath(employeeId), method: 'PUT', body }),
      // A rejected save can mean another person changed the settlement, so read it again.
      invalidatesTags: [employeeType.employee, employeeType.runPayroll],
    }),
    withdrawStaffFinalSettlement: builder.mutation<
      FinalSettlement,
      { employeeId: string; concurrencyStamp: string }
    >({
      query: ({ employeeId, concurrencyStamp }) => ({
        url: settlementPath(employeeId),
        method: 'DELETE',
        params: { concurrencyStamp },
      }),
      invalidatesTags: [employeeType.employee, employeeType.runPayroll],
    }),
  }),
});

export const {
  useGetStaffFinalSettlementQuery,
  useSaveStaffFinalSettlementMutation,
  useWithdrawStaffFinalSettlementMutation,
} = staffFinalSettlementApi;
