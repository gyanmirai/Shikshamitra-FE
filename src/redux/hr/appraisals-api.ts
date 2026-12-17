import { api } from 'src/redux/service';

const root = '/hr/professional-management/appraisals';
const tag = (id: string) => ({ type: 'StaffAppraisals' as const, id });

export type Year = { id: string; name: string; startsOn: string; endsOn: string };
export type Staff = { id: string; userId: string; code: string; name: string };
export type Criterion = { name: string; guidance: string; weight: number };
export type Rating = { score: number; evidence: string };
export type Cycle = {
  name: string;
  academicYearId: string;
  startsOn: string;
  endsOn: string;
  criteria: Criterion[];
  assignments: { employeeId: string; reviewerId: string }[];
};
export type Review = {
  id: string;
  cycleId: string;
  cycleName: string;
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
};
export type Detail = Review & {
  criteria: Criterion[];
  reflection?: string;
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
  | { action: 'review'; body: { ratings: Rating[]; feedback: string; developmentPlan: string } }
  | { action: 'publish'; body: object }
  | { action: 'respond'; body: { dispute: boolean; response: string } }
  | { action: 'resolve'; body: { resolution: string; ratings?: Rating[] } };

type Lookup = { owner: string; academicYearId: string; search?: string };
type Page<T> = { items: T[]; totalCount: number };
type Change = { owner: string; id: string; expectedRevision: number } & Transition;

export const appraisalsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    appraisalYears: builder.query<Year[], string>({
      query: (expectedSessionOwner) => ({ url: `${root}/years`, expectedSessionOwner }),
      keepUnusedDataFor: 0,
    }),
    appraisalStaff: builder.query<Page<Staff>, Lookup>({
      query: ({ owner, ...query }) => ({
        url: `${root}/staff`,
        params: { ...query, skipCount: 0, maxResultCount: 25 },
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
    }),
    appraisalReviews: builder.query<
      Page<Review>,
      Lookup & { skipCount: number; maxResultCount: number; status?: string }
    >({
      query: ({ owner, ...params }) => ({
        url: `${root}/reviews`,
        params,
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
    changeAppraisal: builder.mutation<{ id: string }, Change>({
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
  useAppraisalYearsQuery,
  useAppraisalStaffQuery,
  useAppraisalReviewsQuery,
  useAppraisalDetailQuery,
  useLaunchAppraisalsMutation,
  useChangeAppraisalMutation,
} = appraisalsApi;
