import type { DeletionReview } from 'src/types/deletion-review';

import { transportType } from 'src/redux/tagTypes';

import { transportApi } from '../transportApi';

type AcademicYearQuery = {
  academicYearId?: string;
};

export type TransportSettingDeletionKind =
  'vehicle-type' | 'fuel-type' | 'servicing-type' | 'vehicle-document' | 'zone-area';

export type TransportSettingDeletionTarget = {
  id: string;
  kind: TransportSettingDeletionKind;
  academicYearId: string;
};

export const buildTransportSettingDeletionReviewRequest = ({
  id,
  kind,
  academicYearId,
}: TransportSettingDeletionTarget) => ({
  url: `/transport/settings/deletion-review/${kind}/${encodeURIComponent(id)}`,
  method: 'GET',
  params: { academicYearId },
});

export type RequiredVehicleDocumentBody = {
  name: string;
  maxSizeMb: number;
  acceptedFormats: number[];
  isRequired: boolean;
  isActive: boolean;
};

export type RequiredVehicleDocument = Partial<RequiredVehicleDocumentBody> & {
  id: string;
  documentName?: string;
  documentSize?: number;
  acceptedFormat?: number[];
  required?: boolean;
};

type RequiredVehicleDocumentWrite = AcademicYearQuery & { body: RequiredVehicleDocumentBody };
type RequiredVehicleDocumentKey = AcademicYearQuery & { documentId: string };

export type TransportServiceTypeOption = {
  id: string;
  name: string;
  label: string;
  value: string;
  defaultServiceIntervalDays?: number | null;
};

type FeeDueListQuery = {
  academicMediumId?: string;
  academicYearId?: string;
  pageNumber?: number;
  pageSize?: number;
  memberType?: number;
  status?: number;
  routeId?: string;
  stopId?: string;
  runId?: string;
};

type TransportMemberDueQuery = {
  academicMediumId?: string;
  memberId?: string;
  pageNumber?: number;
  pageSize?: number;
};

const unwrapResult = (response: any) =>
  response && Object.prototype.hasOwnProperty.call(response, 'data')
    ? response.data
    : (response ?? []);

const academicParams = (params?: AcademicYearQuery | void) => ({
  academicYearId: params?.academicYearId,
});

export const buildVehicleTypeListRequest = (params?: AcademicYearQuery | void) => ({
  url: '/transport/vehicle-types',
  method: 'GET',
  params: academicParams(params),
});

export const buildFuelTypeListRequest = (params?: AcademicYearQuery | void) => ({
  url: '/transport/fuel-types',
  method: 'GET',
  params: academicParams(params),
});

export const buildServiceTypeOptionsRequest = (params: AcademicYearQuery) => ({
  url: '/transport/servicing-types/options',
  method: 'GET',
  params: academicParams(params),
});

export const buildZoneAreaListRequest = (params?: AcademicYearQuery | void) => ({
  url: '/transport/zones-areas',
  method: 'GET',
  params: academicParams(params),
});

export const buildFeeDuesListRequest = (params?: FeeDueListQuery | void) => ({
  url: '/transport/fees/dues',
  method: 'GET',
  params: {
    academicMediumId: params?.academicMediumId,
    academicYearId: params?.academicYearId,
    pageNumber: params?.pageNumber ?? 1,
    pageSize: params?.pageSize ?? 10,
    memberType: params?.memberType,
    status: params?.status,
    routeId: params?.routeId,
    stopId: params?.stopId,
    runId: params?.runId,
  },
});

export const buildTransportMemberDuesRequest = (params?: TransportMemberDueQuery | void) => ({
  url: `/transport/members/${params?.memberId}/dues`,
  method: 'GET',
  params: {
    academicMediumId: params?.academicMediumId,
    pageNumber: params?.pageNumber ?? 1,
    pageSize: params?.pageSize ?? 10,
  },
});

export const vehicleSettingsApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getTransportSettingDeletionReview: builder.query<
      DeletionReview,
      TransportSettingDeletionTarget
    >({
      query: buildTransportSettingDeletionReviewRequest,
      transformResponse: (result: DeletionReview | { data: DeletionReview }) =>
        'data' in result ? result.data : result,
      keepUnusedDataFor: 0,
    }),

    getVehicleTypes: builder.query({
      query: buildVehicleTypeListRequest,
      transformResponse: unwrapResult,
      providesTags: [transportType.vehicleTypes],
    }),

    addVehicleType: builder.mutation({
      query: ({ body, academicYearId }) => ({
        url: '/transport/vehicle-types',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.vehicleTypes, transportType.vehicleTypeOptions],
    }),

    updateVehicleType: builder.mutation({
      query: ({ vehicleTypeId, body, academicYearId }) => ({
        url: `/transport/vehicle-types/${vehicleTypeId}`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.vehicleTypes, transportType.vehicleTypeOptions],
    }),

    deleteVehicleType: builder.mutation({
      query: ({ vehicleTypeId, academicYearId, concurrencyStamp }) => ({
        url: `/transport/vehicle-types/${vehicleTypeId}`,
        method: 'DELETE',
        params: { academicYearId, concurrencyStamp },
      }),
      invalidatesTags: [transportType.vehicleTypes, transportType.vehicleTypeOptions],
    }),

    getRequiredVehicleDocuments: builder.query<RequiredVehicleDocument[], AcademicYearQuery>({
      query: (params?: AcademicYearQuery | void) => ({
        url: '/transport/required-vehicle-documents',
        method: 'GET',
        params: academicParams(params),
      }),
      transformResponse: unwrapResult,
      providesTags: [transportType.documentRows],
    }),

    addRequiredVehicleDocument: builder.mutation<
      RequiredVehicleDocument,
      RequiredVehicleDocumentWrite
    >({
      query: ({ body, academicYearId }) => ({
        url: '/transport/required-vehicle-documents',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.vehicleDocuments, transportType.documentRows],
    }),

    updateRequiredVehicleDocument: builder.mutation<
      RequiredVehicleDocument,
      RequiredVehicleDocumentKey & RequiredVehicleDocumentWrite
    >({
      query: ({ documentId, body, academicYearId }) => ({
        url: `/transport/required-vehicle-documents/${documentId}`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.vehicleDocuments, transportType.documentRows],
    }),

    deleteRequiredVehicleDocument: builder.mutation<
      void,
      RequiredVehicleDocumentKey & { concurrencyStamp?: string }
    >({
      query: ({ documentId, academicYearId, concurrencyStamp }) => ({
        url: `/transport/required-vehicle-documents/${documentId}`,
        method: 'DELETE',
        params: { academicYearId, concurrencyStamp },
      }),
      invalidatesTags: [transportType.vehicleDocuments, transportType.documentRows],
    }),

    getServiceTypes: builder.query({
      query: (params?: AcademicYearQuery | void) => ({
        url: '/transport/servicing-types',
        method: 'GET',
        params: academicParams(params),
      }),
      transformResponse: unwrapResult,
      providesTags: [transportType.serviceTypes],
    }),
    getServiceTypeOptions: builder.query<TransportServiceTypeOption[], AcademicYearQuery>({
      query: buildServiceTypeOptionsRequest,
      transformResponse: unwrapResult,
      providesTags: [transportType.serviceTypes],
    }),
    addServiceType: builder.mutation({
      query: ({ body, academicYearId }) => ({
        url: '/transport/servicing-types',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.serviceTypes],
    }),
    updateServiceType: builder.mutation({
      query: ({ servicingTypeId, body, academicYearId }) => ({
        url: `/transport/servicing-types/${servicingTypeId}`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.serviceTypes],
    }),
    deleteServiceType: builder.mutation({
      query: ({ servicingTypeId, academicYearId, concurrencyStamp }) => ({
        url: `/transport/servicing-types/${servicingTypeId}`,
        method: 'DELETE',
        params: { academicYearId, concurrencyStamp },
      }),
      invalidatesTags: [transportType.serviceTypes],
    }),
    getLicenceTypes: builder.query({
      query: () => ({
        url: '/licenceTypes',
        method: 'GET',
      }),
      providesTags: [transportType.licenceTypes],
    }),
    getFuelTypes: builder.query({
      query: buildFuelTypeListRequest,
      transformResponse: unwrapResult,
      providesTags: [transportType.fuelTypes, transportType.fuelTypeOptions],
    }),
    addFuelType: builder.mutation({
      query: ({ body, academicYearId }) => ({
        url: '/transport/fuel-types',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.fuelTypes, transportType.fuelTypeOptions],
    }),
    updateFuelType: builder.mutation({
      query: ({ fuelTypeId, body, academicYearId }) => ({
        url: `/transport/fuel-types/${fuelTypeId}`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.fuelTypes, transportType.fuelTypeOptions],
    }),
    deleteFuelType: builder.mutation({
      query: ({ fuelTypeId, academicYearId, concurrencyStamp }) => ({
        url: `/transport/fuel-types/${fuelTypeId}`,
        method: 'DELETE',
        params: { academicYearId, concurrencyStamp },
      }),
      invalidatesTags: [transportType.fuelTypes, transportType.fuelTypeOptions],
    }),

    getZoneAreaOptions: builder.query({
      query: buildZoneAreaListRequest,
      transformResponse: unwrapResult,
      providesTags: [transportType.zoneAreaOptions],
    }),
    addZoneAreaOptions: builder.mutation({
      query: ({ academicYearId, body }) => ({
        url: '/transport/zones-areas',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.zoneAreaOptions],
    }),
    updateZoneAreaOptions: builder.mutation({
      query: ({ zoneAreaId, academicYearId, body }) => ({
        url: `/transport/zones-areas/${zoneAreaId}`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.zoneAreaOptions],
    }),
    deleteZoneAreaOptions: builder.mutation({
      query: ({ zoneAreaId, academicYearId, concurrencyStamp }) => ({
        url: `/transport/zones-areas/${zoneAreaId}`,
        method: 'DELETE',
        params: { academicYearId, concurrencyStamp },
      }),
      invalidatesTags: [transportType.zoneAreaOptions],
    }),
    getTransportFeeDues: builder.query({
      query: buildFeeDuesListRequest,
      transformResponse: unwrapResult,
      providesTags: [transportType.feeDues],
    }),
    getTransportMemberDues: builder.query({
      query: buildTransportMemberDuesRequest,
      transformResponse: unwrapResult,
      providesTags: [transportType.feeDues],
    }),
  }),
});

export const {
  useGetTransportSettingDeletionReviewQuery,
  useGetVehicleTypesQuery,
  useAddVehicleTypeMutation,
  useUpdateVehicleTypeMutation,
  useDeleteVehicleTypeMutation,
  useAddRequiredVehicleDocumentMutation,
  useUpdateRequiredVehicleDocumentMutation,
  useDeleteRequiredVehicleDocumentMutation,
  useAddServiceTypeMutation,
  useUpdateServiceTypeMutation,
  useDeleteServiceTypeMutation,
  useGetRequiredVehicleDocumentsQuery,
  useGetServiceTypesQuery,
  useGetServiceTypeOptionsQuery,
  useGetLicenceTypesQuery,
  useGetFuelTypesQuery,
  useAddFuelTypeMutation,
  useUpdateFuelTypeMutation,
  useDeleteFuelTypeMutation,
  useGetZoneAreaOptionsQuery,
  useAddZoneAreaOptionsMutation,
  useUpdateZoneAreaOptionsMutation,
  useDeleteZoneAreaOptionsMutation,
  useGetTransportFeeDuesQuery,
  useGetTransportMemberDuesQuery,
} = vehicleSettingsApi;
