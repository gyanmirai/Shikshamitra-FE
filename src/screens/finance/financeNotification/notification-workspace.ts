import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';

import { financePaths } from 'src/constants/finance-menu';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { notificationTemplateContentError } from 'src/utils/notification-template-validation';
import { notificationEventKeyLabel } from 'src/redux/academic-notifications/response-adapters';

export const financeNotificationFilterFieldSx = {
  flex: { xs: '0 0 100%', sm: '1 1 45%', lg: '1 1 180px' },
  maxWidth: { xs: 1, lg: 248 },
  minWidth: 0,
} as const;

export const financeNotificationEvents = [
  { value: 'Finance.Receipt.Issued', label: 'Receipt issued' },
  { value: 'Finance.Payment.PendingVerification', label: 'Payment awaiting verification' },
  { value: 'Finance.Payment.VerificationRejected', label: 'Payment verification rejected' },
  { value: 'Finance.Fee.DueSoon', label: 'Upcoming fee reminder' },
  { value: 'Finance.Fee.Overdue', label: 'Overdue fee reminder' },
];

export type FinanceNotificationView = 'rules' | 'templates' | 'history';

export function financeNotificationEventLabel(key: string) {
  return financeNotificationEvents.find(({ value }) => value === key)?.label ?? notificationEventKeyLabel(key);
}

export function financeNotificationEventOptions(events?: readonly AcademicNotificationEvent[]) {
  return events?.map(({ definition }) => ({
    value: definition.eventKey,
    label: financeNotificationEventLabel(definition.eventKey),
  })) ?? financeNotificationEvents;
}

export function financeNotificationTemplateName(name: string, eventKey: string) {
  return ['Guardian', 'SelectedFinanceStaff'].some((kind) => name === `${eventKey} / ${kind} / InApp / en`)
    ? `${financeNotificationEventLabel(eventKey)} starter`
    : name;
}

export function financeNotificationUsesStaff(events: readonly AcademicNotificationEvent[] | undefined, eventKey: string) {
  return Boolean(events?.find(({ definition }) => definition.eventKey === eventKey)
    ?.definition.recipientSelectors?.includes('SelectedFinanceStaff'));
}

function financeNotificationPlaceholderError(text: string, allowed: readonly string[]) {
  const variable = /\{\{([a-z][a-z0-9_]*)\}\}/g;
  const unknown = [...text.matchAll(variable)].find(([, key]) => allowed.length && !allowed.includes(key));
  if (unknown) return `${unknown[0]} is unavailable for this event. Remove it or use ${allowed.map((key) => `{{${key}}}`).join(', ')}.`;
  const literal = text.replace(variable, '');
  return /\{\{|\}\}/.test(literal) ? 'Write variables with paired braces, for example {{school_name}}.' : undefined;
}

export function financeNotificationMessageErrors(subject: string, body: string, allowed: readonly string[]) {
  const errors: { subject?: string; body?: string } = {};
  const subjectIssue = notificationTemplateContentError(subject, 'subject', CommunicationChannelType.InApp)
    ?? financeNotificationPlaceholderError(subject, allowed);
  const bodyIssue = notificationTemplateContentError(body, 'body', CommunicationChannelType.InApp)
    ?? financeNotificationPlaceholderError(body, allowed);
  if (subjectIssue) errors.subject = subjectIssue;
  if (bodyIssue) errors.body = bodyIssue;
  return errors;
}

export function financeNotificationView(params: Pick<URLSearchParams, 'get'>, events = financeNotificationEvents) {
  const requested = params.get('view');
  const view = requested === 'templates' || requested === 'history' ? requested : 'rules';
  const legacyEvent = params.get('tab') === 'reconciliation' ? financeNotificationEvents[1].value : '';
  const eventKey = params.get('event') ?? legacyEvent;
  return { view, eventKey: events.some(({ value }) => value === eventKey) ? eventKey : '' };
}

export function financeNotificationHref(view: FinanceNotificationView, eventKey = '') {
  const query = new URLSearchParams({ view });
  if (eventKey) query.set('event', eventKey);
  return `${financePaths.notification}?${query}`;
}
