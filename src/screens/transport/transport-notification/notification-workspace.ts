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

const eventDefinitions = [
  { value: 'Transport.Request.Submitted', label: 'Transport request submitted', recipient: 'Guardian' },
  { value: 'Transport.Request.ReviewRequested', label: 'Transport request awaiting review', recipient: 'TransportOffice' },
  { value: 'Transport.Request.Approved', label: 'Transport request approved', recipient: 'Guardian' },
  { value: 'Transport.Request.Rejected', label: 'Transport request rejected', recipient: 'Guardian' },
  { value: 'Transport.Request.OnHold', label: 'Transport request on hold', recipient: 'Guardian' },
  { value: 'Transport.Request.Cancelled', label: 'Transport request cancelled', recipient: 'Guardian' },
  { value: 'Transport.Member.RouteAssigned', label: 'Student assigned to route', recipient: 'Guardian' },
  { value: 'Transport.Member.StopChanged', label: 'Transport stop changed', recipient: 'Guardian' },
  { value: 'Transport.Member.Activated', label: 'Transport membership activated', recipient: 'Guardian' },
  { value: 'Transport.Member.Deactivated', label: 'Transport membership ended', recipient: 'Guardian' },
  { value: 'Transport.Route.Created', label: 'Route created', recipient: 'TransportOffice' },
  { value: 'Transport.Route.Published', label: 'Route published', recipient: 'TransportOffice' },
  { value: 'Transport.Stop.Created', label: 'Stop created', recipient: 'TransportOffice' },
  { value: 'Transport.Route.StopAdded', label: 'Stop added to route', recipient: 'AssignedDriver' },
  { value: 'Transport.Route.DriverAssigned', label: 'Driver assigned to route', recipient: 'AssignedDriver' },
  { value: 'Transport.Route.ConductorAssigned', label: 'Conductor assigned to route', recipient: 'AssignedConductor' },
  { value: 'Transport.Staff.Added', label: 'Transport staff added', recipient: 'TransportStaff' },
  { value: 'Transport.Vehicle.Registered', label: 'Vehicle registered', recipient: 'TransportOffice' },
  { value: 'Transport.Vehicle.MaintenanceRecorded', label: 'Vehicle maintenance recorded', recipient: 'AssignedDriver' },
  { value: 'Transport.Vehicle.ComplianceExpiring', label: 'Vehicle compliance expiring', recipient: 'TransportOffice' },
  { value: 'Transport.Vehicle.ComplianceExpired', label: 'Vehicle compliance expired', recipient: 'TransportOffice' },
  { value: 'Transport.Attendance.Boarded', label: 'Student boarded transport', recipient: 'Guardian' },
  { value: 'Transport.Attendance.DroppedOff', label: 'Student dropped off', recipient: 'Guardian' },
  { value: 'Transport.Attendance.DidNotRide', label: 'Student did not ride', recipient: 'Guardian' },
  { value: 'Transport.Attendance.Corrected', label: 'Transport attendance corrected', recipient: 'Guardian' },
  { value: 'Transport.Fee.Applied', label: 'Transport fee applied', recipient: 'Guardian' },
  { value: 'Transport.Fee.ActionRequired', label: 'Transport fee needs review', recipient: 'TransportOffice' },
] as const;

export const transportNotificationEvents: { value: string; label: string }[] = eventDefinitions.map(({ value, label }) => ({ value, label }));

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
  eventDefinitions.find(({ value }) => value === eventKey)?.recipient ?? 'Guardian';

const recipientLabels = {
  Guardian: 'Primary guardian',
  AssignedDriver: 'Assigned driver',
  AssignedConductor: 'Assigned conductor',
  TransportStaff: 'Transport staff member',
  TransportOffice: 'School administrators',
} as const;

export const transportNotificationRecipientLabel = (eventKey: string) =>
  recipientLabels[transportNotificationRecipient(eventKey)];

const recipientDescriptions = {
  Guardian: 'Notices appear in the verified primary guardian’s notification inbox.',
  AssignedDriver: 'Notices appear in the active assigned driver’s notification inbox.',
  AssignedConductor: 'Notices appear in the active assigned conductor’s notification inbox.',
  TransportStaff: 'Notices appear in the enrolled staff member’s notification inbox.',
  TransportOffice: 'Notices appear in the inboxes of school administrators with access to this scope.',
} as const;

export function transportNotificationRecipientDescription(eventKey: string) {
  const description = recipientDescriptions[transportNotificationRecipient(eventKey)];
  if (eventKey === 'Transport.Vehicle.ComplianceExpiring') return `${description} A reminder is sent in the 30 days before expiry.`;
  if (eventKey === 'Transport.Vehicle.ComplianceExpired') return `${description} An alert is sent within 30 days after expiry.`;
  return description;
}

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
