import { api } from 'src/redux/service';
import { studentType, organizationType } from 'src/redux/tagTypes';

import { studentDirectoryQueryParams } from './student-directory-query';

import type {
  RecordsPage,
  SaveRecordsDraft,
  RecordsPolicyPreview,
  StudentDirectoryItem,
  StudentDirectoryInput,
  RecordsLegacyOverride,
  StudentRecordsSettings,
  StudentDirectoryOptions,
} from './student-records-types';

export const unwrapRecordsResult = <T>(response: T | { data?: T }): T =>
  response && typeof response === 'object' && 'data' in response && response.data !== undefined
    ? response.data
    : (response as T);
const settingsTag = (year?: string | null) => [
  { type: studentType.student, id: `RECORDS-SETTINGS-${year ?? 'school'}` },
];
const directoryTag = [{ type: studentType.student, id: 'RECORDS-DIRECTORY' }];
const migrationReviewError = (error: string) => ({ error: { status: 'CUSTOM_ERROR' as const, error } });
const importedRecordReason = 'Historical student enrollment migrated from the DDVS legacy student report. Verify source evidence for Student Records access.';
export const studentRecordsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStudentRecordsDirectoryOptions: builder.query<
      StudentDirectoryOptions,
      { academicYearId?: string }
    >({
      query: (params) => ({ url: '/students/records/directory/options', params }),
      transformResponse: (response: StudentDirectoryOptions | { data?: StudentDirectoryOptions }) =>
        unwrapRecordsResult(response),
      providesTags: [organizationType.academicHierarchyOptions],
    }),
    getStudentRecordsSettingsRoles: builder.query<{ items: { name: string }[] }, void>({
      query: () => '/students/records/settings/roles',
      transformResponse: (
        response: { items: { name: string }[] } | { data?: { items: { name: string }[] } }
      ) => unwrapRecordsResult(response),
      providesTags: [{ type: studentType.student, id: 'RECORDS-SETTINGS-ROLES' }],
    }),
    getStudentRecordsSettings: builder.query<
      StudentRecordsSettings,
      { academicYearId?: string } | void
    >({
      query: (params) => ({ url: '/students/records/settings', params: params ?? undefined }),
      transformResponse: (response: StudentRecordsSettings | { data?: StudentRecordsSettings }) =>
        unwrapRecordsResult(response),
      providesTags: (_result, _error, params) => settingsTag(params?.academicYearId),
    }),
    saveStudentRecordsDraft: builder.mutation<StudentRecordsSettings, SaveRecordsDraft>({
      query: (body) => ({ url: '/students/records/settings/draft', method: 'PUT', body }),
      transformResponse: (response: StudentRecordsSettings | { data?: StudentRecordsSettings }) =>
        unwrapRecordsResult(response),
      invalidatesTags: (_result, error, body) => (error ? [] : settingsTag(body.academicYearId)),
    }),
    previewStudentRecordsPolicy: builder.mutation<RecordsPolicyPreview, SaveRecordsDraft>({
      query: (body) => ({ url: '/students/records/settings/preview', method: 'POST', body }),
      transformResponse: (response: RecordsPolicyPreview | { data?: RecordsPolicyPreview }) =>
        unwrapRecordsResult(response),
    }),
    publishStudentRecordsPolicy: builder.mutation<
      StudentRecordsSettings,
      { academicYearId?: string | null; concurrencyStamp: string }
    >({
      query: (body) => ({ url: '/students/records/settings/publish', method: 'POST', body }),
      transformResponse: (response: StudentRecordsSettings | { data?: StudentRecordsSettings }) =>
        unwrapRecordsResult(response),
      invalidatesTags: (_result, error, body) => (error ? [] : [studentType.student]),
    }),
    getStudentRecordsDirectory: builder.query<
      RecordsPage<StudentDirectoryItem>,
      StudentDirectoryInput
    >({
      query: (params) => ({
        url: '/students/records/directory',
        params: studentDirectoryQueryParams(params),
      }),
      transformResponse: (
        response: RecordsPage<StudentDirectoryItem> | { data?: RecordsPage<StudentDirectoryItem> }
      ) => unwrapRecordsResult(response),
      providesTags: directoryTag,
    }),
    getStudentRecordsLegacyOverrides: builder.query<
      RecordsPage<RecordsLegacyOverride>,
      { skipCount?: number; maxResultCount?: number }
    >({
      query: (params) => ({ url: '/students/records/directory/legacy-overrides', params }),
      transformResponse: (
        response: RecordsPage<RecordsLegacyOverride> | { data?: RecordsPage<RecordsLegacyOverride> }
      ) => unwrapRecordsResult(response),
      providesTags: [{ type: studentType.student, id: 'RECORDS-LEGACY' }],
    }),
    getStudentRecordsMigrationReview: builder.query<
      RecordsLegacyOverride[],
      { fingerprint: string; owner: string }
    >({
      async queryFn({ fingerprint, owner }, _api, _options, fetchPage) {
        const batch: RecordsLegacyOverride[] = [];
        const seen = new Set<string>();
        let total: number | undefined;
        let offset = 0;
        do {
          const pageRequest = {
            url: '/students/records/directory/legacy-overrides',
            params: { skipCount: offset, maxResultCount: 100 },
            expectedSessionOwner: owner,
          };
          const result = await fetchPage(pageRequest);
          if (result.error) return { error: result.error };
          const page = unwrapRecordsResult(result.data as RecordsPage<RecordsLegacyOverride> | { data: RecordsPage<RecordsLegacyOverride> });
          if (!page || !Array.isArray(page.items) || (total !== undefined && page.totalCount !== total))
            return migrationReviewError('The historical review list changed. Reload the migration batch.');
          total = page.totalCount;
          if (!page.items.length && offset < total) return migrationReviewError('The historical review list is incomplete.');
          for (const request of page.items) {
            if (seen.has(request.id)) return migrationReviewError('The historical review list changed.');
            seen.add(request.id);
            const evidence = /^DDVS CSV SHA256 ([a-f0-9]{64}); record (\d+)$/.exec(request.evidenceReference ?? '');
            if (evidence?.[1] === fingerprint && request.reason === importedRecordReason) batch.push(request);
          }
          offset += page.items.length;
        } while (offset < total);
        return { data: batch };
      },
      keepUnusedDataFor: 0,
    }),
    approveStudentRecordsMigrationReviewChunk: builder.mutation<
      { approved: number; failed: number },
      { owner: string; items: Pick<RecordsLegacyOverride, 'id' | 'concurrencyStamp' | 'requestedByUserId'>[]; remarks: string }
    >({
      async queryFn({ owner, items, remarks }, requestApi, _options, approveRequest) {
        const reviewerId = owner.split(':')[1];
        if (!reviewerId || !items.length || items.length > 48 || items.some(item => !item.concurrencyStamp || item.requestedByUserId === reviewerId))
          return migrationReviewError('The migration requests require a separate reviewer and valid review versions.');
        let approved = 0;
        let failed = 0;
        for (let offset = 0; offset < items.length; offset += 4) {
          if (requestApi.signal.aborted) break;
          const results = await Promise.all(items.slice(offset, offset + 4).map(async item => {
            const command = {
              url: `/students/records/directory/legacy-overrides/${item.id}/approve`,
              method: 'POST',
              body: { concurrencyStamp: item.concurrencyStamp, remarks },
              expectedSessionOwner: owner,
            };
            const result = await approveRequest(command);
            if (result.error) return false;
            const decision = unwrapRecordsResult(result.data as RecordsLegacyOverride | { data: RecordsLegacyOverride });
            return decision.status === 'Approved' && decision.decidedByUserId === reviewerId;
          }));
          approved += results.filter(Boolean).length;
          failed += results.filter(result => !result).length;
          if (failed) break;
        }
        return { data: { approved, failed: items.length - approved } };
      },
      invalidatesTags: (result) => result?.approved ? [...directoryTag, { type: studentType.student, id: 'RECORDS-LEGACY' }] : [],
    }),
    getStudentRecordsLegacyCandidates: builder.query<
      RecordsPage<StudentDirectoryItem>,
      StudentDirectoryInput
    >({
      query: (params) => ({ url: '/students/records/directory/legacy-candidates', params }),
      transformResponse: (
        response: RecordsPage<StudentDirectoryItem> | { data?: RecordsPage<StudentDirectoryItem> }
      ) => unwrapRecordsResult(response),
      providesTags: [{ type: studentType.student, id: 'RECORDS-LEGACY' }],
    }),
    requestStudentRecordsLegacyOverride: builder.mutation<
      RecordsLegacyOverride,
      { studentId: string; reason: string; evidenceReference?: string }
    >({
      query: ({ studentId, ...body }) => ({
        url: `/students/records/directory/${studentId}/legacy-overrides`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: RecordsLegacyOverride | { data?: RecordsLegacyOverride }) =>
        unwrapRecordsResult(response),
      invalidatesTags: (_result, error) =>
        error ? [] : [{ type: studentType.student, id: 'RECORDS-LEGACY' }],
    }),
    approveStudentRecordsLegacyOverride: builder.mutation<
      RecordsLegacyOverride,
      { id: string; remarks?: string; concurrencyStamp?: string | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/students/records/directory/legacy-overrides/${id}/approve`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: RecordsLegacyOverride | { data?: RecordsLegacyOverride }) =>
        unwrapRecordsResult(response),
      invalidatesTags: (_result, error) =>
        error ? [] : [...directoryTag, { type: studentType.student, id: 'RECORDS-LEGACY' }],
    }),
    rejectStudentRecordsLegacyOverride: builder.mutation<
      RecordsLegacyOverride,
      { id: string; remarks?: string; concurrencyStamp?: string | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/students/records/directory/legacy-overrides/${id}/reject`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: RecordsLegacyOverride | { data?: RecordsLegacyOverride }) =>
        unwrapRecordsResult(response),
      invalidatesTags: (_result, error) =>
        error ? [] : [{ type: studentType.student, id: 'RECORDS-LEGACY' }],
    }),
  }),
});
export const {
  useGetStudentRecordsDirectoryOptionsQuery,
  useGetStudentRecordsSettingsRolesQuery,
  useGetStudentRecordsSettingsQuery,
  useSaveStudentRecordsDraftMutation,
  usePreviewStudentRecordsPolicyMutation,
  usePublishStudentRecordsPolicyMutation,
  useGetStudentRecordsDirectoryQuery,
  useGetStudentRecordsLegacyOverridesQuery,
  useLazyGetStudentRecordsMigrationReviewQuery,
  useApproveStudentRecordsMigrationReviewChunkMutation,
  useGetStudentRecordsLegacyCandidatesQuery,
  useRequestStudentRecordsLegacyOverrideMutation,
  useApproveStudentRecordsLegacyOverrideMutation,
  useRejectStudentRecordsLegacyOverrideMutation,
} = studentRecordsApi;
