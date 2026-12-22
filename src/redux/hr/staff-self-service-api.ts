import { api } from 'src/redux/service';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';

import type { EmployeeDashboardData } from './employeeApi';

const root = '/staff/self';

export type StaffIssuedPayslip = {
  monthYear: string;
  revision: number;
  issuedAt: string;
};

export const staffSelfServiceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStaffSelfServiceAccess: builder.query<{ attendance: boolean; payslips: boolean }, string>({
      query: (expectedSessionOwner) => ({ url: `${root}/access`, expectedSessionOwner }),
      // Keep only the owner-scoped menu flags warm between opens.
      keepUnusedDataFor: 30,
    }),
    getMyStaffAttendance: builder.query<EmployeeDashboardData, { owner: string; date: string }>({
      query: ({ owner, date }) => ({
        url: `${root}/attendance`,
        params: { date },
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
    }),
    getMyIssuedPayslips: builder.query<
      { items: StaffIssuedPayslip[]; totalCount: number },
      { owner: string; skipCount: number; maxResultCount: number }
    >({
      query: ({ owner, ...params }) => ({
        url: `${root}/payslips`,
        params,
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
    }),
    downloadMyIssuedPayslip: builder.mutation<void, { owner: string; monthYear: string }>({
      async queryFn({ owner, monthYear }, _api, _options, baseQuery) {
        const sessionRevision = getAuthSessionCacheRevision();
        const request = {
          url: `${root}/payslips/${encodeURIComponent(monthYear)}/pdf`,
          expectedSessionOwner: owner,
          responseHandler: (response: Response) => (response.ok ? response.blob() : response.text()),
        };
        const result = await baseQuery(request);
        if (result.error) return { error: result.error };
        if (!isAuthSessionOwnerCurrent(sessionRevision, owner)) {
          return { error: { status: 'CUSTOM_ERROR', error: 'The authentication session changed. Please retry the request.' } };
        }
        if (!(result.data instanceof Blob) || result.data.type !== 'application/pdf') {
          return { error: { status: 'CUSTOM_ERROR', error: 'The payslip PDF was unavailable.' } };
        }
        const url = URL.createObjectURL(result.data);
        const download = document.createElement('a');
        download.href = url;
        download.download = `Payslip_${monthYear}.pdf`;
        document.body.append(download);
        download.click();
        download.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        return { data: undefined };
      },
    }),
  }),
});

export const {
  useGetStaffSelfServiceAccessQuery,
  useGetMyStaffAttendanceQuery,
  useGetMyIssuedPayslipsQuery,
  useDownloadMyIssuedPayslipMutation,
} = staffSelfServiceApi;
