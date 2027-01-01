import { api } from 'src/redux/service';
import { studentAdmissionsCrmType as tags } from 'src/redux/tagTypes';
import { studentAcademicFilterParams } from 'src/utils/student-academic-filter-query';

import { REVIEW_URL, unwrapReview } from './admission-review-types';

import type { ReviewQueueItem, ReviewQueueInput } from './admission-review-types';

const reviewTags = [tags.admissionApplication];
export const admissionReviewApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionReviewQueue: builder.query<
      { items: ReviewQueueItem[]; totalCount: number },
      ReviewQueueInput
    >({
      query: (params) => ({
        url: `${REVIEW_URL}/queue`,
        params: studentAcademicFilterParams(params),
      }),
      transformResponse: unwrapReview<{ items: ReviewQueueItem[]; totalCount: number }>,
      providesTags: reviewTags,
    }),
  }),
});
export const { useGetAdmissionReviewQueueQuery } = admissionReviewApi;
