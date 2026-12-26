'use client';

import type { Frequency, RepeatRule } from 'src/redux/communication/schoolScheduleApi';

import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import {
  Grid,
  Radio,
  FormLabel,
  RadioGroup,
  FormControl,
  ToggleButton,
  FormControlLabel,
  ToggleButtonGroup,
} from '@mui/material';

import ScheduleDateField, { inScheduleDateRange, invalidScheduleDate } from './ScheduleDateField';

import type { ScheduleDateRange } from './ScheduleDateField';

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];
const frequencies = [
  { value: 'Daily', label: 'Daily' },
  { value: 'Weekdays', label: 'Every weekday (Mon–Fri)' },
  { value: 'Weekly', label: 'Weekly' },
  { value: 'Monthly', label: 'Monthly' },
  { value: 'Yearly', label: 'Yearly' },
];
const repeatEndOptions = [
  { value: 'AcademicYear', label: 'End of academic year' },
  { value: 'OnDate', label: 'On a date' },
  { value: 'After', label: 'After a number of occurrences' },
];
const monthPatterns = [
  { value: 'Date', label: 'Day of the start date' },
  { value: 'LastDay', label: 'Last day of the month' },
  { value: 'Weekday', label: 'Specific weekday' },
];
const ordinalOptions = ['First', 'Second', 'Third', 'Fourth', 'Last'].map((label, index) => ({
  label,
  value: index === 4 ? -1 : index + 1,
}));
const weekdayOptions = weekdays.map((label, value) => ({ label, value }));
const intervalUnits = { Daily: 'days', Weekly: 'weeks', Monthly: 'months', Yearly: 'years' };
const column = { xs: 12, sm: 6 } as const;
export type RepeatMode = Frequency | 'None' | 'Custom';
export type RepeatRuleDraft = Omit<RepeatRule, 'interval' | 'count'> & {
  interval: string;
  count?: string;
};

export function repeatRuleDraft(rule: RepeatRule): RepeatRuleDraft {
  return {
    ...rule,
    interval: String(rule.interval),
    count: rule.count == null ? undefined : String(rule.count),
  };
}

export function repeatRuleFromDraft(rule: RepeatRuleDraft): RepeatRule {
  return {
    ...rule,
    interval: Number(rule.interval),
    count: rule.count ? Number(rule.count) : undefined,
  };
}

function startDate(date?: string) {
  if (!date || date === invalidScheduleDate) return undefined;
  const parsed = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function startPattern(date: Date) {
  const week = Math.ceil(date.getUTCDate() / 7);
  return { ordinal: week === 5 ? -1 : week, weekday: date.getUTCDay() };
}

export function defaultRepeat(frequency: Frequency, date?: string): RepeatRule {
  const { ordinal, weekday } = startPattern(startDate(date) ?? new Date());
  return {
    frequency,
    interval: 1,
    days: frequency === 'Weekly' ? [weekday] : [],
    monthPattern: 'Date',
    ordinal,
    weekday,
    endMode: 'AcademicYear',
  };
}

export function initialRepeatMode(repeat: RepeatRule | null, date?: string): RepeatMode {
  if (!repeat) return 'None';
  if (repeat.frequency !== 'Monthly' && repeat.frequency !== 'Yearly') return repeat.frequency;
  const start = startDate(date);
  if (repeat.frequency === 'Yearly' && repeat.interval !== 1) return 'Custom';
  if (repeat.monthPattern === 'LastDay') return 'Custom';
  if (repeat.monthPattern === 'Weekday') {
    if (!start) return 'Custom';
    const { ordinal, weekday } = startPattern(start);
    if (repeat.ordinal !== ordinal || repeat.weekday !== weekday) return 'Custom';
  }
  return repeat.frequency;
}

export function repeatAfterStartChange<T extends Pick<RepeatRule, 'frequency' | 'days'>>(
  repeat: T,
  mode: RepeatMode,
  oldDate: string | undefined,
  newDate: string
) {
  const start = startDate(newDate);
  if (!start || mode === 'Custom') return repeat;
  const previous = startDate(oldDate);
  if (
    repeat.frequency === 'Weekly' &&
    repeat.days.length === 1 &&
    (!previous || repeat.days[0] === previous.getUTCDay())
  ) {
    return { ...repeat, days: [start.getUTCDay()] };
  }
  if (repeat.frequency === 'Monthly' || repeat.frequency === 'Yearly') {
    return { ...repeat, ...startPattern(start) };
  }
  return repeat;
}

export function suggestStartDay(repeat: Pick<RepeatRule, 'frequency' | 'days'>, date?: string) {
  const start = startDate(date);
  if (!start || (repeat.frequency !== 'Weekly' && repeat.frequency !== 'Weekdays'))
    return undefined;
  const matches = (day: number) =>
    repeat.frequency === 'Weekdays' ? day >= 1 && day <= 5 : repeat.days.includes(day);
  if (matches(start.getUTCDay())) return undefined;
  for (let offset = 1; offset < 7; offset += 1) {
    const next = new Date(start);
    next.setUTCDate(start.getUTCDate() + offset);
    if (matches(next.getUTCDay())) return next.toISOString().slice(0, 10);
  }
  return undefined;
}

function monthChoices(frequency: 'Monthly' | 'Yearly', start?: Date) {
  if (!start) {
    return { day: 'On the start date', weekday: 'On the same weekday of the month' };
  }
  const pattern = startPattern(start);
  const ordinalIndex = pattern.ordinal === -1 ? 4 : pattern.ordinal - 1;
  const ordinal = ordinalOptions[ordinalIndex].label.toLowerCase();
  const weekday = `On the ${ordinal} ${weekdays[pattern.weekday]}`;
  if (frequency === 'Monthly') return { day: `On day ${start.getUTCDate()}`, weekday };

  const day = start.toLocaleDateString('en-GB', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const month = start.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  return { day: `On ${day}`, weekday: `${weekday} of ${month}` };
}

type RepeatDates = { date?: string; range?: ScheduleDateRange; minDate?: string };

function earliestRepeatEnd({ date, range, minDate }: RepeatDates) {
  const start = date && range && inScheduleDateRange(date, range) ? date.slice(0, 10) : undefined;
  return start && (!minDate || start > minDate) ? start : minDate;
}

export function repeatUntilError(value: RepeatRule | null, dates: RepeatDates) {
  if (value?.endMode !== 'OnDate') return undefined;
  const until = value.until?.slice(0, 10);
  if (!until) return 'Choose a last date.';
  if (until === invalidScheduleDate) return 'Enter a valid last date.';
  if (!dates.range || !inScheduleDateRange(until, dates.range))
    return 'Choose a last date within the academic year.';
  const earliest = earliestRepeatEnd(dates);
  if (earliest && until < earliest)
    return 'Choose a last date on or after the meeting date and today.';
  return undefined;
}

function repeatSummary(rule: RepeatRule, date?: string) {
  const { frequency, interval, monthPattern, weekday, ordinal, days, endMode } = rule;
  let summary = frequencies.find((option) => option.value === frequency)!.label;
  if (frequency !== 'Weekdays' && interval > 1)
    summary = `Every ${interval} ${intervalUnits[frequency]}`;
  if (frequency === 'Weekly' && days.length)
    summary += ` on ${weekdayOrder
      .filter((day) => days.includes(day))
      .map((day) => weekdays[day].slice(0, 3))
      .join(', ')}`;
  if (frequency === 'Monthly' || frequency === 'Yearly') {
    const start = startDate(date);
    if (monthPattern === 'LastDay') summary += ' on the last day of the month';
    else if (monthPattern === 'Weekday') {
      const week = ordinalOptions.find((option) => option.value === ordinal)?.label.toLowerCase();
      summary += ` on the ${week} ${weekdays[weekday]}`;
    } else if (start) summary += ` on ${monthChoices(frequency, start).day.slice(3)}`;
    if (frequency === 'Yearly' && monthPattern !== 'Date' && start) {
      summary += ` in ${start.toLocaleDateString('en', { month: 'long', timeZone: 'UTC' })}`;
    }
  }
  if (endMode === 'After' && rule.count)
    return `${summary} · ${rule.count} ${rule.count === 1 ? 'occurrence' : 'occurrences'}`;
  if (endMode === 'OnDate' && rule.until && rule.until !== invalidScheduleDate)
    return `${summary} · Until ${rule.until.slice(0, 10).split('-').reverse().join('/')}`;
  if (endMode === 'AcademicYear') return `${summary} · Until the end of the academic year`;
  return summary;
}

export function formatRepeatDescription(
  rule: RepeatRule | null,
  date?: string,
  startTime?: string,
  endTime?: string
) {
  const parsedDate = startDate(date);
  if (!rule || !parsedDate) return undefined;
  const weekdayLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(parsedDate);
  const formatDate = (value: Date) => value.toLocaleDateString('en-GB', { timeZone: 'UTC' });
  const dateLabel = `${weekdayLabel}, ${formatDate(parsedDate)}`;
  const formatTime = (time?: string) =>
    time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
      ? new Date(`2000-01-01T${time}:00Z`).toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZone: 'UTC',
        })
      : undefined;
  const timeRange = [formatTime(startTime), formatTime(endTime)].filter(Boolean).join(' to ');
  const patternSummary = repeatSummary(rule, date).split(' · ')[0];
  const patternDetails = patternSummary.includes(' on ')
    ? patternSummary.slice(patternSummary.indexOf(' on '))
    : '';
  const pattern =
    rule.frequency === 'Daily'
      ? rule.interval > 1
        ? `every ${rule.interval} days`
        : 'every day'
      : rule.frequency === 'Weekdays'
        ? 'every weekday'
        : rule.frequency === 'Weekly'
          ? `${rule.interval > 1 ? `every ${rule.interval} weeks` : 'every week'}${patternDetails}`
          : rule.frequency === 'Monthly'
            ? `${rule.interval > 1 ? `every ${rule.interval} months` : 'every month'}${patternDetails}`
            : `${rule.interval > 1 ? `every ${rule.interval} years` : 'every year'}${patternDetails}`;
  const until = startDate(rule.until);
  const ending =
    rule.endMode === 'OnDate' && until
      ? ` until ${formatDate(until)}`
      : rule.endMode === 'After' && rule.count
        ? ` for ${rule.count} ${rule.count === 1 ? 'occurrence' : 'occurrences'}`
        : rule.endMode === 'Never'
          ? ''
          : ' until the end of the academic year';
  return `Repeats ${pattern}${timeRange ? `, ${timeRange}` : ''}, from ${dateLabel}${ending}.`;
}

export function ScheduleRepeatFields({
  value,
  mode,
  dates,
  errorFor,
  onChange,
  onModeChange,
  onNumberChange,
  onBlur,
}: {
  value: RepeatRuleDraft;
  mode: RepeatMode;
  dates: RepeatDates;
  errorFor: (field: 'interval' | 'until' | 'count') => string | undefined;
  onChange: (rule: RepeatRuleDraft) => void;
  onModeChange: (mode: RepeatMode, rule: RepeatRuleDraft) => void;
  onNumberChange: (field: 'interval' | 'count', value: string) => void;
  onBlur: (field: 'interval' | 'until' | 'count') => void;
}) {
  const { frequency } = value;
  const custom = mode === 'Custom';
  const start = startDate(dates.date);
  const patternOptions =
    frequency === 'Monthly' || frequency === 'Yearly' ? monthChoices(frequency, start) : undefined;
  const select = (
    field: 'frequency' | 'monthPattern' | 'ordinal' | 'weekday' | 'endMode',
    label: string,
    options: { value: string | number; label: string }[],
    onSelect: (next: string | number) => void = (next) => onChange({ ...value, [field]: next })
  ) => (
    <ShakingTextField error={false}>
      <CustomSelect
        name={field}
        multiple={false}
        label={label}
        required
        size="small"
        fullWidth
        value={value[field]}
        options={options}
        onChange={onSelect}
      />
    </ShakingTextField>
  );
  const numberField = (field: 'interval' | 'count', label: string, max: number) => (
    <ShakingTextField error={Boolean(errorFor(field))}>
      <NumericFormatCustom
        id={`schedule-repeat-${field}`}
        name={field}
        prefix=""
        suffix=""
        decimalScale={0}
        thousandSeparator={false}
        allowNegative={false}
        roundToWholeRupees={false}
        valueIsNumericString
        isAllowed={({ floatValue }) => floatValue === undefined || floatValue <= max}
        label={label}
        required
        size="small"
        fullWidth
        value={value[field] ?? ''}
        error={Boolean(errorFor(field))}
        helperText={errorFor(field)}
        slotProps={{ htmlInput: { inputMode: 'numeric' }, inputLabel: { shrink: true } }}
        onBlur={() => onBlur(field)}
        onValueChange={(next, source) => {
          if (source.source === 'event') onNumberChange(field, next.value);
        }}
      />
    </ShakingTextField>
  );
  const changeFrequency = (next: Frequency) => ({
    ...repeatRuleDraft(defaultRepeat(next, dates.date)),
    endMode: value.endMode,
    until: value.until,
    count: value.count,
  });

  return (
    <Grid container spacing={2}>
      <Grid size={12}>
        <CustomSelect
          id="schedule-repeatFrequency"
          size="small"
          fullWidth
          label="Repeat frequency"
          value={mode}
          options={[...frequencies, { value: 'Custom', label: 'Custom' }]}
          onChange={(selected) => {
            const nextMode = selected as RepeatMode;
            const nextFrequency =
              nextMode === 'Custom' || nextMode === 'None' ? 'Weekly' : nextMode;
            onModeChange(nextMode, nextMode === 'None' ? value : changeFrequency(nextFrequency));
          }}
        />
      </Grid>
      {mode !== 'None' && (
        <>
          {custom && (
            <Grid size={column}>
              {select('frequency', 'Frequency', frequencies, (next) =>
                onChange(changeFrequency(next as Frequency))
              )}
            </Grid>
          )}
          {frequency !== 'Weekdays' && (frequency !== 'Yearly' || custom) && (
            <Grid size={column}>
              {numberField('interval', `Repeat every (${intervalUnits[frequency]})`, 99)}
            </Grid>
          )}
          {frequency === 'Weekly' && (
            <Grid size={12}>
              <ShakingTextField error={false}>
                <FormControl required component="fieldset">
                  <FormLabel component="legend">Repeat on</FormLabel>
                  <ToggleButtonGroup
                    value={value.days}
                    onChange={(_, days: number[]) => {
                      if (days.length) onChange({ ...value, days });
                    }}
                    size="small"
                    aria-label="Repeat on"
                    sx={{ flexWrap: 'wrap' }}
                  >
                    {weekdayOrder.map((day) => (
                      <ToggleButton key={day} value={day} aria-label={weekdays[day]}>
                        {weekdays[day].slice(0, 3)}
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                </FormControl>
              </ShakingTextField>
            </Grid>
          )}
          {patternOptions && !custom && (
            <Grid size={12}>
              <ShakingTextField error={false}>
                <FormControl required component="fieldset">
                  <FormLabel component="legend" id="schedule-month-pattern-label">
                    Repeat on
                  </FormLabel>
                  <RadioGroup
                    aria-labelledby="schedule-month-pattern-label"
                    aria-required="true"
                    value={value.monthPattern}
                    onChange={(_, pattern) =>
                      onChange({
                        ...value,
                        ...(start ? startPattern(start) : {}),
                        monthPattern: pattern as RepeatRule['monthPattern'],
                      })
                    }
                  >
                    <FormControlLabel
                      value="Date"
                      control={<Radio size="small" />}
                      label={patternOptions.day}
                    />
                    <FormControlLabel
                      value="Weekday"
                      control={<Radio size="small" />}
                      label={patternOptions.weekday}
                    />
                  </RadioGroup>
                </FormControl>
              </ShakingTextField>
            </Grid>
          )}
          {patternOptions && custom && (
            <>
              <Grid size={column}>{select('monthPattern', 'Repeat on', monthPatterns)}</Grid>
              {value.monthPattern === 'Weekday' && (
                <>
                  <Grid size={column}>{select('ordinal', 'Week of month', ordinalOptions)}</Grid>
                  <Grid size={column}>{select('weekday', 'Weekday', weekdayOptions)}</Grid>
                </>
              )}
            </>
          )}
          <Grid size={column}>
            {select('endMode', 'Repeat ends', repeatEndOptions, (endMode) =>
              onChange({
                ...value,
                endMode: endMode as RepeatRule['endMode'],
                until: endMode === 'OnDate' ? value.until : undefined,
                count: endMode === 'After' ? value.count : undefined,
              })
            )}
          </Grid>
          {value.endMode === 'OnDate' && (
            <Grid size={column}>
              <ScheduleDateField
                id="schedule-repeat-until"
                label="Last date"
                dateOnly
                range={dates.range}
                minDate={earliestRepeatEnd(dates)}
                value={value.until?.slice(0, 10)}
                error={errorFor('until')}
                onBlur={() => onBlur('until')}
                onChange={(until) => onChange({ ...value, until: until || undefined })}
              />
            </Grid>
          )}
          {value.endMode === 'After' && (
            <Grid size={column}>{numberField('count', 'Occurrences', 400)}</Grid>
          )}
        </>
      )}
    </Grid>
  );
}
