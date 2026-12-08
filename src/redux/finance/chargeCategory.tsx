import { transportType, financeModuleType } from 'src/redux/tagTypes';
import { transportApi } from 'src/redux/transport/transportApi';

import { financeModuleApi } from './financeModuleApi';

export interface ChargeCategoryUsage {
  hasOpenCharges?: boolean;
  hasProtectedReferences?: boolean;
  categoryId: string;
  categoryName: string;
  chargeCount: number;
  studentAssignmentCount: number;
  chargeNames: string[];
  canDelete: boolean;
}

interface ChargeCategoryVersionImpact {
  usageAreas: string[];
  updatableTransportConfigurationCount: number;
  updatableStudentChargeCount?: number;
  existingUsesToken?: string | null;
}

export interface ChargeCategoryExistingUsesUpdate {
  updateExistingUses: true;
  expectedExistingUseCount: number;
  existingUsesToken: string;
  changeReason: string;
}

export const buildChargeCategoryUsageRequest = (chargeCategoryId: string) => ({
  url: `/charge-categories/${chargeCategoryId}/usage`,
  method: 'GET' as const,
});

export interface ChargeCategoryListParams {
  filters?: string;
  academicYearId: string;
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean;
}

export const buildChargeCategoryListRequest = (params: ChargeCategoryListParams) => ({
  url: '/charge-categories',
  method: 'GET' as const,
  params,
});

export const buildChargeCategoryStatusRequest = ({
  id,
  body,
}: {
  id: string;
  body: { isActive: boolean; reason?: string | null };
}) => ({
  url: `/charge-categories/${id}/status`,
  method: 'PUT' as const,
  body,
});

export const chargeCategoryApi = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    getChargeCategoryUsage: builder.query<ChargeCategoryUsage, string>({
      query: buildChargeCategoryUsageRequest,
      providesTags: [financeModuleType.chargeCategory],
    }),
    getChargeCategoryVersionImpact: builder.query<ChargeCategoryVersionImpact, string>({
      query: (id) => ({ url: `/charge-categories/${id}/version-impact`, method: 'GET' }),
      providesTags: [financeModuleType.chargeCategory],
    }),
    // Get charge categories data (paginated)
    getChargeCategories: builder.query({
      query: buildChargeCategoryListRequest,
      providesTags: [financeModuleType.chargeCategory],
    }),

    // Get charge category by id
    getChargeCategoryById: builder.query({
      query: ({ chargeCategoryId }: { chargeCategoryId: string }) => ({
        url: `/charge-categories/${chargeCategoryId}`,
        method: 'GET',
      }),
      providesTags: [financeModuleType.chargeCategory],
    }),

    // Post charge category
    postChargeCategory: builder.mutation({
      query: ({ academicYearId, body }: { academicYearId: string; body: any }) => ({
        url: `/charge-categories`,
        method: 'POST',
        body,
        params: {
          academicYearId,
        },
      }),
      invalidatesTags: [financeModuleType.chargeCategory],
    }),

    // Put charge category
    putChargeCategory: builder.mutation({
      query: ({ chargeCategoryId, body }: { chargeCategoryId: string; body: any }) => ({
        url: `/charge-categories/${chargeCategoryId}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_result, error, { body }) =>
        error ? [] : [
          financeModuleType.chargeCategory,
          ...(body.updateExistingUses ? [financeModuleType.charges] : []),
        ],
      async onQueryStarted({ body }, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          if (body.updateExistingUses) {
            dispatch(transportApi.util.invalidateTags([transportType.feeConfiguration]));
          }
        } catch {
          // The editor handles request errors and keeps the pending changes.
        }
      },
    }),

    // Delete charge category
    deleteChargeCategory: builder.mutation({
      query: ({ chargeCategoryId }: { chargeCategoryId: string }) => ({
        url: `/charge-categories/${chargeCategoryId}`,
        method: 'DELETE',
      }),
      invalidatesTags: [financeModuleType.chargeCategory],
    }),

    // Update charge category status
    patchChargeCategoryStatus: builder.mutation({
      query: buildChargeCategoryStatusRequest,
      invalidatesTags: [financeModuleType.chargeCategory],
    }),
  }),
  overrideExisting: false,
});

export const {
  useLazyGetChargeCategoryUsageQuery,
  useGetChargeCategoryVersionImpactQuery,
  useGetChargeCategoriesQuery,
  useGetChargeCategoryByIdQuery,
  usePostChargeCategoryMutation,
  usePutChargeCategoryMutation,
  useDeleteChargeCategoryMutation,
  usePatchChargeCategoryStatusMutation,
} = chargeCategoryApi;
