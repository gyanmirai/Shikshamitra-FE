'use client';

import type { Frequency, RepeatRule } from 'src/redux/communication/schoolScheduleApi';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import {
  Grid,
  Radio,
  Stack,
  Button,
  TextField,
  FormLabel,
  Typography,
  IconButton,
  RadioGroup,
  FormControl,
  ToggleButton,
  Popover,
  Divider,
  Box,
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
const repeatOptions = [
  { value: 'None', label: 'Does not repeat' },
  { value: 'Repeat', label: 'Repeat' },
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
type RepeatMode = Frequency | 'None' | 'Custom';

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

export function repeatAfterStartChange(
  repeat: RepeatRule,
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

export function suggestStartDay(repeat: RepeatRule, date?: string) {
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

  const day = start.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const month = start.toLocaleDateString(undefined, { month: 'long', timeZone: 'UTC' });
  return { day: `On ${day}`, weekday: `${weekday} of ${month}` };
}

type RepeatSettings = {
  mode: Exclude<RepeatMode, 'None'>;
  rule: RepeatRule;
  anchorEl: HTMLElement;
};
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
    } else if (start) summary += ` ${monthChoices(frequency, start).day.toLowerCase()}`;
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
  if (!rule || !date || date === invalidScheduleDate) return undefined;
  const parsedDate = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsedDate);
  const formatTime = (time?: string) =>
    time
      ? new Date(`2000-01-01T${time}:00`).toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        })
      : undefined;
  const timeRange = [formatTime(startTime), formatTime(endTime)].filter(Boolean).join(' to ');
  const patternSummary = repeatSummary(rule, date).split(' · ')[0];
  const pattern =
    rule.frequency === 'Daily'
      ? rule.interval > 1
        ? `every ${rule.interval} days`
        : 'every day'
      : rule.frequency === 'Weekdays'
        ? 'every weekday'
        : rule.frequency === 'Weekly'
          ? `${rule.interval > 1 ? `every ${rule.interval} weeks` : 'every week'}${patternSummary.includes(' on ') ? patternSummary.slice(patternSummary.indexOf(' on ')) : ''}`
          : rule.frequency === 'Monthly'
            ? `${rule.interval > 1 ? `every ${rule.interval} months` : 'every month'}${patternSummary.startsWith('Monthly ') ? patternSummary.slice('Monthly'.length) : ''}`
            : `${rule.interval > 1 ? `every ${rule.interval} years` : 'every year'}${patternSummary.startsWith('Yearly ') ? patternSummary.slice('Yearly'.length) : ''}`;
  const ending =
    rule.endMode === 'OnDate' && rule.until
      ? ` until ${new Intl.DateTimeFormat(undefined, {
          month: 'numeric',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(`${rule.until.slice(0, 10)}T12:00:00Z`))}`
      : rule.endMode === 'After' && rule.count
        ? ` for ${rule.count} ${rule.count === 1 ? 'occurrence' : 'occurrences'}`
        : rule.endMode === 'Never'
          ? ''
          : ' until the end of the academic year';
  return `Occurs ${pattern}${timeRange ? ` from ${timeRange}` : ''} effective ${dateLabel}${ending}`;
}

function RepeatSettingsPopover({
  settings,
  enabled,
  dates,
  onClose,
  onEnable,
  onDisable,
  onSave,
}: {
  settings: RepeatSettings;
  enabled: boolean;
  dates: RepeatDates;
  onClose: () => void;
  onEnable: () => void;
  onDisable: () => void;
  onSave: (rule: RepeatRule, mode: RepeatMode) => void;
}) {
  const { mode, rule } = settings;
  const [currentMode, setCurrentMode] = useState(mode);
  const custom = currentMode === 'Custom';
  const [discard, setDiscard] = useState(false);
  const formik = useFormik({
    initialValues: rule,
    validationSchema: Yup.object({
      interval: Yup.number().when('frequency', {
        is: (frequency: Frequency) =>
          frequency !== 'Weekdays' && (frequency !== 'Yearly' || custom),
        then: (schema) =>
          schema
            .required('Enter a repeat interval.')
            .integer('Enter a whole number.')
            .min(1, 'Enter at least 1.')
            .max(99, 'Enter 99 or less.'),
      }),
      until: Yup.string().test('repeat-end', (_, context) => {
        const message = repeatUntilError(context.parent as RepeatRule, dates);
        return message ? context.createError({ message }) : true;
      }),
      count: Yup.number().when('endMode', {
        is: 'After',
        then: (schema) =>
          schema
            .required('Enter the number of occurrences.')
            .integer('Enter a whole number.')
            .min(1, 'Enter at least 1.')
            .max(400, 'Enter 400 or less.'),
      }),
    }),
    onSubmit: (values) => onSave(values, currentMode),
  });
  const {
    values,
    setFieldValue,
    setValues,
    touched,
    errors,
    submitCount,
    isValidating,
    isSubmitting,
  } = formik;
  const lastFocusedSubmit = useRef(0);
  useEffect(() => {
    if (isValidating || isSubmitting || lastFocusedSubmit.current === submitCount) return;
    lastFocusedSubmit.current = submitCount;
    const first = (['interval', 'until', 'count'] as const).find((field) => errors[field]);
    if (first) document.getElementById(`schedule-repeat-${first}`)?.focus();
  }, [errors, isSubmitting, isValidating, submitCount]);

  const requestClose = () => {
    if (formik.dirty) setDiscard(true);
    else onClose();
  };
  const { frequency } = values;
  const start = startDate(dates.date);
  const patternOptions =
    frequency === 'Monthly' || frequency === 'Yearly' ? monthChoices(frequency, start) : undefined;
  const errorFor = (field: 'interval' | 'until' | 'count') =>
    touched[field] || submitCount ? errors[field] : undefined;
  const select = (
    field: 'frequency' | 'monthPattern' | 'ordinal' | 'weekday' | 'endMode',
    label: string,
    options: { value: string | number; label: string }[],
    onChange: (value: string | number) => void = (value) => setFieldValue(field, value)
  ) => (
    <ShakingTextField error={false}>
      <CustomSelect
        name={field}
        multiple={false}
        label={label}
        required
        size="small"
        fullWidth
        value={values[field]}
        options={options}
        onChange={onChange}
      />
    </ShakingTextField>
  );
  const numberField = (field: 'interval' | 'count', label: string, max: number) => (
    <ShakingTextField error={Boolean(errorFor(field))}>
      <TextField
        id={`schedule-repeat-${field}`}
        name={field}
        type="number"
        label={label}
        required
        size="small"
        fullWidth
        value={values[field] ?? ''}
        error={Boolean(errorFor(field))}
        helperText={errorFor(field)}
        slotProps={{ htmlInput: { min: 1, max }, inputLabel: { shrink: true } }}
        onBlur={formik.handleBlur}
        onChange={formik.handleChange}
      />
    </ShakingTextField>
  );

  return (
    <>
      <Popover
        open
        anchorEl={settings.anchorEl}
        onClose={requestClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              width: { xs: 'calc(100vw - 32px)', sm: 480 },
              maxWidth: 'calc(100vw - 32px)',
              maxHeight: 'min(76vh, 680px)',
              overflow: 'auto',
              borderRadius: 2,
            },
          },
        }}
      >
        <Box
          component="form"
          role="dialog"
          aria-label="Repeat Settings"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            formik.submitForm();
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ px: 2, pt: 1.75, pb: 1 }}
          >
            <Box>
              <Typography variant="subtitle1" fontWeight={600}>
                Repeat meeting
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Choose how often this meeting repeats.
              </Typography>
            </Box>
            <IconButton
              type="button"
              size="small"
              aria-label="Close repeat settings"
              onClick={requestClose}
            >
              <Iconify icon={GlobalIcons.cancel} width={18} />
            </IconButton>
          </Stack>
          <Divider />
          <Box sx={{ p: 2 }}>
            <FormSectionCard
              title="Repeat Pattern"
              icon={GlobalIcons.calendar}
              descriptionTooltip="The meeting date is used as the starting point for the repeat pattern."
            >
              <Grid container spacing={2}>
                <Grid size={column}>
                  <CustomSelect
                    size="small"
                    fullWidth
                    label="Repeat"
                    value={enabled ? 'Repeat' : 'None'}
                    options={repeatOptions}
                    onChange={(selected) => {
                      if (selected === 'Repeat') onEnable();
                      else onDisable();
                    }}
                  />
                </Grid>
                <Grid size={column}>
                  <ShakingTextField error={false}>
                    <CustomSelect
                      id="schedule-repeatFrequency"
                      size="small"
                      fullWidth
                      required
                      label="Repeat frequency"
                      value={currentMode}
                      options={[...frequencies, { value: 'Custom', label: 'Custom' }]}
                      disabled={!enabled}
                      onChange={(selected) => {
                        const nextMode = selected as RepeatSettings['mode'];
                        const nextFrequency: Frequency =
                          nextMode === 'Custom' ? 'Weekly' : (nextMode as Frequency);
                        setCurrentMode(nextMode);
                        setValues({
                          ...defaultRepeat(nextFrequency, dates.date),
                          endMode: values.endMode,
                          until: values.until,
                          count: values.count,
                        });
                      }}
                    />
                  </ShakingTextField>
                </Grid>
                {custom && (
                  <Grid size={column}>
                    {select('frequency', 'Frequency', frequencies, (next) =>
                      setValues({
                        ...defaultRepeat(next as Frequency, dates.date),
                        endMode: values.endMode,
                        until: values.until,
                        count: values.count,
                      })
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
                          value={values.days}
                          onChange={(_, days: number[]) => {
                            if (days.length) setFieldValue('days', days);
                          }}
                          size="small"
                          aria-label="Repeat on"
                          sx={{ flexWrap: 'wrap' }}
                        >
                          {weekdayOrder.map((day) => (
                            <ToggleButton
                              key={day}
                              value={day}
                              aria-label={weekdays[day]}
                              sx={{
                                width: 40,
                                height: 40,
                                minWidth: 40,
                                p: 0,
                                borderRadius: '50% !important',
                                border: '1px solid',
                                borderColor: 'divider',
                                '&.Mui-selected': {
                                  borderColor: 'primary.main',
                                },
                              }}
                            >
                              {weekdays[day].slice(0, 1)}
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
                          value={values.monthPattern}
                          onChange={(_, pattern) =>
                            setValues({
                              ...values,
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
                    {values.monthPattern === 'Weekday' && (
                      <>
                        <Grid size={column}>
                          {select('ordinal', 'Week of month', ordinalOptions)}
                        </Grid>
                        <Grid size={column}>{select('weekday', 'Weekday', weekdayOptions)}</Grid>
                      </>
                    )}
                  </>
                )}
                <Grid size={column}>
                  {select('endMode', 'Repeat ends', repeatEndOptions, (endMode) =>
                    setValues({
                      ...values,
                      endMode: endMode as RepeatRule['endMode'],
                      until: endMode === 'OnDate' ? values.until : undefined,
                      count: endMode === 'After' ? values.count : undefined,
                    })
                  )}
                </Grid>
                {values.endMode === 'OnDate' && (
                  <Grid size={column}>
                    <ScheduleDateField
                      id="schedule-repeat-until"
                      label="Last date"
                      dateOnly
                      range={dates.range}
                      minDate={earliestRepeatEnd(dates)}
                      value={values.until?.slice(0, 10)}
                      error={errorFor('until')}
                      onBlur={() => formik.setFieldTouched('until')}
                      onChange={(until) => setFieldValue('until', until || undefined)}
                    />
                  </Grid>
                )}
                {values.endMode === 'After' && (
                  <Grid size={column}>{numberField('count', 'Occurrences', 400)}</Grid>
                )}
              </Grid>
            </FormSectionCard>
          </Box>
          <Divider />
          <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ p: 1.5 }}>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              disabled={isSubmitting}
              onClick={requestClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              size="small"
              loading={isSubmitting}
              loadingPosition="start"
              startIcon={<Iconify icon={GlobalIcons.submit} />}
            >
              Save
            </Button>
          </Stack>
        </Box>
      </Popover>
      {discard && renderUnsavedConfirmation(() => setDiscard(false), onClose)}
    </>
  );
}

export function ScheduleRepeatFields({
  value,
  mode,
  enabled,
  dates,
  error,
  onEnable,
  onDisable,
  onChange,
  disabled = false,
}: {
  value: RepeatRule | null;
  mode: RepeatMode;
  enabled: boolean;
  dates: RepeatDates;
  error?: string;
  onEnable: () => void;
  onDisable: () => void;
  onChange: (rule: RepeatRule | null, mode: RepeatMode) => void;
  disabled?: boolean;
}) {
  const [settings, setSettings] = useState<RepeatSettings>();
  const triggerRef = useRef<HTMLButtonElement>(null);

  const edit = (next: RepeatSettings['mode'], anchorEl = triggerRef.current) => {
    if (!anchorEl) return;
    const rule =
      value && (mode === next || next === 'Custom')
        ? value
        : {
            ...defaultRepeat(next === 'Custom' ? 'Weekly' : next, dates.date),
            ...(value && { endMode: value.endMode, until: value.until, count: value.count }),
          };
    setSettings({ mode: next, rule, anchorEl });
  };

  return (
    <Stack spacing={1}>
      <Button
        ref={triggerRef}
        type="button"
        size="small"
        variant={enabled ? 'contained' : 'outlined'}
        startIcon={<Iconify icon="mdi:repeat" width={18} />}
        disabled={disabled}
        sx={{ alignSelf: 'flex-start', minHeight: 32, px: 1.25, textTransform: 'none' }}
        onClick={() => {
          if (!enabled) onEnable();
          edit(mode === 'None' ? (value?.frequency ?? 'Weekly') : mode);
        }}
      >
        Recurring
      </Button>
      {error && (
        <Typography variant="caption" color="error" role="alert">
          {error}
        </Typography>
      )}
      {settings && (
        <RepeatSettingsPopover
          settings={settings}
          enabled={enabled}
          dates={dates}
          onClose={() => setSettings(undefined)}
          onEnable={onEnable}
          onDisable={() => {
            onDisable();
            setSettings(undefined);
          }}
          onSave={(rule, nextMode) => {
            onChange(rule, nextMode);
            setSettings(undefined);
          }}
        />
      )}
    </Stack>
  );
}
