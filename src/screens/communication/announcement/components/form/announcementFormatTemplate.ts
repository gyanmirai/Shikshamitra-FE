import dayjs from 'dayjs';

import { ANNOUNCEMENT_TIME_ZONE } from '../../announcementDateTime';

export const fields = {
  title: 'Announcement title',
  message: 'Announcement message',
  recipient_name: 'Recipient name',
  student_name: 'Student name',
  student_id: 'Student record ID',
  student_first_name: 'Student first name',
  student_middle_name: 'Student middle name',
  student_last_name: 'Student last name',
  student_class: 'Student class',
  student_division: 'Student division',
  student_roll_number: 'Student roll number',
  student_gr_number: 'Student GR number',
  student_house: 'Student house',
  student_board: 'Student board',
  student_medium: 'Student medium',
  student_organization: 'Student organization',
  student_academic_year: 'Student academic year',
  student_admission_date: 'Student admission date',
  guardian_name: 'Parent/guardian name',
  guardian_relationship: 'Parent/guardian relationship',
  employee_name: 'Employee name',
  employee_id: 'Employee record ID',
  employee_code: 'Employee code',
  employee_first_name: 'Employee first name',
  employee_middle_name: 'Employee middle name',
  employee_last_name: 'Employee last name',
  employee_short_name: 'Employee short name',
  employee_department: 'Employee department',
  employee_designation: 'Employee designation',
  employee_group: 'Employee staff type',
  employee_role: 'Employee role',
  employee_shift: 'Employee shift',
  employee_joining_date: 'Employee joining date',
  employee_qualification: 'Employee qualification',
  employee_status: 'Employee status',
  employee_organization: 'Employee organization',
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

const studentSample: Partial<Record<FormatField, string>> = {
  student_name: defaultPreviewRecipient,
  student_id: '11111111-1111-4111-8111-111111111111',
  student_first_name: 'Aarav',
  student_middle_name: 'Raj',
  student_last_name: 'Shah',
  student_class: 'Class 8',
  student_division: 'A',
  student_roll_number: '12',
  student_gr_number: 'GR-1042',
  student_house: 'Green',
  student_board: 'CBSE',
  student_medium: 'English',
  student_organization: 'Secondary',
  student_academic_year: '2026-2027',
  student_admission_date: '01/06/2026',
};

const employeeSample: Partial<Record<FormatField, string>> = {
  employee_name: 'Riya Mehta',
  employee_id: '22222222-2222-4222-8222-222222222222',
  employee_code: 'EMP-208',
  employee_first_name: 'Riya',
  employee_middle_name: 'Amit',
  employee_last_name: 'Mehta',
  employee_short_name: 'Riya',
  employee_department: 'Academics',
  employee_designation: 'Teacher',
  employee_group: 'Teaching',
  employee_role: 'Teacher',
  employee_shift: 'Full day',
  employee_joining_date: '01/06/2022',
  employee_qualification: 'B.Ed.',
  employee_status: 'Active',
  employee_organization: 'Secondary',
};

export const personalizationFields = fieldNames.filter((field) =>
  /^(student|employee|guardian)_/.test(field)
);

export function samplePersonalization(recipient: string): Partial<Record<FormatField, string>> {
  const empty = Object.fromEntries(personalizationFields.map((field) => [field, '']));
  if (recipient === 'Riya Mehta') return { ...empty, ...employeeSample };
  if (recipient === 'Raj Shah') {
    return {
      ...empty,
      ...studentSample,
      guardian_name: recipient,
      guardian_relationship: 'Father',
    };
  }
  if (recipient === 'Diya Patel') {
    return {
      ...empty,
      ...studentSample,
      student_name: recipient,
      student_id: '33333333-3333-4333-8333-333333333333',
      student_first_name: 'Diya',
      student_middle_name: '',
      student_last_name: 'Patel',
      student_class: 'Class 7',
      student_division: 'B',
      student_roll_number: '5',
      student_gr_number: 'GR-1085',
      student_house: 'Blue',
    };
  }
  return recipient === defaultPreviewRecipient ? { ...empty, ...studentSample } : empty;
}

export function defaultFormatBody(channel: string) {
  if (channel === 'Email') return 'Dear {{recipient_name}},\n\n{{message}}\n\n{{document_link}}';
  if (channel === 'SMS') return '{{title}}\n{{message}}\n{{action_link}}';
  return channel === 'In-App' ? '{{message}}\n{{document_link}}' : '{{message}}\n{{action_link}}';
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
  values: Partial<Record<FormatField, string>>,
  email = false
) {
  const errors = new Set<string>();
  const substitute = (template: string) => {
    if (/\{\{|\}\}/.test(template.replace(fieldPattern, ''))) {
      errors.add('A field is incomplete. Type @ to search and insert a field.');
    }
    return template.replace(fieldPattern, (token, key: string) => {
      if (isFormatField(key) && values[key] !== undefined) return values[key];
      errors.add(`Unknown field: ${key}.`);
      return token;
    });
  };

  const renderedSubject = subject === undefined ? undefined : substitute(subject).trim();
  const greeting = email ? `Dear ${values.recipient_name || 'Recipient'},\n\n` : '';
  const regarding = email && values.guardian_name && values.student_name
    ? `Regarding: ${values.student_name}${values.student_class ? `, ${values.student_class}${values.student_division ? `-${values.student_division}` : ''}` : ''}\n\n`
    : '';
  const messageBody = email
    ? body.trimStart().replace(/^(?:Hello|Dear)\s+\{\{\s*(?:recipient_name|guardian_name)\s*\}\}\s*[,!]?[ \t]*\n*/i, '')
    : body;
  const renderedBody = (greeting + regarding + substitute(messageBody))
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n')
    .trim();
  return { subject: renderedSubject, body: renderedBody, errors: [...errors] };
}
