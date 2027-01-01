import { employeeApi, employeePayrollInvalidationTags } from './employeeApi';

export type PayrollProfileDetails = {
  bankDetails: {
    bankName: string;
    branchName: string;
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
  };
  statutoryIdentifiers: { epfNumber: string; uanNumber: string };
  attendanceIntegration: { punchId: string; totalWorkingHourPerMonth: number | null };
};

export type PayrollProfileDetailsPatch = Partial<PayrollProfileDetails>;

export const buildPayrollProfileDetailsRequest = (
  employeeId: string,
  body: PayrollProfileDetailsPatch
) => ({ url: `/employees/${employeeId}/payroll/profile-details`, method: 'PATCH', body });

export const payrollProfileApi = employeeApi.injectEndpoints({
  endpoints: (builder) => ({
    decidePayrollBankChange: builder.mutation<
      void,
      { employeeId: string; requestId: string; approve: boolean }
    >({
      query: ({ employeeId, requestId, approve }) => ({
        url: `/employees/${employeeId}/payroll/bank-changes/${requestId}/decision`,
        method: 'POST',
        body: JSON.stringify(approve),
        headers: { 'Content-Type': 'application/json' },
      }),
      invalidatesTags: employeePayrollInvalidationTags,
    }),
    updatePayrollProfileDetails: builder.mutation<
      void,
      { employeeId: string; body: PayrollProfileDetailsPatch }
    >({
      query: ({ employeeId, body }) => buildPayrollProfileDetailsRequest(employeeId, body),
      invalidatesTags: employeePayrollInvalidationTags,
    }),
  }),
  overrideExisting: false,
});

export const { useUpdatePayrollProfileDetailsMutation, useDecidePayrollBankChangeMutation } =
  payrollProfileApi;
