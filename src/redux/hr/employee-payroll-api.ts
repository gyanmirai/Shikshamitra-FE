import { employeeType } from 'src/redux/tagTypes';

import { employeeApi } from './employeeApi';
import { loadPayrollComponentOptions } from './payroll-component-options';

import type {
  PayrollComponentOptions,
  PayrollComponentOptionsArgs,
} from './payroll-component-options';

export type PayrollImpactPreview = {
  linkedEmployeeCount: number;
  syncedEmployeeCount: number;
  manualOverrideEmployeeCount: number;
  finalizedSlipCount: number;
  draftSlipCount: number;
  effectiveMonth: string;
  previewHash: string;
  syncedEmployees: { employeeName: string }[];
};

type DeletePreviewArgs = {
  id: string;
  includeEmployees?: boolean;
  skipCount?: number;
  maxResultCount?: number;
};

export const employeePayrollApi = employeeApi.injectEndpoints({
  endpoints: (builder) => {
    const components = (kind: 'earning' | 'deduction') => {
      const url = `/payroll/${kind}-components`;
      const tag = employeeType[`${kind}Components`];
      const impactTags = [tag, employeeType.employeePayroll, employeeType.salaryStructure];
      return {
        options: builder.query<PayrollComponentOptions, PayrollComponentOptionsArgs>({
          queryFn: (args, queryApi, _extraOptions, baseQuery) =>
            loadPayrollComponentOptions(kind, args, baseQuery, queryApi.signal),
          providesTags: [tag],
        }),
        list: builder.query({
          query: ({ page = 1, pageSize = 20, academicYearId, search }) => ({
            url,
            method: 'GET',
            params: { page, pageSize, academicYearId, search },
          }),
          providesTags: [tag],
        }),
        create: builder.mutation({
          query: ({ body }) => ({
            url,
            method: 'POST',
            body,
          }),
          invalidatesTags: [tag],
        }),
        update: builder.mutation({
          query: ({ id, body }) => ({
            url: `${url}/${id}`,
            method: 'PUT',
            body,
          }),
          invalidatesTags: impactTags,
        }),
        previewUpdate: builder.mutation({
          query: ({ id, body, includeEmployees = false }) => ({
            url: `${url}/${id}/update-impact-preview`,
            method: 'POST',
            params: { includeEmployees },
            body,
          }),
        }),
        previewDelete: builder.query<PayrollImpactPreview, DeletePreviewArgs>({
          query: ({ id, includeEmployees = true, skipCount = 0, maxResultCount = 20 }) => ({
            url: `${url}/${id}/delete-impact-preview`,
            method: 'GET',
            params: { includeEmployees, skipCount, maxResultCount },
          }),
        }),
        remove: builder.mutation({
          query: ({ id, previewHash }) => ({
            url: `${url}/${id}`,
            method: 'DELETE',
            params: { previewHash },
          }),
          invalidatesTags: impactTags,
        }),
      };
    };
    const earning = components('earning');
    const deduction = components('deduction');
    return {
      getEarningComponentOptions: earning.options,
      getEarningComponents: earning.list,
      addEarningComponent: earning.create,
      updateEarningComponent: earning.update,
      previewEarningComponentUpdateImpact: earning.previewUpdate,
      previewEarningComponentDeleteImpact: earning.previewDelete,
      deleteEarningComponent: earning.remove,
      getDeductionComponentOptions: deduction.options,
      getDeductionComponents: deduction.list,
      addDeductionComponent: deduction.create,
      updateDeductionComponent: deduction.update,
      previewDeductionComponentUpdateImpact: deduction.previewUpdate,
      previewDeductionComponentDeleteImpact: deduction.previewDelete,
      deleteDeductionComponent: deduction.remove,
    };
  },
});

export const {
  useGetEarningComponentOptionsQuery,
  useGetDeductionComponentOptionsQuery,
  useAddDeductionComponentMutation,
  useAddEarningComponentMutation,
  useUpdateDeductionComponentMutation,
  useUpdateEarningComponentMutation,
  usePreviewDeductionComponentUpdateImpactMutation,
  usePreviewEarningComponentUpdateImpactMutation,
  usePreviewDeductionComponentDeleteImpactQuery,
  usePreviewEarningComponentDeleteImpactQuery,
  useGetDeductionComponentsQuery,
  useGetEarningComponentsQuery,
  useDeleteDeductionComponentMutation,
  useDeleteEarningComponentMutation,
} = employeePayrollApi;
