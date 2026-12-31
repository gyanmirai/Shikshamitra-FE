'use client';

import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { useState } from 'react';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import ShakingTextField from 'src/components/shaking-text-field';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { renderTimeViewClock } from '@mui/x-date-pickers/timeViewRenderers';
import { PickerClockIcon } from 'src/theme/core/components/mui-x-date-picker';
import { pickersInputBaseClasses } from '@mui/x-date-pickers/PickersTextField';

dayjs.extend(customParseFormat);

const timeViewRenderers = { hours: renderTimeViewClock, minutes: renderTimeViewClock };

export const invalidScheduleDate = 'invalid';
export interface ScheduleDateRange {
  minDate: string;
  maxDate: string;
}

export function inScheduleDateRange(value: string, range: ScheduleDateRange) {
  const date = value.slice(0, 10);
  return date >= range.minDate && date <= range.maxDate;
}

export default function ScheduleDateField({
  id,
  label,
  value,
  onChange,
  dateOnly,
  timeOnly,
  range,
  minDate,
  minimum,
  disabled,
  error,
  onBlur,
}: {
  id?: string;
  label: string;
  value?: string;
  onChange: (value: string) => void;
  dateOnly?: boolean;
  timeOnly?: boolean;
  minimum?: string;
  disabled?: boolean;
  range?: ScheduleDateRange;
  minDate?: string;
  error?: string;
  onBlur?: () => void;
}) {
  const storageFormat = timeOnly ? 'HH:mm' : dateOnly ? 'YYYY-MM-DD' : 'YYYY-MM-DDTHH:mm';
  const savedValue = value ?? '';
  const [draft, setDraft] = useState(() => ({
    storageFormat,
    savedValue,
    pickerValue: savedValue ? dayjs(savedValue, storageFormat, true) : null,
  }));
  if (draft.savedValue !== savedValue || draft.storageFormat !== storageFormat) {
    setDraft({
      storageFormat,
      savedValue,
      pickerValue: savedValue ? dayjs(savedValue, storageFormat, true) : null,
    });
  }
  const earliest = minDate && (!range || minDate > range.minDate) ? minDate : range?.minDate;
  const minimumValue = minimum ? dayjs(minimum, storageFormat, true) : undefined;
  let labelError = error;
  if (value === invalidScheduleDate) {
    labelError = timeOnly ? 'Enter a valid time.' : 'Enter a valid date.';
  } else if (value && !timeOnly && range && !inScheduleDateRange(value, range)) {
    labelError = 'Choose a date within the academic year.';
  } else if (
    value &&
    ((minimum && value < minimum) || (earliest && !timeOnly && value.slice(0, 10) < earliest))
  ) {
    labelError = error || 'Choose an available future date or time.';
  }
  const props = {
    name: id,
    label,
    value: draft.pickerValue,
    onChange: (next: Dayjs | null) => {
      const serialized = !next
        ? ''
        : next.isValid()
          ? next.format(storageFormat)
          : invalidScheduleDate;
      // Preserve the picker's editing state while Formik holds the schedule's local date string.
      setDraft({ storageFormat, savedValue: serialized, pickerValue: next });
      onChange(serialized);
    },
    disabled: disabled || !range || Boolean(earliest && range && earliest > range.maxDate),
    slotProps: {
      openPickerButton: { size: 'small' as const },
      textField: {
        id,
        fullWidth: true,
        required: true,
        size: 'small' as const,
        error: Boolean(labelError),
        helperText: labelError,
        onBlur,
        InputLabelProps: { shrink: true },
        sx: savedValue
          ? undefined
          : {
              [`& .${pickersInputBaseClasses.sectionsContainer}`]: {
                color: 'text.secondary',
                opacity: 1,
              },
            },
      },
    },
  };

  const dateLimits = {
    minDate: earliest ? dayjs(earliest, 'YYYY-MM-DD', true) : undefined,
    maxDate: range ? dayjs(range.maxDate, 'YYYY-MM-DD', true) : undefined,
  };

  return (
    <ShakingTextField error={Boolean(labelError)}>
      {timeOnly ? (
        <TimePicker
          key="time"
          {...props}
          ampm
          ampmInClock
          format="h:mm A"
          minTime={minimumValue}
          viewRenderers={timeViewRenderers}
        />
      ) : dateOnly ? (
        <DatePicker key="date" {...props} {...dateLimits} format="DD/MM/YYYY" />
      ) : (
        <DateTimePicker
          key="date-time"
          {...props}
          {...dateLimits}
          // The desktop popup needs room for the calendar and clock side by side.
          desktopModeMediaQuery="@media (pointer: fine) and (min-width: 680px)"
          minDateTime={
            minimumValue && (!dateLimits.minDate || !minimumValue.isBefore(dateLimits.minDate))
              ? minimumValue
              : dateLimits.minDate
          }
          ampm
          ampmInClock
          format="DD/MM/YYYY h:mm A"
          slots={{ openPickerIcon: PickerClockIcon }}
          viewRenderers={timeViewRenderers}
        />
      )}
    </ShakingTextField>
  );
}
