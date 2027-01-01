import { api } from 'src/redux/service';
import { financeModuleType, studentAdmissionsCrmType as tags } from 'src/redux/tagTypes';

import { unwrapPayment, paymentStageUrl } from './admission-payment-types';

import type {
  AdmissionPaymentStage,
  AdmissionPaymentStageKey,
} from './admission-payment-types';

const paymentTags = [financeModuleType.studentFeeAssignment, tags.admissionApplication];
export const admissionPaymentApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionPaymentStage: builder.query<AdmissionPaymentStage, AdmissionPaymentStageKey>({
      query: paymentStageUrl,
      transformResponse: unwrapPayment<AdmissionPaymentStage>,
      providesTags: paymentTags,
    }),
  }),
});
export const { useGetAdmissionPaymentStageQuery } = admissionPaymentApi;
