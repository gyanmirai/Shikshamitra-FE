import type { PagedResultDto } from 'src/redux/communication/communicationTypes';
import type { AcademicNotificationRule, AcademicNotificationScope, AcademicNotificationCatalogue,
  AcademicNotificationRuleListItem, AcademicNotificationCacheIdentity,
  PublishedNotificationTemplateOption } from 'src/redux/academic-notifications/types';
import type { AcademicNotificationTemplate, PreviewAcademicNotificationDraft,
  CreateAcademicNotificationTemplate, AcademicNotificationTemplatePreview,
  AcademicNotificationTemplateRevisionCommand } from 'src/redux/academic-notifications/template-types';

import { api } from 'src/redux/service';
import { academicNotificationCacheOwner } from 'src/redux/academic-notifications/request-context';

const root = '/finance/notifications';
const rulesTag = 'FinanceNotificationRules';
const templatesTag = 'FinanceNotificationTemplates';
export type FinanceNotificationIdentity = AcademicNotificationCacheIdentity;
type Owner = FinanceNotificationIdentity;
type Event = Owner & { eventKey: string; academicMediumId?: string };
type Template = Owner & { id: string };
type Revision = Template & AcademicNotificationTemplateRevisionCommand;
type Rule = { scope: AcademicNotificationScope; enabled: boolean; templateId: string | null; concurrencyStamp: string | null; staffUserIds?: string[] };
export type FinanceNotificationStaff = { userId: string; name: string };
export type FinanceNotificationHistoryItem = {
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
    financeNotificationCatalogue: build.query<AcademicNotificationCatalogue & { canAccessWholeSchoolScope: boolean }, Owner>({
      query: (identity) => ({ url: `${root}/catalogue`, ...owner(identity) }),
    }),
    financeNotificationRules: build.query<PagedResultDto<AcademicNotificationRuleListItem>, Owner & { scope: AcademicNotificationScope }>({
      query: ({ scope, ...identity }) => ({ url: `${root}/rules`, params: { ...scope, maxResultCount: 100 }, ...owner(identity) }),
      providesTags: (_, __, identity) => [tag(rulesTag, identity)],
    }),
    saveFinanceNotificationRule: build.mutation<AcademicNotificationRule, Owner & { eventKey: string; command: Rule }>({
      query: ({ eventKey, command, ...identity }) => ({ url: `${root}/rules/${eventKey}`, method: 'PUT', body: command, ...owner(identity) }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(rulesTag, identity)],
    }),
    financeNotificationStaff: build.query<PagedResultDto<FinanceNotificationStaff>, Event & { search?: string; selected?: string[]; skipCount?: number }>({
      query: ({ eventKey, search, selected, skipCount, ...identity }) => {
        const params = new URLSearchParams({ skipCount: String(skipCount ?? 0) });
        if (search) params.set('search', search);
        selected?.forEach((id) => params.append('selected', id));
        return { url: `${root}/rules/${eventKey}/staff?${params}`, ...owner(identity) };
      },
    }),
    financeNotificationOptions: build.query<PagedResultDto<PublishedNotificationTemplateOption>, Event>({
      query: ({ eventKey, academicMediumId, ...identity }) => ({
        url: `${root}/templates/options`, params: { eventKey, academicMediumId, maxResultCount: 100 }, ...owner(identity),
      }),
      providesTags: (_, __, identity) => [tag(templatesTag, identity)],
    }),
    financeNotificationTemplates: build.query<PagedResultDto<AcademicNotificationTemplate>, Event & { skipCount: number }>({
      query: ({ eventKey, academicMediumId, skipCount, ...identity }) => ({
        url: `${root}/templates`, params: { eventKey, academicMediumId, skipCount, maxResultCount: 20 }, ...owner(identity),
      }),
      providesTags: (_, __, identity) => [tag(templatesTag, identity)],
    }),
    financeNotificationTemplateHistory: build.query<AcademicNotificationTemplate[], Template>({
      query: ({ id, ...identity }) => ({ url: `${root}/templates/${id}/history`, ...owner(identity) }),
      providesTags: (_, __, identity) => [tag(templatesTag, identity)],
    }),
    addFinanceNotificationStarter: build.mutation<number, Event>({
      query: ({ eventKey, ...identity }) => ({
        url: `${root}/templates/initialize-defaults`, method: 'POST', body: { eventKey }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    previewFinanceNotificationTemplate: build.mutation<AcademicNotificationTemplatePreview, Owner & { draft: PreviewAcademicNotificationDraft }>({
      query: ({ draft, ...identity }) => ({ url: `${root}/templates/preview`, method: 'POST', body: draft, ...owner(identity) }),
    }),
    createFinanceNotificationTemplate: build.mutation<AcademicNotificationTemplate, Owner & { draft: CreateAcademicNotificationTemplate }>({
      query: ({ draft, ...identity }) => ({ url: `${root}/templates`, method: 'POST', body: draft, ...owner(identity) }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    saveFinanceNotificationTemplate: build.mutation<AcademicNotificationTemplate, Revision & { subject: string; body: string }>({
      query: ({ id, revisionId, concurrencyStamp, subject, body, ...identity }) => ({
        url: `${root}/templates/${id}/draft`, method: 'PUT', body: { revisionId, concurrencyStamp, subject, body }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    publishFinanceNotificationTemplate: build.mutation<AcademicNotificationTemplate, Revision>({
      query: ({ id, revisionId, concurrencyStamp, ...identity }) => ({
        url: `${root}/templates/${id}/publish`, method: 'POST', body: { revisionId, concurrencyStamp }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    deleteFinanceNotificationDraft: build.mutation<void, Revision>({
      query: ({ id, revisionId, concurrencyStamp, ...identity }) => ({
        url: `${root}/templates/${id}/draft`, method: 'DELETE', body: { revisionId, concurrencyStamp }, ...owner(identity),
      }),
      invalidatesTags: (_, error, identity) => error ? [] : [tag(templatesTag, identity)],
    }),
    financeNotificationHistory: build.query<PagedResultDto<FinanceNotificationHistoryItem>,
      Owner & { academicYearId: string; eventKey?: string; status?: number; from?: string; to?: string; skipCount: number }>({
      query: ({ userCacheKey, tenantCacheKey, ...params }) => ({
        url: `${root}/history`, params: { ...params, maxResultCount: 20 }, ...owner({ userCacheKey, tenantCacheKey }),
      }),
    }),
  }),
});

export const {
  useFinanceNotificationCatalogueQuery, useFinanceNotificationRulesQuery, useSaveFinanceNotificationRuleMutation,
  useFinanceNotificationStaffQuery, useLazyFinanceNotificationStaffQuery,
  useFinanceNotificationOptionsQuery, useFinanceNotificationTemplatesQuery, useFinanceNotificationTemplateHistoryQuery,
  useAddFinanceNotificationStarterMutation, usePreviewFinanceNotificationTemplateMutation, useCreateFinanceNotificationTemplateMutation,
  useSaveFinanceNotificationTemplateMutation, usePublishFinanceNotificationTemplateMutation, useDeleteFinanceNotificationDraftMutation,
  useFinanceNotificationHistoryQuery,
} = notificationApi;
