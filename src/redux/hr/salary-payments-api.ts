import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

import { saveExport } from './hr-export-download';

export type SalaryBankSheetIssue =
  | 'CORRECTION_PENDING'
  | 'NOTHING_TO_PAY'
  | 'BANK_DETAILS_MISSING'
  | 'ACCOUNT_HOLDER_MISSING'
  | 'ACCOUNT_NUMBER_INVALID'
  | 'IFSC_INVALID';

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
};

export type SalaryPaymentOutcome =
  'RECORDED' | 'ALREADY_PAID' | 'OWN_PAYSLIP' | 'CORRECTION_PENDING' | 'CHANGED' | 'NOT_AVAILABLE';

export type SalaryPaymentResult = {
  documentId: string;
  employeeName: string | null;
  outcome: SalaryPaymentOutcome;
};

type Selection = { monthYear: string; documentIds: string[] };

export const salaryPaymentsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getSalaryPayments: builder.query<{ monthYear: string; items: SalaryPayment[] }, string>({
      query: (monthYear) => ({ url: '/payroll/salary-payments', params: { monthYear } }),
      providesTags: [employeeType.salarySlip],
    }),
    // The file holds full account numbers, so it goes straight to the browser and never into the store.
    downloadSalaryBankSheet: builder.mutation<void, Selection & { receive: (file: Blob) => void }>({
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
  }),
});

export const {
  useGetSalaryPaymentsQuery,
  useDownloadSalaryBankSheetMutation,
  useRecordSalaryPaymentsMutation,
} = salaryPaymentsApi;
