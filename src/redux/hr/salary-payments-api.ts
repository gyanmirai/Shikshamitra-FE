import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

import { saveExport } from './hr-export-download';

export type SalaryBankSheetIssue =
  | 'EXCEPTION_PENDING'
  | 'CORRECTION_PENDING'
  | 'NOTHING_TO_PAY'
  | 'BANK_DETAILS_MISSING'
  | 'ACCOUNT_HOLDER_MISSING'
  | 'ACCOUNT_NUMBER_INVALID'
  | 'IFSC_INVALID';

export type SalaryPaymentException = {
  id: string;
  kind: 'RETURNED' | 'INCORRECT' | 'UNKNOWN';
  reason: string;
  openedAt: string;
  canResolve: boolean;
  resolution: 'CONFIRMED' | 'UNPAID' | null;
  resolutionNote: string | null;
  reference: string | null;
  resolvedAt: string | null;
};

type PaymentCommand = { documentId: string; idempotencyKey: string };
export type OpenException = PaymentCommand & Pick<SalaryPaymentException, 'kind' | 'reason'>;
export type ResolveException = PaymentCommand & {
  id: string;
  resolutionNote: string;
  reference: string;
} & ({ resolution: 'CONFIRMED'; paidAt: string } | { resolution: 'UNPAID' });

export type SalaryPayment = {
  documentId: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string | null;
  netPay: number;
  isPaid: boolean;
  paidAt: string | null;
  paymentReference: string | null;
  bankName: string | null;
  maskedAccountNumber: string | null;
  ifscCode: string | null;
  sheetIssue: SalaryBankSheetIssue | null;
  correctionPending: boolean;
  isOwnPayslip: boolean;
  bankDetailsChanged: boolean;
  bankRevision: string | null;
  canOpenException: boolean;
  paymentException: SalaryPaymentException | null;
};

export type SalaryPaymentOutcome =
  | 'RECORDED'
  | 'ALREADY_PAID'
  | 'OWN_PAYSLIP'
  | 'CORRECTION_PENDING'
  | 'CHANGED'
  | 'NOT_AVAILABLE'
  | 'EXCEPTION_PENDING';

export type SalaryPaymentResult = {
  documentId: string;
  employeeName: string | null;
  outcome: SalaryPaymentOutcome;
};

export type SalaryPaymentFilter = {
  column: string;
  type: string;
  value: string;
  maximum?: string;
};

type PaymentCriteria = { monthYear: string; search?: string; filters?: SalaryPaymentFilter[] };
export type SalaryPaymentQuery = PaymentCriteria & {
  status: 'all' | 'unpaid' | 'paid' | 'review';
  skipCount: number;
  maxResultCount: number;
  sorting?: string;
};
export type SalaryPaymentSelectionRequest = PaymentCriteria & { documentIds?: string[] };
export type SalaryPaymentSelection = {
  monthYear: string;
  totalCount: number;
  items: SalaryPayment[];
};
export type SalaryPaymentPage = SalaryPaymentSelection & {
  summary: {
    unpaid: number;
    paid: number;
    review: number;
    unpaidNetPay: number;
    paidNetPay: number;
    reviewNetPay: number;
  };
};

/** Keep the access boundary in the RTK cache key only. ASP.NET binds indexed filter fields. */
export function salaryPaymentParams({
  accessKey,
  filters,
  ...query
}: SalaryPaymentQuery & { accessKey: string }) {
  const params: Record<string, string | number> = { ...query };
  filters?.forEach((filter, index) => {
    Object.entries(filter).forEach(([name, value]) => {
      params[`filters[${index}].${name}`] = value;
    });
  });
  return params;
}

type Selection = { monthYear: string; documentIds: string[] };
export type BankSheet = Selection & {
  bankRevisions: Record<string, string>;
  confirmChangedDetails: boolean;
  receive: (file: Blob) => void;
};

export const salaryPaymentsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getSalaryPayments: builder.query<SalaryPaymentPage, SalaryPaymentQuery & { accessKey: string }>(
      {
        query: (args) => ({
          url: '/payroll/salary-payments',
          params: salaryPaymentParams(args),
          cache: 'no-store',
        }),
        providesTags: [employeeType.salarySlip, employeeType.employee],
        keepUnusedDataFor: 0,
      }
    ),
    selectSalaryPayments: builder.mutation<SalaryPaymentSelection, SalaryPaymentSelectionRequest>({
      query: (body) => ({
        url: '/payroll/salary-payments/selection',
        method: 'POST',
        body,
        cache: 'no-store',
      }),
    }),
    // The file holds full account numbers, so it goes straight to the browser and never into the store.
    downloadSalaryBankSheet: builder.mutation<void, BankSheet>({
      extraOptions: { binaryDownload: true },
      async queryFn({ receive, ...body }, { signal }, _options, baseQuery) {
        const result = await baseQuery({
          url: '/payroll/salary-payments/bank-sheet',
          method: 'POST',
          body,
          cache: 'no-store',
        });
        if (result.error) return { error: result.error };
        return saveExport(result.data, { id: body.monthYear, format: 'excel', receive }, signal);
      },
    }),
    recordSalaryPayments: builder.mutation<
      { items: SalaryPaymentResult[] },
      Selection & { idempotencyKey: string; paidAt: string; reference: string }
    >({
      query: (body) => ({ url: '/payroll/salary-payments/record', method: 'POST', body }),
      invalidatesTags: [employeeType.salarySlip, employeeType.runPayroll],
    }),
    openSalaryPaymentException: builder.mutation<SalaryPaymentException, OpenException>({
      query: (body) => ({ url: '/payroll/salary-payments/exceptions', method: 'POST', body }),
      invalidatesTags: [employeeType.salarySlip, employeeType.runPayroll],
    }),
    resolveSalaryPaymentException: builder.mutation<SalaryPaymentException, ResolveException>({
      query: ({ id, ...body }) => ({
        url: `/payroll/salary-payments/exceptions/${encodeURIComponent(id)}/resolve`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [employeeType.salarySlip, employeeType.runPayroll],
    }),
  }),
});

export const {
  useGetSalaryPaymentsQuery,
  useSelectSalaryPaymentsMutation,
  useDownloadSalaryBankSheetMutation,
  useRecordSalaryPaymentsMutation,
  useOpenSalaryPaymentExceptionMutation,
  useResolveSalaryPaymentExceptionMutation,
} = salaryPaymentsApi;
