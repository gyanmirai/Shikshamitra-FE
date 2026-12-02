import { api } from 'src/redux/service';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';

import type { ClaimKind, ClaimStatus, CreditDomain, DeliveryMode, CreditChannel } from './teacher-performance-pilot-api';

const root = '/hr/school-cpd';
const tag = 'SchoolCpd';
type OwnerRequest = { owner: string };
export type CpdAccess = { own: boolean; setup: boolean; record: boolean; review: boolean; report: boolean };
export type CpdPeriod = {
  id: string; boardId: string; boardName: string; startsOn: string; endsOn: string;
  policyReference: string; isCbse: boolean; acceptSignedRoster: boolean; allowOwnClaims: boolean;
};
export type CpdBoard = { id: string; academicYearId: string; label: string; isCbse: boolean };
export type CpdEmployee = { id: string; name: string; code: string };
export type CpdParticipant = CpdEmployee & { revision: number; employeeId: string; startsOn: string; endsOn: string };
export type CpdPopulationOutcome = { code: string; status: 'Assigned' | 'AlreadyAssigned' | 'CheckStaffCodeOrDates' };
export type CpdRecord = {
  id: string; revision: number; employeeId: string; periodId: string | null; name: string;
  activity: string; provider: string; sessionReference: string; completedOn: string;
  kind: ClaimKind; mode: DeliveryMode; claimedMinutes: number | null; status: ClaimStatus;
  verifiedMinutes: number | null; creditedMinutes: number; channel: CreditChannel | null;
  domain: CreditDomain | null; subjectSpecific: boolean | null; classificationReference: string;
  evidenceReference: string | null; note: string | null; canReview: boolean; dutyNominee: boolean;
  nominationReference: string | null; dutyStartsAt: string | null; dutyEndsAt: string | null; canCorrect: boolean;
  entryOrigin: number; rosterAttestation: boolean; decisionPolicyReference: string | null;
};
export type CpdProgress = {
  id: string; name: string; code: string; creditedMinutes: number; boardMinutes: number; schoolMinutes: number; openItems: number;
};
export type CpdRosterOutcome = { employeeId: string; periodId: string; status: string; claimId?: string };
export type CpdRosterResult = { sessionId?: string; rows: CpdRosterOutcome[] };
type Page = { skipCount: number; maxResultCount: number };
type SaveOptions = OwnerRequest & { path: string; body: object };

export const schoolCpdApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getSchoolCpdAccess: builder.query<CpdAccess, string>({
      query: (expectedSessionOwner) => ({ url: `${root}/access`, expectedSessionOwner }),
      keepUnusedDataFor: 0,
    }),
    getSchoolCpdPeriods: builder.query<CpdPeriod[], OwnerRequest & { own: boolean }>({
      query: ({ owner, own }) => ({ url: `${root}/periods`, params: { own }, expectedSessionOwner: owner }),
      providesTags: [tag], keepUnusedDataFor: 0,
    }),
    getSchoolCpdBoards: builder.query<CpdBoard[], string>({
      query: (expectedSessionOwner) => ({ url: `${root}/boards`, expectedSessionOwner }),
      keepUnusedDataFor: 0,
    }),
    findSchoolCpdEmployees: builder.query<CpdEmployee[], OwnerRequest & { search: string }>({
      query: ({ owner, search }) => ({ url: `${root}/employees`, params: { search }, expectedSessionOwner: owner }),
      keepUnusedDataFor: 0,
    }),
    getSchoolCpdParticipants: builder.query<CpdParticipant[], OwnerRequest & { periodId: string }>({
      query: ({ owner, periodId }) => ({ url: `${root}/periods/${periodId}/participants`, expectedSessionOwner: owner }),
      providesTags: [tag], keepUnusedDataFor: 0,
    }),
    getSchoolCpdProgress: builder.query<CpdProgress[], OwnerRequest & { periodId: string }>({
      query: ({ owner, periodId }) => ({ url: `${root}/periods/${periodId}/progress`, expectedSessionOwner: owner }),
      providesTags: [tag], keepUnusedDataFor: 0,
    }),
    getSchoolCpdRecords: builder.query<{ items: CpdRecord[]; totalCount: number },
      OwnerRequest & Page & { periodId?: string; own: boolean; unassigned: boolean }>({
      query: ({ owner, ...params }) => ({ url: `${root}/records`, params, expectedSessionOwner: owner }),
      providesTags: [tag], keepUnusedDataFor: 0,
    }),
    saveSchoolCpd: builder.mutation<unknown, SaveOptions>({
      query: ({ owner, path, body }) => ({ url: `${root}/${path}`, method: 'POST', body, expectedSessionOwner: owner }),
      invalidatesTags: (_result, error) => error ? [] : [tag],
    }),
    previewSchoolCpdRoster: builder.mutation<CpdRosterResult, OwnerRequest & { body: object }>({
      query: ({ owner, body }) => ({ url: `${root}/roster/preview`, method: 'POST', body, expectedSessionOwner: owner }),
    }),
    downloadSchoolCpdWorkbook: builder.mutation<void, OwnerRequest & { periodId: string }>({
      async queryFn({ owner, periodId }, _api, _options, baseQuery) {
        const sessionRevision = getAuthSessionCacheRevision();
        const request = {
          url: `${root}/periods/${periodId}/inspection.xlsx`,
          expectedSessionOwner: owner,
          responseHandler: (response: Response) => response.ok ? response.blob() : response.text(),
        };
        const result = await baseQuery(request);
        if (result.error) return { error: result.error };
        if (!isAuthSessionOwnerCurrent(sessionRevision, owner)) {
          return { error: { status: 'CUSTOM_ERROR', error: 'The authentication session changed. Please retry the request.' } };
        }
        if (!(result.data instanceof Blob) || !result.data.type.includes('spreadsheetml.sheet')) {
          return { error: { status: 'CUSTOM_ERROR', error: 'The inspection workbook was unavailable.' } };
        }
        const url = URL.createObjectURL(result.data);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'CPD-inspection.xlsx';
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        return { data: undefined };
      },
    }),
  }),
});

export const {
  useGetSchoolCpdAccessQuery, useGetSchoolCpdBoardsQuery, useGetSchoolCpdPeriodsQuery,
  useFindSchoolCpdEmployeesQuery, useGetSchoolCpdParticipantsQuery, useGetSchoolCpdRecordsQuery, useGetSchoolCpdProgressQuery,
  useSaveSchoolCpdMutation, usePreviewSchoolCpdRosterMutation, useDownloadSchoolCpdWorkbookMutation,
} = schoolCpdApi;
