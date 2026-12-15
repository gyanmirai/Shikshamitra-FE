import { api } from 'src/redux/service';
import { studentAdmissionsCrmType } from 'src/redux/tagTypes';

import type { AdmissionApplicationStatus } from './admission-applications-api';

export type AdmissionApplicantProfile = {
  id: string;
  familyId: string;
  firstName: string;
  middleName?: string | null;
  lastName?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
};
export type UpdateAdmissionApplicantProfile = {
  firstName: string;
  middleName?: string | null;
  lastName?: string | null;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  guardianMobile?: string | null;
  guardianEmail?: string | null;
};
export type AdmissionApplicant360 = {
  applicant: AdmissionApplicantProfile;
  family?: { id: string; familyNumber: string };
  primaryGuardian?: {
    firstName: string;
    lastName?: string | null;
    mobile: string;
    email?: string | null;
  };
  applications: {
    id: string;
    applicationNumber: string;
    status: AdmissionApplicationStatus;
    assignedCounsellorId?: string | null;
    assignedCounsellorName?: string | null;
    creationTime: string;
    lastSavedAt?: string | null;
    submittedAt?: string | null;
    decisionReason?: string | null;
    offerExpiresAt?: string | null;
    enrolledStudentId?: string | null;
    currentStageInstanceId?: string | null;
    stages: {
      code: string;
      name: string;
      stageType: number;
      status: number;
      displayOrder: number;
      enteredAt?: string | null;
      completedAt?: string | null;
    }[];
  }[];
  activities: { id: string; activityType: string; description: string; occurredAt: string }[];
  notes: AdmissionApplicantNote[];
};
export type AdmissionApplicantNote = {
  id: string;
  applicantId: string;
  text: string;
  creationTime: string;
  lastEditedAt?: string | null;
  creatorId?: string | null;
};

export type AdmissionJourneyActivity = {
  id: string;
  activityType: string;
  description: string;
  occurredAt: string;
  creatorId?: string | null;
  actorName?: string | null;
};
type Result<T> = { data?: T };
const unwrap = <T>(response: Result<T> | T): T =>
  response && typeof response === 'object' && 'data' in response && response.data !== undefined
    ? response.data
    : (response as T);
export const admissionApplicantsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionJourneyActivities: builder.query<AdmissionJourneyActivity[], string>({
      query: (id) => `/student/enrollment/admissions/activities/applicant/${id}`,
      transformResponse: (
        response: Result<AdmissionJourneyActivity[]> | AdmissionJourneyActivity[]
      ) => unwrap(response),
      providesTags: [
        { type: studentAdmissionsCrmType.admissionInquiry, id: 'ACTIVITY' },
        studentAdmissionsCrmType.admissionApplicant,
        studentAdmissionsCrmType.admissionApplication,
      ],
    }),
    getAdmissionApplicant360: builder.query<AdmissionApplicant360, string>({
      query: (id) => `/student/enrollment/admissions/applicants/${id}`,
      transformResponse: (response: Result<AdmissionApplicant360> | AdmissionApplicant360) =>
        unwrap(response),
      providesTags: [
        studentAdmissionsCrmType.admissionApplicant,
        studentAdmissionsCrmType.admissionApplication,
      ],
    }),
    updateAdmissionApplicantProfile: builder.mutation<
      AdmissionApplicantProfile,
      { applicantId: string; body: UpdateAdmissionApplicantProfile }
    >({
      query: ({ applicantId, body }) => ({
        url: `/student/enrollment/admissions/applicants/${applicantId}/profile`,
        method: 'PUT',
        body,
      }),
      transformResponse: (
        response: Result<AdmissionApplicantProfile> | AdmissionApplicantProfile
      ) => unwrap(response),
      invalidatesTags: [
        studentAdmissionsCrmType.admissionApplicant,
        studentAdmissionsCrmType.admissionApplication,
      ],
    }),
    createAdmissionApplicantNote: builder.mutation<
      AdmissionApplicantNote,
      { applicantId: string; text: string }
    >({
      query: ({ applicantId, text }) => ({
        url: `/student/enrollment/admissions/applicants/${applicantId}/notes`,
        method: 'POST',
        body: { text },
      }),
      transformResponse: (response: Result<AdmissionApplicantNote> | AdmissionApplicantNote) =>
        unwrap(response),
      async onQueryStarted({ applicantId }, { dispatch, queryFulfilled }) {
        const saved = await queryFulfilled.then(
          ({ data }) => data,
          () => undefined
        );
        if (!saved?.id || saved.applicantId !== applicantId) return;
        dispatch(
          admissionApplicantsApi.util.updateQueryData(
            'getAdmissionApplicant360',
            applicantId,
            (draft) => {
              draft.notes ??= [];
              if (!draft.notes.some((note) => note.id === saved.id)) draft.notes.unshift(saved);
            }
          )
        );
      },
      invalidatesTags: (_result, error) =>
        error ? [] : [studentAdmissionsCrmType.admissionApplicant],
    }),
    updateAdmissionApplicantNote: builder.mutation<
      AdmissionApplicantNote,
      { applicantId: string; noteId: string; text: string }
    >({
      query: ({ applicantId, noteId, text }) => ({
        url: `/student/enrollment/admissions/applicants/${applicantId}/notes/${noteId}`,
        method: 'PUT',
        body: { text },
      }),
      transformResponse: (response: Result<AdmissionApplicantNote> | AdmissionApplicantNote) =>
        unwrap(response),
      invalidatesTags: [studentAdmissionsCrmType.admissionApplicant],
    }),
  }),
});
export const {
  useGetAdmissionApplicant360Query,
  useUpdateAdmissionApplicantProfileMutation,
  useCreateAdmissionApplicantNoteMutation,
  useUpdateAdmissionApplicantNoteMutation,
} = admissionApplicantsApi;
