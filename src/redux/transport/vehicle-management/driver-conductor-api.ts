import { employeeType, transportType } from 'src/redux/tagTypes';

import { transportApi } from '../transportApi';

type StaffListQuery = {
  academicMediumId?: string;
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  role?: number | string;
  status?: number | string;
  documentStatus?: string;
  licenceStatus?: string;
};

export type StaffOption = {
  id: string;
  label: string;
  value: string;
  name?: string;
  code?: string;
};
type StaffEmployeeQuery = {
  academicMediumId: string;
  role: number;
  search?: string;
  staffId?: string;
  pageNumber?: number;
  pageSize?: number;
};

export type StaffDocumentScope = {
  academicMediumId: string;
  employeeId?: string;
  role?: number;
  staffId?: string;
};

export type StaffDocumentRequirement = {
  documentTypeId: string;
  name: string;
  status: 'OnFile' | 'Missing';
  isRequired: boolean;
  allowedExtensions: string[];
  maxFileSizeBytes: number;
  fileName?: string;
  documentId?: string;
};

type StaffDocumentsResult = {
  canUpload: boolean;
  canPreview: boolean;
  schoolDate?: string;
  licenceStatus?: 'Expired' | 'ExpiringSoon' | 'Current' | 'NoExpiry';
  documents: StaffDocumentRequirement[];
};

type StaffOptionsQuery = {
  academicMediumId?: string;
  role?: number | string;
  onlyAssignable?: boolean;
};

const unwrapResult = (response: any) => response?.data ?? response;

export const normalizeStaffListResponse = (response: any) => {
  const payload = unwrapResult(response);
  return {
    data: payload?.items ?? payload?.data ?? [],
    totalCount: payload?.totalCount ?? 0,
  };
};

export const normalizeOptionsResponse = (response: any) => unwrapResult(response) ?? [];

export const buildStaffListRequest = (params?: StaffListQuery | void) => {
  const { pageNumber = 1, pageSize = 10, ...criteria } = params ?? {};
  return {
    url: '/transport/staff',
    method: 'GET',
    params: { ...criteria, pageNumber, pageSize },
  };
};

export const buildStaffOptionsRequest = (params?: StaffOptionsQuery | void) => {
  const { academicMediumId, role, onlyAssignable = false } = params ?? {};
  return {
    url: '/transport/staff/options',
    method: 'GET',
    params: { academicMediumId, role, onlyAssignable },
  };
};

export const driverConductorApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getDriverConductorData: builder.query<any, StaffListQuery | void>({
      query: buildStaffListRequest,
      transformResponse: normalizeStaffListResponse,
      providesTags: [transportType.driverConductorData, employeeType.employeeDocument],
    }),

    getDriverConductorById: builder.query({
      query: ({ staffId, academicMediumId }) => ({
        url: `/transport/staff/${staffId}`,
        method: 'GET',
        params: { academicMediumId },
      }),
      transformResponse: unwrapResult,
      providesTags: [transportType.driverConductorData, employeeType.employeeDocument],
    }),

    getStaffOptions: builder.query<any, StaffOptionsQuery | void>({
      query: buildStaffOptionsRequest,
      transformResponse: normalizeOptionsResponse,
      providesTags: [transportType.driverConductorData],
    }),

    getTransportStaffEmployeeOptions: builder.query<
      { data: StaffOption[]; hasMore: boolean },
      StaffEmployeeQuery
    >({
      query: (params) => ({ url: '/transport/staff/employees', params }),
      transformResponse: (response, _, { pageNumber = 1, pageSize = 20 }) => {
        const { data, totalCount } = normalizeStaffListResponse(response);
        return { data, hasMore: pageNumber * pageSize < totalCount };
      },
      providesTags: [transportType.driverConductorData],
    }),

    getTransportStaffEmployeeDocuments: builder.query<StaffDocumentsResult, StaffDocumentScope>({
      query: (params) => ({ url: '/transport/staff/employee-documents', params }),
      transformResponse: unwrapResult,
      // Saving staff invalidates persisted records. The pre-save checklist is no longer eligible.
      providesTags: (_, __, { staffId, employeeId }) =>
        staffId && !employeeId
          ? [transportType.driverConductorData, employeeType.employeeDocument]
          : [employeeType.employeeDocument],
    }),

    uploadTransportStaffEmployeeDocument: builder.mutation<
      StaffDocumentsResult,
      StaffDocumentScope & { documentTypeId: string; file: File }
    >({
      query: ({ documentTypeId, file, ...params }) => {
        const body = new FormData();
        body.append('documentTypeId', documentTypeId);
        body.append('file', file);
        return { url: '/transport/staff/employee-documents', method: 'POST', params, body };
      },
      transformResponse: unwrapResult,
      invalidatesTags: (_, error) =>
        error ? [] : [transportType.driverConductorData, employeeType.employeeDocument],
    }),

    getTransportStaffEmployeeDocumentFile: builder.query<
      Blob,
      StaffDocumentScope & { documentTypeId: string }
    >({
      query: ({ documentTypeId, ...params }) => ({
        url: `/transport/staff/employee-documents/${documentTypeId}/file`,
        params,
        responseHandler: (response) => (response.ok ? response.blob() : response.json()),
      }),
      keepUnusedDataFor: 0,
    }),

    addDriverConductor: builder.mutation({
      query: ({ body, academicMediumId }) => ({
        url: '/transport/staff',
        method: 'POST',
        params: { academicMediumId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.driverConductorData],
    }),

    updateDriverConductor: builder.mutation({
      query: ({ staffId, body, academicMediumId }) => ({
        url: `/transport/staff/${staffId}`,
        method: 'PUT',
        params: { academicMediumId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.driverConductorData],
    }),

    changeDriverConductorStatus: builder.mutation({
      query: ({ staffId, body, academicMediumId }) => ({
        url: `/transport/staff/${staffId}/status`,
        method: 'PUT',
        params: { academicMediumId },
        body,
      }),
      transformResponse: unwrapResult,
      invalidatesTags: [transportType.driverConductorData],
    }),

    getAvailableRoutes: builder.query<
      any,
      { academicMediumId?: string; pageNumber?: number; pageSize?: number } | void
    >({
      query: (params) => {
        const { academicMediumId, pageNumber = 1, pageSize = 100 } = params ?? {};
        return {
          url: '/transport/routes',
          method: 'GET',
          params: { academicMediumId, pageNumber, pageSize, status: 0 },
        };
      },
      transformResponse: (response: any) => {
        const payload = unwrapResult(response);
        return (payload?.items ?? payload?.data ?? []).map((route: any) => ({
          id: route.id,
          value: route.id,
          label: route.routeName || route.routeCode,
          name: route.routeName,
          code: route.routeCode,
        }));
      },
      providesTags: [transportType.availableRoutes, transportType.routeManagement],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetDriverConductorDataQuery,
  useGetDriverConductorByIdQuery,
  useGetStaffOptionsQuery,
  useGetTransportStaffEmployeeOptionsQuery,
  useLazyGetTransportStaffEmployeeOptionsQuery,
  useGetTransportStaffEmployeeDocumentsQuery,
  useUploadTransportStaffEmployeeDocumentMutation,
  useLazyGetTransportStaffEmployeeDocumentFileQuery,
  useGetAvailableRoutesQuery,
  useAddDriverConductorMutation,
  useUpdateDriverConductorMutation,
  useChangeDriverConductorStatusMutation,
} = driverConductorApi;
