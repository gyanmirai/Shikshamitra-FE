export const toAttendanceTableTimeValue = (value?: string | null) => {
  if (!value) return '';

  // Preserve API clock time and avoid timezone shifts on ISO values.
  const isoTimeMatch = value.match(/T(\d{2}:\d{2}:\d{2})/);
  if (isoTimeMatch?.[1]) {
    return toClockTimeValue(isoTimeMatch[1]);
  }

  const clockTime = toClockTimeValue(value);
  if (clockTime) return clockTime;

  const fallbackDate = new Date(value);
  if (!Number.isNaN(fallbackDate.getTime())) {
    const hours = `${fallbackDate.getHours()}`.padStart(2, '0');
    const minutes = `${fallbackDate.getMinutes()}`.padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  return '';
};

export const toAttendanceWireTime = (value?: string | null) => {
  if (!value) return null;
  const clockTime = toClockTimeValue(value);
  return clockTime ? `${clockTime}:00` : null;
};

export const calculateShiftMidpoint = (shiftStart: string, shiftEnd: string) =>
  toTimeValue(Math.floor((toMinutes(shiftStart) + toMinutes(shiftEnd)) / 2));
export const isValidShiftRange = (shiftStart: string, shiftEnd: string) =>
  Boolean(shiftStart && shiftEnd) && toMinutes(shiftEnd) > toMinutes(shiftStart);
const toMinutes = (value: string) => {
  const clockTime = toClockTimeValue(value);
  if (!clockTime) return Number.NaN;

  const [hours, minutes] = clockTime.split(':').map(Number);
  return hours * 60 + minutes;
};

const toTimeValue = (minutesOfDay: number) => {
  const hours = `${Math.floor(minutesOfDay / 60)}`.padStart(2, '0');
  const minutes = `${minutesOfDay % 60}`.padStart(2, '0');
  return `${hours}:${minutes}`;
};

const toClockTimeValue = (value: string) => {
  const parsed = value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!parsed) return '';

  const [, hoursText, minutesText, secondsText = '00'] = parsed;
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  const seconds = Number(secondsText);

  if (hours > 23 || minutes > 59 || seconds > 59) return '';

  return `${hoursText}:${minutesText}`;
};
