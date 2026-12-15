import type { DeletionReview } from 'src/types/deletion-review';

import { api } from 'src/redux/service';
import { financeModuleType, studentAdmissionsCrmType as tags } from 'src/redux/tagTypes';

const deletionTags = {
  cycle: [tags.admissionCycle],
  form: [tags.admissionForm, financeModuleType.studentFeeAssignment],
  workflow: [tags.admissionWorkflow, tags.admissionForm],
  offering: [tags.admissionOffering, tags.admissionCycle, tags.admissionWorkflow],
  'public-link': [tags.admissionOffering],
  'assessment-slot': [tags.assessmentSlot],
};

export type AdmissionSettingsDeleteTarget = { id: string; kind: keyof typeof deletionTags };

export const invalidateAdmissionSettingLists = (kind: AdmissionSettingsDeleteTarget['kind']) =>
  api.util.invalidateTags(deletionTags[kind]);

const deletionPath = ({ id, kind }: AdmissionSettingsDeleteTarget) =>
  `/student/enrollment/admissions/settings-deletion/${kind}/${encodeURIComponent(id)}`;

export const admissionSettingsDeletionApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionSettingsDeletionReview: builder.query<
      DeletionReview,
      AdmissionSettingsDeleteTarget
    >({
      query: (target) => deletionPath(target),
      transformResponse: (result: DeletionReview | { data: DeletionReview }) =>
        'data' in result ? result.data : result,
      keepUnusedDataFor: 0,
    }),
    deleteAdmissionSetting: builder.mutation<
      void,
      AdmissionSettingsDeleteTarget & { concurrencyStamp: string }
    >({
      query: ({ concurrencyStamp, ...target }) => ({
        url: deletionPath(target),
        method: 'DELETE',
        params: { concurrencyStamp },
      }),
      invalidatesTags: (_result, error, { kind }) => (error ? [] : deletionTags[kind]),
    }),
  }),
});

export const { useGetAdmissionSettingsDeletionReviewQuery, useDeleteAdmissionSettingMutation } =
  admissionSettingsDeletionApi;
