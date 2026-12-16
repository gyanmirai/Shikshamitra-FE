import { academicType } from 'src/redux/tagTypes';

import { academicApi } from '../../academicApi';

export interface ReportCardTemplateGroup {
  label: string;
  subjectIds: string[];
}

export interface ReportCardTemplateSubject {
  id: string;
  name: string;
  color?: string | null;
}

export interface ReportCardTemplateRevision {
  id: string;
  number: number;
  activatedAt: string;
  activatedById: string;
  groups: ReportCardTemplateGroup[];
}

export interface ReportCardTemplate {
  standardId: string;
  concurrencyStamp: string | null;
  hasUnactivatedChanges: boolean;
  draftGroups: ReportCardTemplateGroup[];
  activeRevision: ReportCardTemplateRevision | null;
  availableSubjects: ReportCardTemplateSubject[];
  canManage: boolean;
}

type TemplateActivation = { standardId: string; concurrencyStamp: string };
type TemplateDraft = {
  standardId: string;
  concurrencyStamp: string | null;
  groups: ReportCardTemplateGroup[];
};

const templatePath = (standardId: string) => `/academics/report-card-templates/${standardId}`;
const templateTag = (id: string) => ({ type: academicType.reportCardTemplate, id });

export const reportCardTemplateApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getReportCardTemplate: builder.query<ReportCardTemplate, string>({
      query: (standardId) => ({ url: templatePath(standardId), method: 'GET' }),
      providesTags: (_result, _error, standardId) => [templateTag(standardId)],
    }),
    saveReportCardTemplate: builder.mutation<ReportCardTemplate, TemplateDraft>({
      query: ({ standardId, ...body }) => ({
        url: `${templatePath(standardId)}/draft`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (result, _error, { standardId }) =>
        result ? [templateTag(standardId)] : [],
    }),
    activateReportCardTemplate: builder.mutation<ReportCardTemplate, TemplateActivation>({
      query: ({ standardId, ...body }) => ({
        url: `${templatePath(standardId)}/activate`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, _error, { standardId }) =>
        result ? [templateTag(standardId)] : [],
    }),
  }),
});

export const {
  useLazyGetReportCardTemplateQuery,
  useSaveReportCardTemplateMutation,
  useActivateReportCardTemplateMutation,
} = reportCardTemplateApi;
