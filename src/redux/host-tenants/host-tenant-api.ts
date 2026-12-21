import { hostTenantType } from '../tagTypes';
import { readTenantPasswordPolicy } from './password-policy';
import { hostTenantModuleApi } from './host-tenant-module-api';

import type { TenantPasswordPolicy } from './password-policy';
import type {
  HostTenant,
  TenantPage,
  HrAvailability,
  TenantListQuery,
  CreateTenantInput,
  UpdateTenantInput,
  UpdateHrAvailability,
} from './types';

export const hostTenantApi = hostTenantModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    getTenantPasswordPolicy: builder.query<TenantPasswordPolicy, void>({
      query: () => ({
        url: '/abp/application-configuration',
        params: { includeLocalizationResources: false },
      }),
      transformResponse: readTenantPasswordPolicy,
    }),
    getHostTenants: builder.query<TenantPage, TenantListQuery>({
      query: (params) => ({ url: '/host/tenants', params }),
      providesTags: [hostTenantType.tenants],
    }),
    getHostTenant: builder.query<HostTenant, string>({
      query: (id) => `/host/tenants/${id}`,
      providesTags: [hostTenantType.tenants],
    }),
    getHostTenantHrAvailability: builder.query<HrAvailability, string>({
      query: (id) => `/host/tenants/${id}/hr-availability`,
      keepUnusedDataFor: 0,
    }),
    updateHostTenantHrAvailability: builder.mutation<
      HrAvailability,
      { id: string; input: UpdateHrAvailability }
    >({
      query: ({ id, input }) => ({
        url: `/host/tenants/${id}/hr-availability`,
        method: 'PUT',
        body: input,
      }),
    }),
    createHostTenant: builder.mutation<HostTenant, CreateTenantInput>({
      query: (body) => ({ url: '/host/tenants', method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : [hostTenantType.tenants]),
    }),
    updateHostTenant: builder.mutation<HostTenant, { id: string; input: UpdateTenantInput }>({
      query: ({ id, input }) => ({ url: `/host/tenants/${id}`, method: 'PUT', body: input }),
      invalidatesTags: (_result, error) => (error ? [] : [hostTenantType.tenants]),
    }),
    changeHostTenantStatus: builder.mutation<
      HostTenant,
      {
        id: string;
        isActive: boolean;
        reason?: string;
        concurrencyStamp: string;
      }
    >({
      query: ({ id, ...body }) => ({ url: `/host/tenants/${id}/status`, method: 'PUT', body }),
      invalidatesTags: (_result, error) => (error ? [] : [hostTenantType.tenants]),
    }),
  }),
});
export const {
  useGetTenantPasswordPolicyQuery,
  useGetHostTenantsQuery,
  useGetHostTenantQuery,
  useLazyGetHostTenantQuery,
  useGetHostTenantHrAvailabilityQuery,
  useUpdateHostTenantHrAvailabilityMutation,
  useCreateHostTenantMutation,
  useUpdateHostTenantMutation,
  useChangeHostTenantStatusMutation,
} = hostTenantApi;
