import type { ScheduleInput } from 'src/redux/communication/schoolScheduleApi';

import { sanitizeHtml } from 'src/utils/sanitize-html';

function plainTextHtml(value: string) {
  const text = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<p>${  text.replace(/\r\n?|\n/g, '<br>')  }</p>`;
}

export function scheduleMessageHtml({
  kind,
  description,
  agenda,
  programme,
}: Pick<ScheduleInput, 'kind' | 'description' | 'agenda' | 'programme'>) {
  const message = description
    ? /^\s*<(p|ul|ol|h[1-6])\b/i.test(description)
      ? sanitizeHtml(description)
      : plainTextHtml(description)
    : '';
  const additional = kind === 'Meeting' ? agenda : programme;
  if (!additional) return message;
  const heading = kind === 'Meeting' ? 'Agenda' : 'Programme and arrival information';
  return `${message  }<p><strong>${  heading  }</strong></p>${  plainTextHtml(additional)}`;
}
