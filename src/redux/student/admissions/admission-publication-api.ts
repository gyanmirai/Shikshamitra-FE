import { api } from 'src/redux/service';
import { studentType, studentAdmissionsCrmType } from 'src/redux/tagTypes';

export type AdmissionPublicationTarget = { kind: 'forms' | 'workflows'; draftId: string };
export type AdmissionVersionPopulation = {
  version: number | null;
  inquiryCount: number;
  inProgressCount: number;
  finalizedCount: number;
};
export type ImpactOffering = {
  id: string;
  name: string;
  code: string;
  previousVersion: number;
  isActive: boolean;
  isClosed: boolean;
  inquiryCount: number;
  inProgressCount: number;
  finalizedCount: number;
  versionCounts: AdmissionVersionPopulation[];
  blockingReasons: string[];
};
export type AdmissionPublicationImpact = {
  draftId: string;
  previousVersionId?: string | null;
  version: number;
  reviewToken: string;
  concurrencyStamp: string;
  changes: {
    label: string;
    kind: 'added' | 'removed' | 'changed';
    before?: string | null;
    after?: string | null;
  }[];
  offerings: ImpactOffering[];
  blockingReasons: string[];
};
const draftPath = ({ kind, draftId }: AdmissionPublicationTarget) =>
  `/student/enrollment/admissions/${kind}/${encodeURIComponent(draftId)}`;

export const admissionPublicationApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionPublicationImpact: builder.query<
      AdmissionPublicationImpact,
      AdmissionPublicationTarget
    >({
      query: (target) => `${draftPath(target)}/publication-impact`,
      transformResponse: (
        result: AdmissionPublicationImpact | { data: AdmissionPublicationImpact }
      ) => ('data' in result ? result.data : result),
      keepUnusedDataFor: 0,
    }),
    applyAdmissionVersion: builder.mutation<
      void,
      AdmissionPublicationTarget & {
        reviewToken: string;
        concurrencyStamp: string;
        updateAdmittedStudentDetails?: boolean;
      }
    >({
      query: ({ kind, draftId, ...body }) => ({
        url: `${draftPath({ kind, draftId })}/apply-version`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error, { kind }) =>
        error
          ? []
          : [
              kind === 'forms'
                ? studentAdmissionsCrmType.admissionForm
                : studentAdmissionsCrmType.admissionWorkflow,
              studentAdmissionsCrmType.admissionOffering,
              ...(kind === 'forms'
                ? [
                    { type: studentType.student, id: 'RECORDS-FORM-SNAPSHOTS' },
                    { type: studentType.student, id: 'RECORDS-DIRECTORY' },
                  ]
                : []),
            ],
    }),
  }),
});
export const { useGetAdmissionPublicationImpactQuery, useApplyAdmissionVersionMutation } =
  admissionPublicationApi;
