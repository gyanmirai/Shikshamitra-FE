import { api } from 'src/redux/service';

export enum GoalStatus { Proposed, Agreed, Completed, Deferred }
export enum GrowthOperation { Propose, Agree, DraftObservation, ShareObservation, TeacherContext, Handover, FollowUp, Complete, Defer }
export enum ClaimStatus { Draft, Submitted, NeedsCorrection, Rejected, Verified, Reversed }
export enum ClaimKind { Attendance, PrescribedContribution }
export enum DeliveryMode { InPerson, Online, Blended, Contribution }
export enum CreditChannel { BoardGovernment, SchoolComplex, LocalOnly }
export enum CreditDomain { Ethics, KnowledgeAndPractice, ProfessionalGrowth }

export interface PilotContext {
  paused: boolean;
  coaching: boolean;
  cpd: boolean;
  cohortName: string | null;
  ownEnrollmentActive: boolean;
  canStart: boolean;
  schoolCpd: boolean;
  startsOn: string | null;
  endsOn: string | null;
}

export interface PilotCohort {
  id: string;
  revision: number;
  academicYearId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  cpdStartsOn: string;
  cpdEndsOn: string;
  goalPrompt: string;
  gujaratiPrompt: string;
  worksheetReference: string;
  worksheetOfficerUserId: string | null;
}

export interface PilotYear { id: string; name: string }
export interface PilotEmployee { id: string; userId: string; name: string; code: string }
export interface PilotMember {
  id: string;
  revision: number;
  teacherEmployeeId: string;
  teacherName: string;
  mentorEmployeeId: string | null;
  mentorName: string;
  closed: boolean;
}

export interface GrowthPlan {
  memberId: string;
  teacherName: string;
  revision: number;
  mentorRevision: number;
  isTeacher: boolean;
  selfDirected: boolean;
  closed: boolean;
  status: GoalStatus | null;
  goalPrompt: string;
  gujaratiPrompt: string;
  goal: string | null;
  action: string | null;
  support: string | null;
  dueOn: string | null;
  observationContext: string | null;
  strength: string | null;
  nextAction: string | null;
  followUpDueOn: string | null;
  observationShared: boolean;
  teacherContext: string | null;
  handover: string | null;
  needsHandover: boolean;
  followedUpOn: string | null;
  followUp: string | null;
  closureReason: string | null;
}

export interface ClaimDetails {
  activity: string;
  provider: string;
  sessionReference: string | null;
  completedOn: string;
  kind: ClaimKind;
  mode: DeliveryMode;
  claimedAttendanceMinutes: number | null;
}

export interface CpdClaim extends ClaimDetails {
  id: string;
  revision: number;
  teacherName: string;
  status: ClaimStatus;
  verifiedAttendanceMinutes: number | null;
  creditedMinutes: number;
  channel: CreditChannel | null;
  domain: CreditDomain | null;
  profileReference: string | null;
  note: string | null;
  evidenceReference: string | null;
  canDecide: boolean;
}

export interface CpdWorksheet {
  reference: string;
  startsOn: string;
  endsOn: string;
  asOf: string;
  staffCount: number;
  verifiedClaimCount: number;
  totals: { channel: CreditChannel; domain: CreditDomain; mode: DeliveryMode; minutes: number }[];
}

export interface PilotPage { skipCount: number; maxResultCount: number }
interface Page<T> { totalCount: number; items: T[] }
interface CommandResult { id: string; appliedRevision: number; replayed: boolean }
interface PilotScope { owner: string }
interface PilotWrite extends PilotScope {
  path: string;
  method: 'PUT' | 'POST';
  body: { requestId: string; expectedRevision: number } & Record<string, unknown>;
}

const root = '/hr/professional-management/pilot';
const tag = 'TeacherPerformancePilot';
const pilotTag = (owner: string) => ({ type: tag, id: owner } as const);

export const teacherPilotApi = api.enhanceEndpoints({ addTagTypes: [tag] }).injectEndpoints({
  endpoints: (builder) => ({
    getTeacherPilotContext: builder.query<PilotContext, string>({
      query: (expectedSessionOwner) => ({ url: `${root}/context`, expectedSessionOwner }),
      providesTags: (_result, _error, owner) => [pilotTag(owner)],
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotCohort: builder.query<PilotCohort | null, string>({
      query: (expectedSessionOwner) => ({ url: `${root}/cohort`, expectedSessionOwner }),
      providesTags: (_result, _error, owner) => [pilotTag(owner)],
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotYears: builder.query<PilotYear[], string>({
      query: (expectedSessionOwner) => ({ url: `${root}/cohort/years`, expectedSessionOwner }),
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotStaff: builder.query<Page<PilotEmployee>, PilotScope & { academicYearId: string; search: string }>({
      query: ({ owner, ...params }) => ({ url: `${root}/cohort/employee-options`, params, expectedSessionOwner: owner }),
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotMembers: builder.query<Page<PilotMember>, PilotScope & PilotPage>({
      query: ({ owner, ...params }) => ({ url: `${root}/cohort/members`, params, expectedSessionOwner: owner }),
      providesTags: (_result, _error, { owner }) => [pilotTag(owner)],
      keepUnusedDataFor: 0,
    }),
    getTeacherGrowthPlans: builder.query<Page<GrowthPlan>, PilotScope & PilotPage>({
      query: ({ owner, ...params }) => ({ url: `${root}/growth`, params, expectedSessionOwner: owner }),
      providesTags: (_result, _error, { owner }) => [pilotTag(owner)],
      keepUnusedDataFor: 0,
    }),
    getTeacherCpdClaims: builder.query<Page<CpdClaim>, PilotScope & PilotPage & { verify: boolean }>({
      query: ({ owner, ...params }) => ({ url: `${root}/cpd/claims`, params, expectedSessionOwner: owner }),
      providesTags: (_result, _error, { owner }) => [pilotTag(owner)],
      keepUnusedDataFor: 0,
    }),
    getTeacherCpdWorksheet: builder.query<CpdWorksheet, string>({
      query: (expectedSessionOwner) => ({ url: `${root}/cpd/worksheet`, expectedSessionOwner }),
      providesTags: (_result, _error, owner) => [pilotTag(owner)],
      keepUnusedDataFor: 0,
    }),
    writeTeacherPilot: builder.mutation<CommandResult, PilotWrite>({
      query: ({ owner, path, method, body }) => ({ url: `${root}${path}`, method, body, expectedSessionOwner: owner }),
      // Recheck revoked access and conflicts. A transient write failure must not
      // also replace the open editor with a failed background read.
      invalidatesTags: (_result, error, { owner }) =>
        !error || error.status === 403 || error.status === 404 || error.status === 409
          ? [pilotTag(owner)]
          : [],
    }),
  }),
});

export const {
  useGetTeacherPilotContextQuery,
  useGetTeacherPilotCohortQuery,
  useGetTeacherPilotYearsQuery,
  useGetTeacherPilotStaffQuery,
  useGetTeacherPilotMembersQuery,
  useGetTeacherGrowthPlansQuery,
  useGetTeacherCpdClaimsQuery,
  useGetTeacherCpdWorksheetQuery,
  useWriteTeacherPilotMutation,
} = teacherPilotApi;
