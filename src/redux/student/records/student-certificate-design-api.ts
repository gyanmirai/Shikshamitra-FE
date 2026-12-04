
import { api } from 'src/redux/service';
import { studentType } from 'src/redux/tagTypes';

import { unwrapRecordsResult } from './student-records-api';

import type { CertificateType } from './student-record-documents-api';

export type CertificateDesignElement = {
  id: string;
  kind:
    | 'title'
    | 'message'
    | 'particulars'
    | 'metadata'
    | 'schoolName'
    | 'logo'
    | 'banner'
    | 'signatory'
    | 'text'
    | 'border';
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string | null;
  fontSize: number;
  align: 'left' | 'center' | 'right';
};

export type CertificateDesign = {
  orientation: 'portrait' | 'landscape';
  brandingMode: 'none' | 'logo' | 'banner' | 'both';
  elements: CertificateDesignElement[];
};

export type CertificateDesignSummary = {
  id: string;
  certificateType: CertificateType;
  name: string;
  concurrencyStamp: string;
  isDefault: boolean;
  isArchived: boolean;
  draftVersion?: number | null;
  publishedVersion?: number | null;
};

export type CertificateDesignVersion = {
  id: string;
  version: number;
  name?: string;
  publishedAt?: string;
};

export type CertificateDesignRevision = CertificateDesignVersion & { design: CertificateDesign };

export type CertificateDesignDetail = CertificateDesignSummary & {
  draft?: CertificateDesignRevision | null;
  published?: CertificateDesignRevision | null;
  versions?: CertificateDesignVersion[];
};

export type CertificateDesignOption = {
  revisionId: string;
  name: string;
  isDefault: boolean;
};

type CertificateDesignDraft = {
  id?: string;
  concurrencyStamp?: string;
  name: string;
  certificateType: CertificateType;
  design: CertificateDesign;
};

const baseUrl = '/students/records/certificates/design-templates';
const tags = [{ type: studentType.student, id: 'CERTIFICATE-DESIGNS' }];

const certificateDesignApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getCertificateDesignTemplates: builder.query<CertificateDesignSummary[], CertificateType>({
      query: (certificateType) => ({ url: baseUrl, params: { certificateType } }),
      transformResponse: unwrapRecordsResult<CertificateDesignSummary[]>,
      providesTags: tags,
    }),
    getCertificateDesignOptions: builder.query<CertificateDesignOption[], CertificateType>({
      query: (certificateType) => ({ url: `${baseUrl}/options`, params: { certificateType } }),
      transformResponse: unwrapRecordsResult<CertificateDesignOption[]>,
      providesTags: tags,
    }),
    getCertificateDesignTemplate: builder.query<CertificateDesignDetail, string>({
      query: (id) => `${baseUrl}/${id}`,
      transformResponse: unwrapRecordsResult<CertificateDesignDetail>,
      providesTags: tags,
    }),
    getCertificateDesignVersion: builder.query<
      CertificateDesignRevision,
      { id: string; revisionId: string }
    >({
      query: ({ id, revisionId }) => `${baseUrl}/${id}/versions/${revisionId}`,
      transformResponse: unwrapRecordsResult<CertificateDesignRevision>,
    }),
    getCertificateDesignStarter: builder.query<CertificateDesign, CertificateType>({
      query: (certificateType) => ({ url: `${baseUrl}/starter`, params: { certificateType } }),
      transformResponse: unwrapRecordsResult<CertificateDesign>,
    }),
    getCertificateDesignPlaceholders: builder.query<string[], CertificateType>({
      query: (certificateType) => ({ url: `${baseUrl}/placeholders`, params: { certificateType } }),
      transformResponse: unwrapRecordsResult<string[]>,
    }),
    saveCertificateDesignDraft: builder.mutation<CertificateDesignDetail, CertificateDesignDraft>({
      query: (body) => ({ url: baseUrl, method: 'POST', body }),
      transformResponse: unwrapRecordsResult<CertificateDesignDetail>,
      invalidatesTags: (_result, error) => (error ? [] : tags),
    }),
    previewCertificateDesign: builder.mutation<
      { pdfBase64: string },
      Pick<CertificateDesignDraft, 'certificateType' | 'design'>
    >({
      query: (body) => ({ url: `${baseUrl}/preview`, method: 'POST', body }),
      transformResponse: unwrapRecordsResult<{ pdfBase64: string }>,
    }),
    changeCertificateDesignState: builder.mutation<
      CertificateDesignDetail,
      { id: string; action: 'publish' | 'default' | 'archive'; concurrencyStamp: string }
    >({
      query: ({ id, action, concurrencyStamp }) => ({
        url: `${baseUrl}/${id}/${action}`,
        method: 'POST',
        body: { concurrencyStamp },
      }),
      transformResponse: unwrapRecordsResult<CertificateDesignDetail>,
      invalidatesTags: (_result, error) => (error ? [] : tags),
    }),
  }),
});

export const {
  useGetCertificateDesignTemplatesQuery,
  useGetCertificateDesignOptionsQuery,
  useGetCertificateDesignTemplateQuery,
  useGetCertificateDesignVersionQuery,
  useGetCertificateDesignStarterQuery,
  useGetCertificateDesignPlaceholdersQuery,
  useSaveCertificateDesignDraftMutation,
  usePreviewCertificateDesignMutation,
  useChangeCertificateDesignStateMutation,
} = certificateDesignApi;
