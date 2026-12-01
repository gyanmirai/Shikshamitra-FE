import { api } from 'src/redux/service';
import { studentAdmissionsCrmType as tags } from 'src/redux/tagTypes';

import { ASSESSMENTS_URL, unwrapAssessment } from './admission-assessment-types';

import type {
  AssessmentBookingPreview,
  AssessmentSelectedBooking,
  AssessmentSessionConfirmation,
} from './admission-assessment-types';

export type AssessmentSlotAssignmentInput = {
  slotId: string;
  date: string;
  roomId: string;
  interviewerId?: string;
};

export type ConfirmAssessmentSlotAssignment = AssessmentSlotAssignmentInput & {
  previewFingerprint: string;
  bookings: AssessmentSelectedBooking[];
  idempotencyKey: string;
};

export const admissionAssessmentSlotAssignmentsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    previewAssessmentSlotAssignment: builder.mutation<
      AssessmentBookingPreview,
      AssessmentSlotAssignmentInput & { stageInstanceIds: string[] }
    >({
      query: (body) => ({
        url: `${ASSESSMENTS_URL}/slots/assignments/preview`,
        method: 'POST',
        body,
      }),
      transformResponse: unwrapAssessment<AssessmentBookingPreview>,
    }),
    confirmAssessmentSlotAssignment: builder.mutation<
      AssessmentSessionConfirmation,
      ConfirmAssessmentSlotAssignment
    >({
      query: (body) => ({
        url: `${ASSESSMENTS_URL}/slots/assignments/confirm`,
        method: 'POST',
        body,
      }),
      transformResponse: unwrapAssessment<AssessmentSessionConfirmation>,
      invalidatesTags: (result) =>
        result ? [tags.exam, tags.admissionApplication, tags.admissionApplicant] : [],
    }),
  }),
});

export const {
  usePreviewAssessmentSlotAssignmentMutation,
  useConfirmAssessmentSlotAssignmentMutation,
} = admissionAssessmentSlotAssignmentsApi;
