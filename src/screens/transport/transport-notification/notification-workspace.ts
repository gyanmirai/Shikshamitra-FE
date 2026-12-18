import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';

import { transportPaths } from 'src/constants/transport-menu';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { notificationTemplateContentError } from 'src/utils/notification-template-validation';
import { notificationEventKeyLabel } from 'src/redux/academic-notifications/response-adapters';

export const transportNotificationFilterFieldSx = {
  flex: { xs: '0 0 100%', sm: '1 1 45%', lg: '1 1 180px' },
  maxWidth: { xs: 1, lg: 248 },
  minWidth: 0,
} as const;

export const transportNotificationEvents = [
  { value: 'Transport.Request.Approved', label: 'Transport request approved' },
  { value: 'Transport.Request.Rejected', label: 'Transport request rejected' },
  { value: 'Transport.Route.DriverAssigned', label: 'Driver assigned to route' },
  { value: 'Transport.Vehicle.MaintenanceRecorded', label: 'Vehicle maintenance recorded' },
];

export type TransportNotificationView = 'rules' | 'templates' | 'history';

export function transportNotificationEventLabel(key: string) {
  return transportNotificationEvents.find(({ value }) => value === key)?.label ?? notificationEventKeyLabel(key);
}

export function transportNotificationEventOptions(events?: readonly AcademicNotificationEvent[]) {
  return events?.map(({ definition }) => ({
    value: definition.eventKey,
    label: transportNotificationEventLabel(definition.eventKey),
  })) ?? transportNotificationEvents;
}

export const transportNotificationRecipient = (eventKey: string) =>
  eventKey === 'Transport.Route.DriverAssigned' || eventKey === 'Transport.Vehicle.MaintenanceRecorded'
    ? 'AssignedDriver' : 'Guardian';

export function transportNotificationTemplateName(name: string, eventKey: string) {
  return name === `${eventKey} / ${transportNotificationRecipient(eventKey)} / InApp / en`
    ? `${transportNotificationEventLabel(eventKey)} starter`
    : name;
}

function transportNotificationPlaceholderError(text: string, allowed: readonly string[]) {
  const variable = /\{\{([a-z][a-z0-9_]*)\}\}/g;
  const unknown = [...text.matchAll(variable)].find(([, key]) => allowed.length && !allowed.includes(key));
  if (unknown) return `${unknown[0]} is unavailable for this event. Remove it or use ${allowed.map((key) => `{{${key}}}`).join(', ')}.`;
  const literal = text.replace(variable, '');
  return /\{\{|\}\}/.test(literal) ? 'Write variables with paired braces, for example {{school_name}}.' : undefined;
}

export function transportNotificationMessageErrors(subject: string, body: string, allowed: readonly string[]) {
  const errors: { subject?: string; body?: string } = {};
  const subjectIssue = notificationTemplateContentError(subject, 'subject', CommunicationChannelType.InApp)
    ?? transportNotificationPlaceholderError(subject, allowed);
  const bodyIssue = notificationTemplateContentError(body, 'body', CommunicationChannelType.InApp)
    ?? transportNotificationPlaceholderError(body, allowed);
  if (subjectIssue) errors.subject = subjectIssue;
  if (bodyIssue) errors.body = bodyIssue;
  return errors;
}

export function transportNotificationView(params: Pick<URLSearchParams, 'get'>, events = transportNotificationEvents) {
  const requested = params.get('view');
  const view = requested === 'templates' || requested === 'history' ? requested : 'rules';
  const eventKey = params.get('event') ?? '';
  return { view, eventKey: events.some(({ value }) => value === eventKey) ? eventKey : '' };
}

export function transportNotificationHref(view: TransportNotificationView, eventKey = '') {
  const query = new URLSearchParams({ view });
  if (eventKey) query.set('event', eventKey);
  return `${transportPaths.notification}?${query}`;
}
