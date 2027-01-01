import { tagTypes } from 'src/redux/tagTypes';
import { createApi } from '@reduxjs/toolkit/query/react';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { transportNotificationEvents, transportNotificationRecipient } from 'src/screens/transport/transport-notification/notification-workspace';
import { fixtureDiscontinue, fixtureProfile, fixtureRequest, fixtureRouteOptions, profileYearId, saveFixtureRequest } from './student-profile-data';

const keys = transportNotificationEvents.map(({ value }) => value);
const recipient = transportNotificationRecipient;
const events = keys.map((eventKey) => ({ definition: {
  eventKey, variables: [{ key: 'school_name', type: 0 }, { key: 'source_link', type: 4 },
    ...(eventKey.includes('.Compliance') ? [{ key: 'certificate_type', type: 0 }, { key: 'vehicle_number', type: 0 }, { key: 'expiry_date', type: 1 }] : [])],
  recipientSelectors: [recipient(eventKey) === 'Guardian' ? 'PrimaryGuardian' : recipient(eventKey)],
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
const delayReview = () => new Promise<void>((resolve) => setTimeout(resolve, 4000));
const fixtureChargeCategory = { id: 'fixture-charge-category', name: 'Fixture charge category', isActive: true, isAccountingReady: true, isApprovalRequired: false, incomeCategoryName: 'School income', versionNumber: 1, description: '' };
const fixtureAnnouncementType = { id: 'fixture-announcement-type', name: 'Fixture announcements', isActive: true, isDefault: true, canDelete: true };
let announcementTypeDeleted = false;
const history = ['Transport.Request.Approved', 'Transport.Request.Rejected', 'Transport.Route.DriverAssigned', 'Transport.Vehicle.MaintenanceRecorded'].map((eventKey, index) => ({
  operationId: `operation-${index}`, eventKey, occurredAt: '2026-12-18T10:00:00Z',
  intentStatus: 3, deliveryStatus: 3, attempt: 1, reason: null,
}));

export async function baseQueryWithAuth(args: string | { url: string; method?: string; params?: Data; body?: Data }) {
    const { url, method = 'GET', params = {}, body = {} } = typeof args === 'string' ? { url: args } : args;
    if (url === '/charge-categories' && method === 'GET') {
      return params.academicYearId === profileYearId ? response(paged([fixtureChargeCategory])) : error(400, 'Unexpected charge category scope');
    }
    if (url === '/charge-categories/fixture-charge-category/usage' && method === 'GET') {
      await delayReview();
      return response({ categoryId: fixtureChargeCategory.id, categoryName: fixtureChargeCategory.name,
        chargeCount: 0, studentAssignmentCount: 0, chargeNames: [], canDelete: true });
    }
    if (url === '/library/books/fixture-book' && method === 'GET') {
      await delayReview();
      return response({ id: 'fixture-book', title: 'Fixture book', numberOfCopies: 1, canDelete: true, copies: [] });
    }
    if (url === '/communication/settings/announcement-types' && method === 'GET') {
      if (params.status !== 'active') return error(400, 'Unexpected active replacement scope');
      await delayReview();
      return response(paged(announcementTypeDeleted ? [] : [fixtureAnnouncementType]));
    }
    if (url === '/communication/settings/announcement-types/fixture-announcement-type' && method === 'DELETE') {
      if (params.replacementId) return error(400, 'Unexpected replacement for the only active fixture setting');
      announcementTypeDeleted = true;
      return response(null);
    }
    if (url === '/transport/settings/deletion-review/vehicle-document/fixture-document' && method === 'GET') {
      if (params.academicYearId !== profileYearId) return error(400, 'Unexpected deletion scope');
      // Simulate a slow dependency review so the browser can assert both states.
      await delayReview();
      return response({ target: { kind: 'vehicle-document', id: 'fixture-document', label: 'Vehicle Document',
        name: 'Fixture insurance document', concurrencyStamp: 'fixture-document-stamp' },
        canDelete: true, dependencies: [], records: [] });
    }
    const discontinue = /^\/transport\/student-profile\/([^/]+)\/discontinue(\/preview)?$/.exec(url);
    if (discontinue && method === 'POST') {
      const result = fixtureDiscontinue(decodeURIComponent(discontinue[1]), {
        academicYearId: body.academicYearId,
        assignmentId: body.assignmentId,
        lastServiceDate: body.lastServiceDate,
        reason: body.reason,
        requestId: body.requestId,
        previewToken: body.previewToken,
      }, Boolean(discontinue[2]));
      return result ? response(result) : error(409, 'Unexpected discontinuation scope or preview in fixture');
    }
    if (url.startsWith('/transport/student-profile/')) {
      const studentId = decodeURIComponent(url.slice('/transport/student-profile/'.length));
      const profile = params.academicYearId === profileYearId && fixtureProfile(studentId);
      return profile ? response(profile) : error(404, 'Unexpected student or year in fixture profile');
    }
    if (url === '/transport/applications' && method === 'POST') {
      const request = params.academicYearId === profileYearId && saveFixtureRequest(body);
      return request ? response(request) : error(400, 'Unexpected student or year in fixture request');
    }
    if (/^\/transport\/applications\/request-(pending|created)$/.test(url) && method === 'GET') {
      const request = params.academicYearId === profileYearId && fixtureRequest(url.split('/').at(-1)!);
      return request ? response(request) : error(404, 'Unexpected request or year in fixture');
    }
    if (url === '/transport/applications/route-options' && method === 'GET') {
      return params.academicYearId === profileYearId
        ? response({ data: fixtureRouteOptions(params.pickupStopId, params.dropStopId) })
        : error(400, 'Unexpected year in fixture route options');
    }
    if (url === '/transport/applications/stop-options' && method === 'GET') {
      const stops = [
        { id: 'stop-city-light', stopName: 'City Light Stop', landmark: 'City Light' },
        { id: 'stop-vesu-circle', stopName: 'Vesu Circle Stop', landmark: 'Vesu Circle' },
      ].filter((stop) => `${stop.stopName} ${stop.landmark}`.toLowerCase().includes(String(params.search ?? '').toLowerCase()));
      return params.academicYearId === profileYearId
        ? response({ data: paged(stops) })
        : error(400, 'Unexpected year in fixture stop options');
    }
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
      const substitute = (value: string) => value.replaceAll('{{school_name}}', 'Example school').replaceAll('{{source_link}}', 'https://example.invalid/')
        .replaceAll('{{certificate_type}}', 'Insurance').replaceAll('{{vehicle_number}}', 'QA-123').replaceAll('{{expiry_date}}', '2000-01-15');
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
}

export const api = createApi({
  reducerPath: 'api',
  tagTypes,
  baseQuery: baseQueryWithAuth,
  endpoints: () => ({}),
});
