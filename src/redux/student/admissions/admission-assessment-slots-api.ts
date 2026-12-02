
import { api } from 'src/redux/service';
import { studentAdmissionsCrmType as tags } from 'src/redux/tagTypes';

import { ASSESSMENTS_URL, unwrapAssessment } from './admission-assessment-types';

import type { AssessmentSessionType } from './admission-assessment-types';

export type AssessmentSlotInput = {
  name: string;
  assessmentType: AssessmentSessionType;
  startsAt: string;
  endsAt: string;
};

export type AssessmentSlot = AssessmentSlotInput & {
  id: string;
  concurrencyStamp: string;
  canDelete?: boolean;
};

export type AssessmentSlotListQuery = {
  search?: string;
  skipCount?: number;
  maxResultCount?: number;
};

type AssessmentSlotList = { items: AssessmentSlot[]; totalCount: number };
type AssessmentSlotUpdate = AssessmentSlotInput & { concurrencyStamp: string };

const slotsUrl = `${ASSESSMENTS_URL}/slots`;

export const admissionAssessmentSlotsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAssessmentSlots: builder.query<AssessmentSlotList, AssessmentSlotListQuery>({
      query: (params) => ({ url: slotsUrl, params }),
      transformResponse: unwrapAssessment<AssessmentSlotList>,
      providesTags: [tags.assessmentSlot],
    }),
    createAssessmentSlot: builder.mutation<AssessmentSlot, AssessmentSlotInput>({
      query: (body) => ({ url: slotsUrl, method: 'POST', body }),
      transformResponse: unwrapAssessment<AssessmentSlot>,
      invalidatesTags: (_, error) => (error ? [] : [tags.assessmentSlot]),
    }),
    updateAssessmentSlot: builder.mutation<
      AssessmentSlot,
      { id: string; input: AssessmentSlotUpdate }
    >({
      query: ({ id, input }) => ({ url: `${slotsUrl}/${id}`, method: 'PUT', body: input }),
      transformResponse: unwrapAssessment<AssessmentSlot>,
      invalidatesTags: (_, error) => (error ? [] : [tags.assessmentSlot]),
    }),
    deleteAssessmentSlot: builder.mutation<void, { id: string; concurrencyStamp: string }>({
      query: ({ id, concurrencyStamp }) => ({
        url: `${slotsUrl}/${id}`,
        method: 'DELETE',
        params: { concurrencyStamp },
      }),
      invalidatesTags: (_, error) => (error ? [] : [tags.assessmentSlot]),
    }),
  }),
});

export const {
  useGetAssessmentSlotsQuery,
  useLazyGetAssessmentSlotsQuery,
  useCreateAssessmentSlotMutation,
  useUpdateAssessmentSlotMutation,
  useDeleteAssessmentSlotMutation,
} = admissionAssessmentSlotsApi;
