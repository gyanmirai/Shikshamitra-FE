import type { NotificationTemplateTextField } from 'src/utils/notification-template-validation';
import type { AcademicNotificationEvent, AcademicNotificationChannel } from 'src/redux/academic-notifications/types';

import { notificationTemplateContentError } from 'src/utils/notification-template-validation';

export type TemplateVariable = AcademicNotificationEvent['definition']['variables'][number];
export type TemplateTextField = NotificationTemplateTextField;

export function templateRecipientKinds(selectors: readonly string[]) {
  return Array.from(new Set(selectors.map((kind) =>
    kind === 'PrimaryGuardian' || kind === 'AdditionalGuardians' ? 'Guardian' : kind
  )));
}

export function templateVariableToken(key: string) {
  return `{{${key}}}`;
}

export function insertTemplateVariable(value: string, start: number, end: number, key: string) {
  const token = templateVariableToken(key);
  return { value: value.slice(0, start) + token + value.slice(end), caret: start + token.length };
}

export function templateMessageError(
  value: string,
  field: TemplateTextField,
  channel: AcademicNotificationChannel,
  variables: readonly TemplateVariable[]
) {
  const contentError = notificationTemplateContentError(value, field, channel);
  if (contentError) return contentError;
  const tokens = /\{\{([a-z][a-z0-9_]*)\}\}/g;
  const unknown = Array.from(value.matchAll(tokens)).find((match) =>
    !variables.some((variable) => variable.key === match[1])
  );
  if (unknown) return `Variable ${unknown[0]} is unavailable for this event.`;
  const literal = value.replace(tokens, '');
  if (literal.includes('{{') || literal.includes('}}')) return 'Choose a variable from the list to insert its token.';
  return undefined;
}
