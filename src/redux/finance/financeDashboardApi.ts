import type { PaymentMethod } from 'src/enums/finance-payment-method';

import { financeModuleApi } from './financeModuleApi';

export type FinanceDashboardClass = {
  classId: string | null;
  className: string;
  boardId: string | null;
  mediumId: string | null;
  boardMedium: string | null;
  outstanding: number;
  overdue: number;
  studentsWithOverdueFees: number;
  separateCharges: number | null;
};

export type FinanceDashboardAgingBucket = {
  minimumDaysOverdue: number;
  maximumDaysOverdue: number | null;
  outstanding: number;
};

export type FinanceDashboardBalances = {
  outstanding: number;
  overdue: number;
  studentsWithOverdueFees: number;
  classes: FinanceDashboardClass[];
  overdueAging?: FinanceDashboardAgingBucket[];
};

export type FinanceDashboardWork = {
  kind:
    | 'chargeReview'
    | 'concessionReview'
    | 'refundReview'
    | 'adjustmentReview'
    | 'refundFailed'
    | 'refundPayment';
  count: number;
  amount: number | null;
};

export type FinanceDashboardAcademicClass = {
  classId: string;
  className: string;
  boardId: string;
  mediumId: string;
  boardMedium: string;
  boardName?: string;
  mediumName?: string;
};

export type FinanceDashboardAcademicDivision = {
  divisionId: string;
  classId: string;
  name: string;
};

type FinanceDashboardOverview = {
  academicDivisions?: FinanceDashboardAcademicDivision[] | null;
  academicClasses?: FinanceDashboardAcademicClass[] | null;
  balances: FinanceDashboardBalances | null;
  work: FinanceDashboardWork[];
  reviewWork?: FinanceDashboardWork[];
  refundsAwaitingPayment: FinanceDashboardWork | null;
};

export type FinanceDashboardActivity = {
  confirmedFees: number | null;
  paidRefunds?: number | null;
  yearWideAccounts?: boolean | null;
  receiptCount: number | null;
  days: { date: string; amount: number }[];
  paymentMethods: { method: PaymentMethod; amount: number }[];
  confirmedIncome: number | null;
  confirmedExpenses: number | null;
  netMovement: number | null;
  accountEntryCount: number | null;
  collectionsUnavailable: string | null;
};

export type FinanceDashboardScope = {
  boardId?: string;
  mediumId?: string;
  classId?: string;
  divisionId?: string;
};
type DashboardContext = FinanceDashboardScope & {
  academicYearId: string;
  scopeKey: string;
  roleView?: boolean;
};
type DashboardPeriod = DashboardContext & { from: string; to: string };
type DashboardOverviewQuery = DashboardContext &
  (Pick<DashboardPeriod, 'from' | 'to'> | { from?: never; to?: never });

export const financeDashboardApi = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    getFinanceDashboardOverview: builder.query<FinanceDashboardOverview, DashboardOverviewQuery>({
      query: ({ academicYearId, from, to, boardId, mediumId, classId, divisionId, roleView }) => ({
        url: '/finance/dashboard/overview',
        params: { academicYearId, from, to, boardId, mediumId, classId, divisionId, roleView },
      }),
      keepUnusedDataFor: 0,
    }),
    getFinanceDashboardActivity: builder.query<FinanceDashboardActivity, DashboardPeriod>({
      query: ({ academicYearId, from, to, boardId, mediumId, classId, divisionId, roleView }) => ({
        url: '/finance/dashboard/activity',
        params: { academicYearId, from, to, boardId, mediumId, classId, divisionId, roleView },
      }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetFinanceDashboardOverviewQuery, useGetFinanceDashboardActivityQuery } =
  financeDashboardApi;

export type { FinanceDashboardOverview };
