import type { PagedResultDto } from 'src/redux/communication/communicationTypes';
import type {
  AcademicNotificationTemplate,
  PreviewAcademicNotificationDraft,
  CreateAcademicNotificationTemplate,
  AcademicNotificationTemplatePreview,
  AcademicNotificationTemplateRevisionCommand,
} from 'src/redux/academic-notifications/template-types';

import { api } from 'src/redux/service';

import {
  studentOwnerTag,
  studentNotificationsRoot,
  studentNotificationRequest,
  studentNotificationTemplateTag,
} from './request-context';

import type { StudentNotificationOwner } from './request-context';

type TemplateRequest = StudentNotificationOwner & { templateId: string };
type RevisionCommand = TemplateRequest & { command: AcademicNotificationTemplateRevisionCommand };
type ListRequest = StudentNotificationOwner & {
  eventKey: string;
  academicMediumId?: string;
  search?: string;
  skipCount: number;
  maxResultCount: number;
};

const root = `${studentNotificationsRoot}/templates`;

function templateUrl(templateId: string) {
  return `${root}/${encodeURIComponent(templateId)}`;
}

function templateTag(identity: StudentNotificationOwner) {
  return studentOwnerTag(studentNotificationTemplateTag, identity);
}

function invalidateOnSuccess(_: unknown, error: unknown, identity: StudentNotificationOwner) {
  return error ? [] : [templateTag(identity)];
}

const studentNotificationTemplateApi = api
  .enhanceEndpoints({ addTagTypes: [studentNotificationTemplateTag] })
  .injectEndpoints({
    endpoints: (builder) => ({
      studentNotificationTemplates: builder.query<PagedResultDto<AcademicNotificationTemplate>, ListRequest>({
        query: ({ tenantCacheKey, userCacheKey, ...params }) => ({
          url: root, params, ...studentNotificationRequest({ tenantCacheKey, userCacheKey }),
        }),
        providesTags: (_, __, identity) => [templateTag(identity)],
      }),
      studentNotificationTemplateHistory: builder.query<AcademicNotificationTemplate[], TemplateRequest>({
        query: ({ templateId, ...identity }) => ({
          url: `${templateUrl(templateId)}/history`, ...studentNotificationRequest(identity),
        }),
        providesTags: (_, __, identity) => [templateTag(identity)],
      }),
      studentNotificationTemplatePreview: builder.query<AcademicNotificationTemplatePreview, TemplateRequest & { revisionId: string }>({
        query: ({ templateId, revisionId, ...identity }) => ({
          url: `${templateUrl(templateId)}/preview/${encodeURIComponent(revisionId)}`, ...studentNotificationRequest(identity),
        }),
      }),
      previewStudentNotificationDraft: builder.mutation<
        AcademicNotificationTemplatePreview,
        StudentNotificationOwner & { command: PreviewAcademicNotificationDraft }
      >({
        query: ({ command, ...identity }) => ({
          url: `${root}/preview`, method: 'POST', body: command, ...studentNotificationRequest(identity),
        }),
      }),
      createStudentNotificationTemplate: builder.mutation<
        AcademicNotificationTemplate, StudentNotificationOwner & { command: CreateAcademicNotificationTemplate }
      >({
        query: ({ command, ...identity }) => ({
          url: root, method: 'POST', body: command, ...studentNotificationRequest(identity),
        }),
        invalidatesTags: invalidateOnSuccess,
      }),
      initializeStudentNotificationDefaults: builder.mutation<number, StudentNotificationOwner & { eventKey: string }>({
        query: ({ eventKey, ...identity }) => ({
          url: `${root}/initialize-defaults`, method: 'POST', body: { eventKey }, ...studentNotificationRequest(identity),
        }),
        invalidatesTags: invalidateOnSuccess,
      }),
      updateStudentNotificationTemplateDraft: builder.mutation<
        AcademicNotificationTemplate, RevisionCommand & { command: { subject: string; body: string } }
      >({
        query: ({ templateId, command, ...identity }) => ({
          url: `${templateUrl(templateId)}/draft`, method: 'PUT', body: command, ...studentNotificationRequest(identity),
        }),
        invalidatesTags: invalidateOnSuccess,
      }),
      publishStudentNotificationTemplate: builder.mutation<AcademicNotificationTemplate, RevisionCommand>({
        query: ({ templateId, command, ...identity }) => ({
          url: `${templateUrl(templateId)}/publish`, method: 'POST', body: command, ...studentNotificationRequest(identity),
        }),
        invalidatesTags: invalidateOnSuccess,
      }),
      restoreStudentNotificationTemplateDefault: builder.mutation<
        AcademicNotificationTemplate, TemplateRequest & { command: { headerConcurrencyStamp: string } }
      >({
        query: ({ templateId, command, ...identity }) => ({
          url: `${templateUrl(templateId)}/restore-default`, method: 'POST', body: command, ...studentNotificationRequest(identity),
        }),
        invalidatesTags: invalidateOnSuccess,
      }),
      deleteStudentNotificationTemplateDraft: builder.mutation<void, RevisionCommand>({
        query: ({ templateId, command, ...identity }) => ({
          url: `${templateUrl(templateId)}/draft`, method: 'DELETE', body: command, ...studentNotificationRequest(identity),
        }),
        invalidatesTags: invalidateOnSuccess,
      }),
    }),
  });

export const {
  useStudentNotificationTemplatesQuery,
  useStudentNotificationTemplateHistoryQuery,
  useLazyStudentNotificationTemplatePreviewQuery,
  usePreviewStudentNotificationDraftMutation,
  useCreateStudentNotificationTemplateMutation,
  useInitializeStudentNotificationDefaultsMutation,
  useUpdateStudentNotificationTemplateDraftMutation,
  usePublishStudentNotificationTemplateMutation,
  useRestoreStudentNotificationTemplateDefaultMutation,
  useDeleteStudentNotificationTemplateDraftMutation,
} = studentNotificationTemplateApi;
