import type { PagedResultDto } from 'src/redux/communication/communicationTypes';
import type { AcademicNotificationRule, AcademicNotificationScope, AcademicNotificationCatalogue,
  AcademicNotificationRuleListItem, AcademicNotificationCacheIdentity,
  PublishedNotificationTemplateOption } from 'src/redux/academic-notifications/types';
import type { AcademicNotificationTemplate, PreviewAcademicNotificationDraft,
  CreateAcademicNotificationTemplate, AcademicNotificationTemplatePreview,
  AcademicNotificationTemplateRevisionCommand } from 'src/redux/academic-notifications/template-types';

import { api } from 'src/redux/service';
import { academicNotificationCacheOwner } from 'src/redux/academic-notifications/request-context';

const root = '/transport/notifications';
const rulesTag = 'TransportNotificationRules';
const templatesTag = 'TransportNotificationTemplates';
export type TransportNotificationIdentity = AcademicNotificationCacheIdentity;
type Owner = TransportNotificationIdentity;
type Event = Owner & { eventKey: string; academicMediumId?: string };
type Template = Owner & { id: string };
type Revision = Template & AcademicNotificationTemplateRevisionCommand;
type Rule = { scope: AcademicNotificationScope; enabled: boolean; templateId: string | null; concurrencyStamp: string | null };
export type TransportNotificationHistoryItem = {
  operationId: string;
  eventKey: string;
  occurredAt: string;
  intentStatus: number;
  deliveryStatus: number | null;
  attempt: number | null;
  reason: string | null;
};

const owner = (identity: Owner) => ({ expectedSessionOwner: academicNotificationCacheOwner(identity), cache: 'no-store' as const });
const tag = <Tag extends string>(type: Tag, identity: Owner) => ({ type, id: academicNotificationCacheOwner(identity) });

const notificationApi = api.enhanceEndpoints({ addTagTypes: [rulesTag, templatesTag] }).injectEndpoints({
  endpoints: (build) => ({
    transportNotificationCatalogue: build.query<AcademicNotificationCatalogue & { canAccessWholeSchoolScope: boolean }, Owner>({
      query: (identity) => ({ url: `${root}/catalogue`, ...owner(identity) }),
    }),
    transportNotificationRules: build.query<PagedResultDto<AcademicNotificationRuleListItem>, Owner & { scope: AcademicNotificationScope }>({
      query: ({ scope, ...identity }) => ({ url: `${root}/rules`, params: { ...scope, maxResultCount: 100 }, ...owner(identity) }),
      providesTags: (_, __, identity) => [tag(rulesTag, identity)],
    }),
    saveTransportNotificationRule: build.mutation<AcademicNotificationRule, Owner & { eventKey: string; command: Rule }>({
      query: ({ eventKey, command, ...identity }) => ({ url: `${root}/rules/${eventKey}`, method: 'PUT', body: command, ...owner(identity) }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(rulesTag, identity)],
    }),
    transportNotificationOptions: build.query<PagedResultDto<PublishedNotificationTemplateOption>, Event>({
      query: ({ eventKey, academicMediumId, ...identity }) => ({
        url: `${root}/templates/options`, params: { eventKey, academicMediumId, maxResultCount: 100 }, ...owner(identity),
      }),
      providesTags: (_, __, identity) => [tag(templatesTag, identity)],
    }),
    transportNotificationTemplates: build.query<PagedResultDto<AcademicNotificationTemplate>, Event & { skipCount: number }>({
      query: ({ eventKey, academicMediumId, skipCount, ...identity }) => ({
        url: `${root}/templates`, params: { eventKey, academicMediumId, skipCount, maxResultCount: 20 }, ...owner(identity),
      }),
      providesTags: (_, __, identity) => [tag(templatesTag, identity)],
    }),
    transportNotificationTemplateHistory: build.query<AcademicNotificationTemplate[], Template>({
      query: ({ id, ...identity }) => ({ url: `${root}/templates/${id}/history`, ...owner(identity) }),
      providesTags: (_, __, identity) => [tag(templatesTag, identity)],
    }),
    addTransportNotificationStarter: build.mutation<number, Event>({
      query: ({ eventKey, ...identity }) => ({
        url: `${root}/templates/initialize-defaults`, method: 'POST', body: { eventKey }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    previewTransportNotificationTemplate: build.mutation<AcademicNotificationTemplatePreview, Owner & { draft: PreviewAcademicNotificationDraft }>({
      query: ({ draft, ...identity }) => ({ url: `${root}/templates/preview`, method: 'POST', body: draft, ...owner(identity) }),
    }),
    createTransportNotificationTemplate: build.mutation<AcademicNotificationTemplate, Owner & { draft: CreateAcademicNotificationTemplate }>({
      query: ({ draft, ...identity }) => ({ url: `${root}/templates`, method: 'POST', body: draft, ...owner(identity) }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    saveTransportNotificationTemplate: build.mutation<AcademicNotificationTemplate, Revision & { subject: string; body: string }>({
      query: ({ id, revisionId, concurrencyStamp, subject, body, ...identity }) => ({
        url: `${root}/templates/${id}/draft`, method: 'PUT', body: { revisionId, concurrencyStamp, subject, body }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    publishTransportNotificationTemplate: build.mutation<AcademicNotificationTemplate, Revision>({
      query: ({ id, revisionId, concurrencyStamp, ...identity }) => ({
        url: `${root}/templates/${id}/publish`, method: 'POST', body: { revisionId, concurrencyStamp }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    deleteTransportNotificationDraft: build.mutation<void, Revision>({
      query: ({ id, revisionId, concurrencyStamp, ...identity }) => ({
        url: `${root}/templates/${id}/draft`, method: 'DELETE', body: { revisionId, concurrencyStamp }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    transportNotificationHistory: build.query<PagedResultDto<TransportNotificationHistoryItem>,
      Owner & { academicYearId: string; eventKey?: string; status?: number; from?: string; to?: string; skipCount: number }>({
      query: ({ userCacheKey, tenantCacheKey, ...params }) => ({
        url: `${root}/history`, params: { ...params, maxResultCount: 20 }, ...owner({ userCacheKey, tenantCacheKey }),
      }),
    }),
  }),
});

export const {
  useTransportNotificationCatalogueQuery, useTransportNotificationRulesQuery, useSaveTransportNotificationRuleMutation,
  useTransportNotificationOptionsQuery, useTransportNotificationTemplatesQuery, useTransportNotificationTemplateHistoryQuery,
  useAddTransportNotificationStarterMutation, usePreviewTransportNotificationTemplateMutation, useCreateTransportNotificationTemplateMutation,
  useSaveTransportNotificationTemplateMutation, usePublishTransportNotificationTemplateMutation, useDeleteTransportNotificationDraftMutation,
  useTransportNotificationHistoryQuery,
} = notificationApi;
