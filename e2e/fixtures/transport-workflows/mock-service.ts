import { tagTypes } from 'src/redux/tagTypes';
import { createApi } from '@reduxjs/toolkit/query/react';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

const keys = ['Transport.Request.Approved', 'Transport.Request.Rejected', 'Transport.Route.DriverAssigned', 'Transport.Vehicle.MaintenanceRecorded'];
const recipient = (key: string) => key.includes('.Request.') ? 'Guardian' : 'AssignedDriver';
const events = keys.map((eventKey) => ({ definition: {
  eventKey, variables: [{ key: 'school_name', type: 0 }, { key: 'source_link', type: 4 }],
  recipientSelectors: [recipient(eventKey) === 'Guardian' ? 'PrimaryGuardian' : 'AssignedDriver'],
  supportedChannels: [CommunicationChannelType.InApp],
}, availability: { isAvailable: true } }));
type Data = Record<string, any>;
const templates: Data[] = [];
const rules = new Map<string, Data>();
const revisions = new Map<string, Data[]>();
const paged = (items: Data[]) => ({ items, totalCount: items.length });
const response = (data: unknown) => ({ data: structuredClone(data) });
const error = (status: number, detail: string) => ({ error: { status, data: { detail } } });
const root = '/transport/notifications';
const history = keys.map((eventKey, index) => ({
  operationId: `operation-${index}`, eventKey, occurredAt: '2026-12-18T10:00:00Z',
  intentStatus: 3, deliveryStatus: 3, attempt: 1, reason: null,
}));

export const api = createApi({
  reducerPath: 'api',
  tagTypes,
  baseQuery: async (args: string | { url: string; method?: string; params?: Data; body?: Data }) => {
    const { url, method = 'GET', params = {}, body = {} } = typeof args === 'string' ? { url: args } : args;
    const eventKey = params.eventKey ?? body.eventKey;
    if (url === '/app/user-scope/user-scope-hierarchy')
      return response({ userId: 'synthetic-user', isAdmin: true, accessibleHierarchy: [] });
    if (url === '/app/education-board/hierarchy') return response(paged([]));
    if (url === '/transport/settings/school-location') return response({data: { location: { placeId: 'test', latitude: 21, longitude: 72 }, address: {} }});
    if (url === '/transport/pricing-model') return response({data: { isLocked: true, current: { model: 'SchoolFixed' }, scheduled: [] }});
    if (['/transport/vehicle-types', '/transport/required-vehicle-documents', '/transport/servicing-types', '/transport/zones-areas'].includes(url))
      return response({data: [{ id: 'fixture-record', isActive: true }]});
    if (url === `${root}/catalogue`) return response({ events, channels: [{ channel: 3, isConfigured: true }], canAccessWholeSchoolScope: true });
    if (url === `${root}/rules`) return response(paged(keys.map((key) => ({
      eventKey: key, requestedScope: {}, effectiveRule: rules.get(key) ?? null, isInherited: false,
    }))));
    if (url.startsWith(`${root}/rules/`) && method === 'PUT') {
      const key = url.split('/').at(-1)!;
      const item = { id: `rule-${key}`, eventKey: key, scope: body.scope, enabled: body.enabled,
        revision: 1, concurrencyStamp: 'rule-1', configuration: { templateIds: body.templateId ? [body.templateId] : [] } };
      rules.set(key, item);
      return response(item);
    }
    if (url === `${root}/history`) return response(paged(history.filter((item) => (!params.eventKey || item.eventKey === params.eventKey) &&
      (params.status === undefined || Number(params.status) === item.deliveryStatus))));
    if (url === `${root}/templates/options`) return response(paged(templates.filter((item) => item.eventKey === eventKey && item.isPublished)));
    if (url === `${root}/templates` && method === 'GET') return response(paged(templates.filter((item) => item.eventKey === eventKey)));
    if (url === `${root}/templates/preview`) {
      const substitute = (value: string) => value.replaceAll('{{school_name}}', 'Example school').replaceAll('{{source_link}}', 'https://example.invalid/');
      return response({ isSynthetic: true, rendered: { isSuccess: true, subject: substitute(body.subject), body: substitute(body.body) } });
    }
    if (url === `${root}/templates/initialize-defaults` || (url === `${root}/templates` && method === 'POST')) {
      const starter = url.endsWith('initialize-defaults');
      const templateId = body.existingTemplateId ?? crypto.randomUUID();
      const previous = templates.findIndex((item) => item.templateId === templateId);
      const draft = { templateId, revisionId: crypto.randomUUID(), revision: previous < 0 ? 1 : templates[previous].revision + 1,
        eventKey, channel: 3, recipientKind: recipient(eventKey), languageCode: 'en', academicMediumId: null,
        templateName: starter ? 'Starter notice' : body.templateName, subject: starter ? 'Transport notice' : body.subject,
        body: starter ? 'Notice from {{school_name}}' : body.body, concurrencyStamp: 'draft', headerConcurrencyStamp: 'header', isPublished: false, isCurrent: true };
      if (previous < 0) templates.push(draft); else templates[previous] = draft;
      revisions.set(templateId, [...(revisions.get(templateId) ?? []), draft]);
      return response(starter ? 1 : draft);
    }
    const templateAction = new RegExp(`^${root}/templates/([^/]+)/(draft|publish|history)$`).exec(url);
    if (templateAction) {
      const [, id, action] = templateAction;
      const index = templates.findIndex((item) => item.templateId === id);
      if (index < 0) return error(404, 'Fixture template does not exist');
      if (action === 'history') return response(revisions.get(id));
      if (method === 'DELETE') { templates.splice(index, 1); return response(null); }
      Object.assign(templates[index], action === 'publish' ? { isPublished: true } : { subject: body.subject, body: body.body });
      return response(templates[index]);
    }
    return error(404, `Unexpected fixture request: ${method} ${url}`);
  },
  endpoints: () => ({}),
});
