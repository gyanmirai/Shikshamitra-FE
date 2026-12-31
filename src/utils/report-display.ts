import { formatDateOnly } from 'src/utils/date-only';
import { fTime, formatStr } from 'src/utils/format-time';

export const reportDateTimeFormat = 'DD-MM-YYYY h:mm A';
const reportTimeFormat = 'h:mm A';

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const isoDateRange = /^(\d{4}-\d{2}-\d{2})( to | – )(\d{4}-\d{2}-\d{2})$/;
const slashDate = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const dateTime =
  /^(\d{4}-\d{2}-\d{2})[T ]((?:[01]\d|2[0-3]):[0-5]\d)(?::[0-5]\d(?:\.\d{1,7})?)?(Z|[+-]\d{2}:\d{2})?$/i;
const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

// Report readers return calendar dates, clock times and timestamps as strings.
// Limit formatting to temporal columns so names, codes, ratios and amounts remain literal.
const temporalColumn =
  /\b(?:date|time|timestamp|birthday|birth|expiry|expires|expiration|submitted|reviewed|approved|created|completed|started|issued|arrival|departure|as of|effective from|effective to|effective start|effective end|period from|period to|service start|service end|next service|last udise export|planned start|planned end|boarded at|dropped off at|next follow-up)\b/i;
const temporalColumnName = /^(?:start|end|requested|effective|week starting)$/i;

export function formatReportColumnLabel(label: string | null) {
  return label && isoDate.test(label) ? formatDateOnly(label) : label;
}

export function formatReportCellValue(
  label: string | null,
  value: string | null | undefined,
  row?: Record<string, string | null>
) {
  if (value == null) return '—';
  const field = label === 'Value' ? row?.Field : label;
  const column = field?.replace(/([a-z])([A-Z])/g, '$1 $2') ?? '';
  if (!temporalColumn.test(column) && !temporalColumnName.test(column)) return value;

  if (isoDate.test(value)) return formatDateOnly(value, formatStr.paramCase.date);
  const range = value.match(isoDateRange);
  if (range) return `${formatDateOnly(range[1])}${range[2]}${formatDateOnly(range[3])}`;
  const slashParts = value.match(slashDate);
  if (slashParts) {
    const [, day, month, year] = slashParts;
    return formatDateOnly(`${year}-${month}-${day}`, formatStr.paramCase.date);
  }
  const timestamp = value.match(dateTime);
  if (timestamp) {
    const [, date, time, offset] = timestamp;
    // Keep the source wall clock and offset, matching the generated file's presentation.
    const zone = offset?.toUpperCase() === 'Z' ? '+00:00' : offset;
    return [formatDateOnly(date), fTime(`2000-01-01T${time}`, reportTimeFormat), zone]
      .filter(Boolean)
      .join(' ');
  }
  if (clockTime.test(value)) return fTime(`2000-01-01T${value}`, reportTimeFormat) ?? value;
  return value;
}
