import { api } from 'src/redux/service';
import { refreshBadgeAfter } from 'src/redux/communication/notification-badge-api';

const root = '/hr/professional-management/appraisals';
const tag = (id: string) => ({ type: 'StaffAppraisals' as const, id });
const eligibleTag = (owner: string, cycleId: string) => tag(`eligible:${owner}:${cycleId}`);

export type Year = { id: string; name: string; startsOn: string; endsOn: string };
export type Staff = { id: string; userId: string; code: string; name: string };
export type Criterion = { name: string; guidance: string; weight: number };
export type Rating = { score: number; evidence: string };
export type Rubric = { id: string; name: string; criteria: Criterion[] };
export type Relationship = 'Peer' | 'DirectReport' | 'Supervisor' | 'Colleague';
export type ImprovementPlan = {
  objective: string;
  successMeasure: string;
  support: string;
  dueDate: string;
};
export type Cycle = {
  approvalLevels?: number;
  name: string;
  academicYearId: string;
  startsOn: string;
  endsOn: string;
  criteria: Criterion[];
  assignments: {
    employeeId: string;
    reviewerId: string;
    contributors?: { employeeId: string; relationship: Relationship }[];
  }[];
};
export type Review = {
  id: string;
  cycleId: string;
  cycleName: string;
  isHistorical: boolean;
  canAddAssignments: boolean;
  employeeName: string;
  reviewerName: string;
  startsOn: string;
  endsOn: string;
  status: string;
  revision: number;
  canReflect: boolean;
  canReview: boolean;
  canPublish: boolean;
  canRespond: boolean;
  employeeId: string;
  reviewerId: string;
  canReassign: boolean;
  canResolve: boolean;
  canApprove: boolean;
  canContribute: boolean;
  canFollowUp: boolean;
  approvalLevels: number;
  approvalsCompleted: number;
};
export type Detail = Review & {
  criteria: Criterion[];
  reflection?: string;
  improvementPlan?: ImprovementPlan;
  followUps: { note: string; completed: boolean; nextDate?: string; at: string }[];
  approvals: { note: string; at: string }[];
  contributions: { relationship: Relationship; strengths: string; suggestions: string }[];
  invitedCount: number;
  isContributorOnly: boolean;
  originalRatings?: Rating[];
  ratings?: Rating[];
  feedback?: string;
  developmentPlan?: string;
  weightedScore?: number;
  response?: string;
  resolution?: string;
  history: { action: string; at: string }[];
};
type Transition =
  | { action: 'reassign'; body: { reviewerId: string; reason: string } }
  | { action: 'reflect'; body: { reflection: string } }
  | {
      action: 'review';
      body: {
        ratings: Rating[];
        feedback: string;
        developmentPlan: string;
        improvementPlan?: ImprovementPlan;
      };
    }
  | { action: 'approve'; body: { note: string } }
  | { action: 'contribute'; body: { strengths: string; suggestions: string } }
  | { action: 'follow-up'; body: { note: string; completed: boolean; nextDate?: string } }
  | { action: 'publish'; body: object }
  | { action: 'respond'; body: { dispute: boolean; response: string } }
  | { action: 'resolve'; body: { resolution: string; ratings?: Rating[] } };

type Lookup = { owner: string; academicYearId: string; search?: string };
type Page<T> = { items: T[]; totalCount: number };
type Change = { owner: string; id: string; expectedRevision: number } & Transition;

export const appraisalsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    appraisalRubrics: builder.query<Rubric[], string>({
      query: (expectedSessionOwner) => ({ url: `${root}/rubrics`, expectedSessionOwner }),
      keepUnusedDataFor: 0,
      providesTags: (_result, _error, owner) => [tag(`rubrics:${owner}`)],
    }),
    saveRubric: builder.mutation<Rubric, { owner: string; body: Omit<Rubric, 'id'> }>({
      query: ({ owner, body }) => ({
        url: `${root}/rubrics`,
        method: 'POST',
        body,
        expectedSessionOwner: owner,
      }),
      invalidatesTags: (_result, _error, { owner }) => [tag(`rubrics:${owner}`)],
    }),
    archiveRubric: builder.mutation<void, { owner: string; id: string }>({
      query: ({ owner, id }) => ({
        url: `${root}/rubrics/${id}`,
        method: 'DELETE',
        expectedSessionOwner: owner,
      }),
      invalidatesTags: (_result, _error, { owner }) => [tag(`rubrics:${owner}`)],
    }),
    appraisalYears: builder.query<Year[], string>({
      query: (expectedSessionOwner) => ({ url: `${root}/years`, expectedSessionOwner }),
      keepUnusedDataFor: 0,
    }),
    appraisalStaff: builder.query<
      Page<Staff>,
      Lookup & { skipCount?: number; excludeCycleId?: string }
    >({
      query: ({ owner, ...query }) => ({
        url: `${root}/staff`,
        params: { skipCount: 0, ...query, maxResultCount: 25 },
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
      providesTags: (_, __, { owner, excludeCycleId }) =>
        excludeCycleId ? [eligibleTag(owner, excludeCycleId)] : [],
    }),
    appraisalReviews: builder.query<
      Page<Review>,
      Lookup & {
        skipCount: number;
        maxResultCount: number;
        status?: string;
        sortBy?: string;
        descending?: boolean;
        filters?: { column: string; type: string; value: string }[];
      }
    >({
      query: ({ owner, filters = [], ...params }) => ({
        url: `${root}/reviews`,
        params: {
          ...params,
          ...Object.fromEntries(
            filters.flatMap(({ column, type, value }, i) => [
              [`filters[${i}].column`, column],
              [`filters[${i}].type`, type],
              [`filters[${i}].value`, value],
            ])
          ),
        },
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
      providesTags: (_result, _error, { owner }) => [tag(owner)],
    }),
    appraisalDetail: builder.query<Detail, { owner: string; id: string }>({
      query: ({ owner, id }) => ({ url: `${root}/reviews/${id}`, expectedSessionOwner: owner }),
      keepUnusedDataFor: 0,
      providesTags: (_result, _error, { owner }) => [tag(owner)],
    }),
    launchAppraisals: builder.mutation<{ id: string }, { owner: string; body: Cycle }>({
      onQueryStarted: refreshBadgeAfter('Deadlines'),
      query: ({ owner, body }) => ({
        url: `${root}/cycles`,
        expectedSessionOwner: owner,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error, { owner }) =>
        !error || error.status === 403 || error.status === 404 || error.status === 409
          ? [tag(owner)]
          : [],
    }),
    addAppraisalAssignments: builder.mutation<
      { id: string },
      { owner: string; cycleId: string; assignments: Cycle['assignments'] }
    >({
      query: ({ owner, cycleId, assignments }) => ({
        url: `${root}/cycles/${cycleId}/assignments`,
        expectedSessionOwner: owner,
        method: 'POST',
        body: { assignments },
      }),
      onQueryStarted: refreshBadgeAfter('Deadlines'),
      invalidatesTags: (_result, error, { owner, cycleId }) =>
        !error || error.status === 403 || error.status === 404 || error.status === 409
          ? [tag(owner), eligibleTag(owner, cycleId)]
          : [],
    }),
    changeAppraisal: builder.mutation<{ id: string }, Change>({
      onQueryStarted: refreshBadgeAfter('Deadlines'),
      query: ({ owner, id, action, expectedRevision, body }) => ({
        url: `${root}/reviews/${id}/${action}`,
        method: 'POST',
        body: { ...body, expectedRevision },
        expectedSessionOwner: owner,
      }),
      invalidatesTags: (_result, error, { owner }) =>
        !error || error.status === 403 || error.status === 404 || error.status === 409
          ? [tag(owner)]
          : [],
    }),
  }),
});

export const {
  useAppraisalRubricsQuery,
  useSaveRubricMutation,
  useArchiveRubricMutation,
  useAppraisalYearsQuery,
  useAppraisalStaffQuery,
  useAppraisalReviewsQuery,
  useAppraisalDetailQuery,
  useLaunchAppraisalsMutation,
  useAddAppraisalAssignmentsMutation,
  useChangeAppraisalMutation,
} = appraisalsApi;
