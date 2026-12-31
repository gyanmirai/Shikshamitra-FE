import { DayType } from 'src/enums/academic-calendar';

export const homeworkDueBlockedDayTypes = [
  DayType.Holiday,
  DayType.Vacation,
  DayType.EmergencyClosure,
];

// Tall calendar/time popups must remain inside the viewport when neither side of the field fits.
export const homeworkSchedulePopper = {
  placement: 'top-start' as const,
  modifiers: [{ name: 'preventOverflow', options: { altAxis: true, tether: false, padding: 8 } }],
  sx: { zIndex: 1300 },
};
