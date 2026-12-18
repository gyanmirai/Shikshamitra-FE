import dayjs from 'dayjs';

import { ANNOUNCEMENT_TIME_ZONE } from '../../announcementDateTime';

export const fields = {
  title: 'Announcement title',
  message: 'Announcement message',
  recipient_name: 'Recipient name',
  publish_at: 'Publish time',
  due_at: 'Due time',
  action_link: 'Action link',
  document_link: 'Document',
};

export type FormatField = keyof typeof fields;

export const fieldNames = Object.keys(fields) as FormatField[];
export const fieldPattern = /\{\{\s*([a-z_][a-z0-9_]*)\s*\}\}/g;
export const isFormatField = (key: string): key is FormatField => Object.hasOwn(fields, key);
export const formatToken = (field: FormatField) => `{{${field}}}`;
export const defaultSubject = '{{title}}';
export const defaultPreviewRecipient = 'Aarav Shah';

export function defaultFormatBody(channel: string) {
  if (channel === 'Email') return 'Hello {{recipient_name}},\n\n{{message}}\n\n{{action_link}}';
  if (channel === 'SMS') return '{{title}}\n{{message}}\n{{action_link}}';
  return '{{message}}\n{{action_link}}';
}

export function plainAnnouncementMessage(html: string) {
  if (!html || typeof document === 'undefined') return '';
  const template = document.createElement('template');
  template.innerHTML = html;
  const { content } = template;
  content.querySelectorAll('script,style,iframe,object,embed,template,svg,math').forEach((node) => {
    node.remove();
  });
  content.querySelectorAll('p,li,div,h1,h2,h3,h4,h5,h6').forEach((node) => node.append('\n'));
  content.querySelectorAll('br').forEach((node) => node.replaceWith('\n'));
  return (content.textContent ?? '').replace(/\u00a0/g, ' ').trim();
}

export function previewActionLink(link: string) {
  try {
    const url = new URL(link);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

export function previewFormatTime(instant: string | null) {
  return instant
    ? dayjs(instant).tz(ANNOUNCEMENT_TIME_ZONE).format('DD/MM/YYYY HH:mm')
    : '[Time pending]';
}

export function renderSampleFormat(
  subject: string | undefined,
  body: string,
  values: Partial<Record<FormatField, string>>
) {
  const errors = new Set<string>();
  const substitute = (template: string) => {
    if (/\{\{|\}\}/.test(template.replace(fieldPattern, ''))) {
      errors.add('A field is incomplete. Use Insert field to add it again.');
    }
    return template.replace(fieldPattern, (token, key: string) => {
      if (isFormatField(key) && values[key] !== undefined) return values[key];
      errors.add(`Unknown field: ${key}.`);
      return token;
    });
  };

  const renderedSubject = subject === undefined ? undefined : substitute(subject).trim();
  const renderedBody = substitute(body)
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n')
    .trim();
  return { subject: renderedSubject, body: renderedBody, errors: [...errors] };
}
