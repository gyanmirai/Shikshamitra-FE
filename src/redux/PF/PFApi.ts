import { employeeType } from 'src/redux/tagTypes';

import { employeeApi } from '../hr/employeeApi';

export type PfRuleOption = {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo?: string | null;
  employeePercentage: number;
  employerPercentage: number;
};

export const pfApi = employeeApi.injectEndpoints({
  endpoints: (builder) => ({
    getPF: builder.query({
      query: ({ academicYearId, ...params }) => ({
        url: '/payroll/pf-rules',
        method: 'GET',
        params: { academicYearId, ...params },
      }),
      providesTags: [employeeType.pf],
    }),
    getPFRule: builder.query<PfRuleOption, string>({
      query: (id) => ({ url: `/payroll/pf-rules/${id}` }),
      providesTags: [employeeType.pf],
    }),

    addPF: builder.mutation({
      query: ({ body, academicYearId }) => ({
        url: '/payroll/pf-rules',
        method: 'POST',
        body,
        params: { academicYearId },
      }),
      invalidatesTags: [employeeType.pf],
    }),

    updatePF: builder.mutation({
      query: ({ id, body }) => ({
        url: `/payroll/pf-rules/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: [employeeType.pf],
    }),

    deletePF: builder.mutation({
      query: (id) => ({
        url: `/payroll/pf-rules/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [employeeType.pf],
    }),
  }),
});

export const {
  useGetPFQuery,
  useLazyGetPFQuery,
  useGetPFRuleQuery,
  useAddPFMutation,
  useUpdatePFMutation,
  useDeletePFMutation,
} = pfApi;
