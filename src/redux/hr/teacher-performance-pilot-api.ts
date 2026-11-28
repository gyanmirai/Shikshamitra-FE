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
  mentorEmployeeId: string;
  mentorName: string;
  closed: boolean;
}

export interface GrowthPlan {
  memberId: string;
  teacherName: string;
  revision: number;
  mentorRevision: number;
  isTeacher: boolean;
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
interface PilotWrite {
  path: string;
  method: 'PUT' | 'POST';
  body: { requestId: string; expectedRevision: number } & Record<string, unknown>;
}

const root = '/hr/professional-management/pilot';
const tag = 'TeacherPerformancePilot';

export const teacherPilotApi = api.enhanceEndpoints({ addTagTypes: [tag] }).injectEndpoints({
  endpoints: (builder) => ({
    getTeacherPilotContext: builder.query<PilotContext, void>({
      query: () => `${root}/context`,
      providesTags: [tag],
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotCohort: builder.query<PilotCohort | null, void>({
      query: () => `${root}/cohort`,
      providesTags: [tag],
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotYears: builder.query<PilotYear[], void>({
      query: () => `${root}/cohort/years`,
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotStaff: builder.query<Page<PilotEmployee>, { academicYearId: string; search: string }>({
      query: (params) => ({ url: `${root}/cohort/employee-options`, params }),
      keepUnusedDataFor: 0,
    }),
    getTeacherPilotMembers: builder.query<Page<PilotMember>, PilotPage>({
      query: (params) => ({ url: `${root}/cohort/members`, params }),
      providesTags: [tag],
      keepUnusedDataFor: 0,
    }),
    getTeacherGrowthPlans: builder.query<Page<GrowthPlan>, PilotPage>({
      query: (params) => ({ url: `${root}/growth`, params }),
      providesTags: [tag],
      keepUnusedDataFor: 0,
    }),
    getTeacherCpdClaims: builder.query<Page<CpdClaim>, PilotPage & { verify: boolean }>({
      query: (params) => ({ url: `${root}/cpd/claims`, params }),
      providesTags: [tag],
      keepUnusedDataFor: 0,
    }),
    getTeacherCpdWorksheet: builder.query<CpdWorksheet, void>({
      query: () => `${root}/cpd/worksheet`,
      providesTags: [tag],
      keepUnusedDataFor: 0,
    }),
    writeTeacherPilot: builder.mutation<CommandResult, PilotWrite>({
      query: ({ path, method, body }) => ({ url: `${root}${path}`, method, body }),
      invalidatesTags: [tag],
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
