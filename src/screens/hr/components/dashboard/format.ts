const countFormat = new Intl.NumberFormat('en-IN');
export const formatCount = (value: number) => countFormat.format(value);

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${formatCount(count)} ${count === 1 ? one : many}`;

/** Says how much of a shortened list is on screen. Undefined when all of it is. */
export const describeListed = (shown: number, total: number) =>
  total > shown ? `Showing ${formatCount(shown)} of ${formatCount(total)}` : undefined;

/** Never rounds an incomplete share up to 100% or a present share down to 0%. */
export const formatShare = (part: number, whole: number) => {
  if (whole <= 0) return null;
  const share = (part / whole) * 100;
  if (part > 0 && share < 1) return '<1%';
  return `${part < whole ? Math.min(99, Math.round(share)) : 100}%`;
};

const dayMonth = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
});
const weekday = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short' });
const monthYear = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  month: 'long',
  year: 'numeric',
});
const schoolDay = (value: string) => new Date(`${value}T00:00:00+05:30`);

export const formatDayMonth = (value: string) => dayMonth.format(schoolDay(value));
export const formatWeekday = (value: string) => weekday.format(schoolDay(value));
export const formatMonth = (value: string) => monthYear.format(schoolDay(`${value}-01`));

/** Reads naturally beside a name: Today, Until 28 Dec, 29 Dec, 29 Dec to 2 Jan. */
export const formatLeaveDates = (
  leave: { from: string; to: string; halfDay: boolean },
  today: string
) => {
  const single = leave.from === leave.to;
  const active = leave.from <= today && leave.to >= today;
  const dates = active
    ? leave.to === today
      ? 'Today'
      : `Until ${formatDayMonth(leave.to)}`
    : single
      ? formatDayMonth(leave.from)
      : `${formatDayMonth(leave.from)} to ${formatDayMonth(leave.to)}`;
  return leave.halfDay ? `${dates}, half day` : dates;
};
