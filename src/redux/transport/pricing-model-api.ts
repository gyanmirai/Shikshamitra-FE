import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

export type PricingModelKind = 'SchoolFixed' | 'StopBased' | 'DistanceBased';
export type PricingFeePeriod = 'Monthly' | 'Quarterly' | 'Yearly';

export type PricingVersion = {
  id?: string;
  model: PricingModelKind;
  feePeriod: PricingFeePeriod;
  effectiveFrom: string;
  amount: number | null;
  ratePerKm: number | null;
};

export type PricingModel = {
  canManage: boolean;
  isLocked: boolean;
  canUnlock?: boolean;
  unlockRequiresWarning?: boolean;
  editId?: string | null;
  academicYearStart: string;
  academicYearEnd: string;
  today: string;
  current: PricingVersion | null;
  scheduled: PricingVersion[];
};

type PricingScope = { academicYearId: string };
type PriceInput = {
  effectiveFrom: string;
  amount?: number;
  ratePerKm?: number;
};
export type PricingModelInput = PriceInput &
  Pick<PricingVersion, 'model' | 'feePeriod'> & { editId?: string };

const pricingUrl = '/transport/pricing-model';
const pricingTag = ({ academicYearId }: PricingScope) => ({
  type: transportType.feeConfiguration,
  id: `pricing-model:${academicYearId}`,
});
const unwrap = (response: { data: PricingModel } | PricingModel): PricingModel =>
  'data' in response ? response.data : response;

const pricingModelApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getPricingModel: builder.query<PricingModel, PricingScope>({
      query: (params) => ({ url: pricingUrl, method: 'GET', params }),
      transformResponse: unwrap,
      providesTags: (_result, _error, scope) => [pricingTag(scope)],
    }),
    lockPricingModel: builder.mutation<
      PricingModel,
      { scope: PricingScope; body: PricingModelInput }
    >({
      query: ({ scope: params, body }) => ({ url: pricingUrl, method: 'POST', params, body }),
      transformResponse: unwrap,
      invalidatesTags: (_result, error, { scope }) => (error ? [] : [pricingTag(scope)]),
      async onQueryStarted({ scope }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(pricingModelApi.util.updateQueryData('getPricingModel', scope, () => data));
        } catch {
          // The form surfaces save errors and retains the entered values.
        }
      },
    }),
    unlockPricingModel: builder.mutation<
      PricingModel,
      { scope: PricingScope; body: { expectedVersionId: string; acknowledgeUsage: boolean } }
    >({
      query: ({ scope: params, body }) => ({
        url: `${pricingUrl}/unlock`,
        method: 'POST',
        params,
        body,
      }),
      transformResponse: unwrap,
      invalidatesTags: (_result, error, { scope }) => (error ? [] : [pricingTag(scope)]),
      async onQueryStarted({ scope }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(pricingModelApi.util.updateQueryData('getPricingModel', scope, () => data));
        } catch {
          // The workspace handles failed confirmation and stale pricing.
        }
      },
    }),
    schedulePricingModelRate: builder.mutation<
      PricingModel,
      { scope: PricingScope; body: PriceInput }
    >({
      query: ({ scope: params, body }) => ({
        url: `${pricingUrl}/rates`,
        method: 'POST',
        params,
        body,
      }),
      transformResponse: unwrap,
      invalidatesTags: (_result, error, { scope }) => (error ? [] : [pricingTag(scope)]),
      async onQueryStarted({ scope }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(pricingModelApi.util.updateQueryData('getPricingModel', scope, () => data));
        } catch {
          // The form surfaces save errors and retains the entered values.
        }
      },
    }),
  }),
});

export const {
  useGetPricingModelQuery,
  useLockPricingModelMutation,
  useUnlockPricingModelMutation,
  useSchedulePricingModelRateMutation,
} = pricingModelApi;
