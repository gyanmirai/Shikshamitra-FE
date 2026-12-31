'use client';

import type { RepeatRule } from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { getIn, useFormik } from 'formik';
import { useRef, useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CancelButton from 'src/components/cancel-button';
import SubmitButton from 'src/components/submit-button';
import ShakingTextField from 'src/components/shaking-text-field';
import {
  Box,
  Grid,
  Alert,
  Stack,
  Button,
  Paper,
  Collapse,
  ClickAwayListener,
  Divider,
  TextField,
  Typography,
  InputAdornment,
} from '@mui/material';

import ScheduleDateField, { inScheduleDateRange, invalidScheduleDate } from './ScheduleDateField';
import {
  defaultRepeat,
  suggestStartDay,
  repeatRuleDraft,
  repeatRuleFromDraft,
  ScheduleRepeatFields,
  repeatAfterStartChange,
  formatRepeatDescription,
} from './ScheduleRepeatFields';

import type { ScheduleDateRange } from './ScheduleDateField';
import type { RepeatMode } from './ScheduleRepeatFields';

export type ScheduleTiming = {
  meetingDate?: string;
  startTime?: string;
  endTime?: string;
  startLocal?: string;
  endLocal?: string;
  repeat: RepeatRule | null;
};

export const scheduleTimingKeys = [
  'meetingDate',
  'startTime',
  'endTime',
  'startLocal',
  'endLocal',
  'repeatFrequency',
] as const;

type Props = {
  value: ScheduleTiming;
  mode: RepeatMode;
  timedMeeting: boolean;
  allDay: boolean;
  clock: string;
  range?: ScheduleDateRange;
  disabled?: boolean;
  errors: Record<string, string | undefined>;
  validate: (value: ScheduleTiming) => Record<string, string>;
  onChange: (value: ScheduleTiming, mode: RepeatMode) => void;
};

export function meetingDateTime(date?: string, time?: string) {
  if (!date || !time) return undefined;
  if (date === invalidScheduleDate || time === invalidScheduleDate) return invalidScheduleDate;
  return `${date}T${time}`;
}

function displayDate(value?: string, format = 'ddd, DD/MM/YYYY') {
  return value && value !== invalidScheduleDate && dayjs(value).isValid()
    ? dayjs(value).format(format)
    : '';
}

function scheduleSummary(value: ScheduleTiming, timedMeeting: boolean, allDay: boolean) {
  const date = timedMeeting ? value.meetingDate : value.startLocal;
  const repeat = formatRepeatDescription(value.repeat, date, value.startTime, value.endTime);
  if (repeat) return repeat;
  if (timedMeeting) {
    const times = [value.startTime, value.endTime].map((time) =>
      time && time !== invalidScheduleDate ? displayDate(`2000-01-01T${time}`, 'h:mm A') : ''
    );
    return [displayDate(date), times.filter(Boolean).join(' – ')].filter(Boolean).join(' · ');
  }
  const format = allDay ? 'ddd, DD/MM/YYYY' : 'ddd, DD/MM/YYYY h:mm A';
  return [displayDate(value.startLocal, format), displayDate(value.endLocal, format)]
    .filter(Boolean)
    .join(' – ');
}

function ScheduleEditor({
  value,
  mode,
  timedMeeting,
  allDay,
  clock,
  range,
  errors,
  validate,
  onChange,
  onClose,
  onPreview,
}: Omit<Props, 'disabled'> & { onClose: () => void; onPreview: (summary: string) => void }) {
  const formik = useFormik({
    initialValues: {
      timing: value,
      mode,
      rule: repeatRuleDraft(value.repeat ?? defaultRepeat('Weekly', value.meetingDate)),
    },
    validationSchema: Yup.object({
      rule: Yup.object().when('mode', {
        is: (selected: RepeatMode) => selected !== 'None' && timedMeeting,
        then: (schema) =>
          schema.shape({
            interval: Yup.number().when('frequency', {
              is: (frequency: string) => frequency !== 'Weekdays',
              then: (field) =>
                field
                  .typeError('Enter a repeat interval.')
                  .required('Enter a repeat interval.')
                  .integer('Enter a whole number.')
                  .min(1, 'Enter at least 1.')
                  .max(99, 'Enter 99 or less.'),
            }),
            count: Yup.number().when('endMode', {
              is: 'After',
              then: (field) =>
                field
                  .typeError('Enter the number of occurrences.')
                  .required('Enter the number of occurrences.')
                  .integer('Enter a whole number.')
                  .min(1, 'Enter at least 1.')
                  .max(400, 'Enter 400 or less.'),
            }),
          }),
      }),
    }),
    validate: (draft) => {
      const next = {
        ...draft.timing,
        repeat: timedMeeting
          ? draft.mode === 'None'
            ? null
            : repeatRuleFromDraft(draft.rule)
          : draft.timing.repeat,
      };
      const result = validate(next);
      const timing = Object.fromEntries(
        scheduleTimingKeys
          .filter((key) => key !== 'repeatFrequency' && result[key])
          .map((key) => [key, result[key]])
      );
      return {
        ...(Object.keys(timing).length ? { timing } : {}),
        ...(result.repeatFrequency ? { rule: { until: result.repeatFrequency } } : {}),
      };
    },
    onSubmit: (draft) => {
      onChange(
        {
          ...draft.timing,
          repeat: timedMeeting
            ? draft.mode === 'None'
              ? null
              : repeatRuleFromDraft(draft.rule)
            : draft.timing.repeat,
        },
        timedMeeting ? draft.mode : mode
      );
      onClose();
    },
  });
  const lastFocusedSubmit = useRef(0);
  useEffect(() => {
    if (
      formik.isValidating ||
      formik.isSubmitting ||
      lastFocusedSubmit.current === formik.submitCount
    )
      return;
    lastFocusedSubmit.current = formik.submitCount;
    const fields = [
      ...scheduleTimingKeys
        .filter((key) => key !== 'repeatFrequency')
        .map((key) => ({ path: `timing.${key}`, id: `schedule-${key}` })),
      ...['interval', 'until', 'count'].map((key) => ({
        path: `rule.${key}`,
        id: `schedule-repeat-${key}`,
      })),
    ];
    const invalid = fields.find(({ path }) => getIn(formik.errors, path));
    if (invalid) {
      const field = document.getElementById(invalid.id);
      const control =
        field?.parentElement?.querySelector<HTMLElement>('[role="spinbutton"]') ?? field;
      control?.focus();
    }
  }, [formik.errors, formik.isSubmitting, formik.isValidating, formik.submitCount]);
  const { timing, rule, mode: currentMode } = formik.values;
  const lastRepeatMode = useRef<RepeatMode>(mode === 'None' ? 'Weekly' : mode);
  const draftSummary = scheduleSummary(
    {
      ...timing,
      repeat: timedMeeting
        ? currentMode === 'None'
          ? null
          : repeatRuleFromDraft(rule)
        : timing.repeat,
    },
    timedMeeting,
    allDay
  );
  useEffect(() => onPreview(draftSummary), [draftSummary, onPreview]);
  const today = clock.slice(0, 10);
  const inYear = (date?: string) => Boolean(date && range && inScheduleDateRange(date, range));
  const afterStart =
    timing.startLocal && timing.startLocal !== invalidScheduleDate
      ? dayjs(timing.startLocal).add(1, 'minute').format('YYYY-MM-DDTHH:mm')
      : undefined;
  const earliestEnd = afterStart && afterStart > clock ? afterStart : clock;
  const startTimeMinimum = timing.meetingDate === today ? clock.slice(11, 16) : undefined;
  const endTimeMinimum =
    earliestEnd.slice(0, 10) === timing.meetingDate ? earliestEnd.slice(11, 16) : undefined;
  const nextDay =
    timedMeeting && currentMode !== 'None' ? suggestStartDay(rule, timing.meetingDate) : undefined;
  const suggested = inYear(nextDay) && nextDay! >= today ? nextDay : undefined;
  const timingError = (key: string) => {
    const path = `timing.${key}`;
    return formik.submitCount || getIn(formik.touched, path)
      ? getIn(formik.errors, path)
      : errors[key];
  };
  const repeatError = (key: string) =>
    formik.submitCount || getIn(formik.touched, `rule.${key}`)
      ? getIn(formik.errors, `rule.${key}`)
      : undefined;

  const updateTiming = (change: Partial<ScheduleTiming>, reanchor = false) => {
    formik.setValues((previous) => {
      const next = { ...previous.timing, ...change };
      const oldDate = timedMeeting ? previous.timing.meetingDate : previous.timing.startLocal;
      const newDate = timedMeeting ? next.meetingDate : next.startLocal;
      if (timedMeeting) {
        next.startLocal = meetingDateTime(next.meetingDate, next.startTime);
        next.endLocal = meetingDateTime(next.meetingDate, next.endTime);
      } else if (
        allDay &&
        change.startLocal &&
        change.startLocal !== invalidScheduleDate &&
        !next.endLocal
      ) {
        next.endLocal = change.startLocal;
      }
      if (!timedMeeting && reanchor && next.repeat)
        next.repeat = repeatAfterStartChange(next.repeat, previous.mode, oldDate, newDate ?? '');
      return {
        ...previous,
        timing: next,
        rule: reanchor
          ? repeatAfterStartChange(previous.rule, previous.mode, oldDate, newDate ?? '')
          : previous.rule,
      };
    });
    Object.keys(change).forEach((key) => formik.setFieldTouched(`timing.${key}`, true, false));
  };

  return (
    <Box role="dialog" aria-label="Edit schedule" id="schedule-timing-popover" sx={{ minWidth: 0 }}>
      <Typography variant="subtitle1" sx={{ px: 2, pt: 2, pb: 1.5 }}>
        Edit Schedule
      </Typography>
      <Divider />
      <Stack spacing={2} sx={{ p: 2 }}>
        <Grid container spacing={2} alignItems="flex-start">
          {timedMeeting ? (
            <>
              <Grid size={{ xs: 12, sm: 4, md: 'grow' }}>
                <ScheduleDateField
                  id="schedule-meetingDate"
                  label="Meeting date"
                  dateOnly
                  range={range}
                  minDate={today}
                  value={timing.meetingDate}
                  onChange={(date) => updateTiming({ meetingDate: date }, true)}
                  error={timingError('meetingDate')}
                  onBlur={() => formik.setFieldTouched('timing.meetingDate')}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4, md: 'grow' }}>
                <ScheduleDateField
                  id="schedule-startTime"
                  label="Start time"
                  timeOnly
                  range={range}
                  minimum={startTimeMinimum}
                  disabled={!inYear(timing.meetingDate) || timing.meetingDate! < today}
                  value={timing.startTime}
                  onChange={(time) => updateTiming({ startTime: time })}
                  error={timingError('startTime')}
                  onBlur={() => formik.setFieldTouched('timing.startTime')}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4, md: 'grow' }}>
                <ScheduleDateField
                  id="schedule-endTime"
                  label="End time"
                  timeOnly
                  range={range}
                  minimum={endTimeMinimum}
                  disabled={
                    !inYear(timing.meetingDate) ||
                    timing.meetingDate! < today ||
                    Boolean(afterStart && afterStart.slice(0, 10) > timing.meetingDate!)
                  }
                  value={timing.endTime}
                  onChange={(time) => updateTiming({ endTime: time })}
                  error={timingError('endTime')}
                  onBlur={() => formik.setFieldTouched('timing.endTime')}
                />
              </Grid>
              <Grid
                size={{ xs: 12, sm: 12, md: 'auto' }}
                sx={{
                  display: 'flex',
                  alignSelf: 'center',
                  justifyContent: { xs: 'flex-end', md: 'flex-start' },
                }}
              >
                <Button
                  type="button"
                  size="small"
                  variant={currentMode === 'None' ? 'outlined' : 'contained'}
                  aria-pressed={currentMode !== 'None'}
                  startIcon={<Iconify icon={GlobalIcons.repeat} width={18} />}
                  onClick={() => {
                    if (currentMode !== 'None') lastRepeatMode.current = currentMode;
                    formik.setFieldValue(
                      'mode',
                      currentMode === 'None' ? lastRepeatMode.current : 'None'
                    );
                  }}
                >
                  Recurring
                </Button>
              </Grid>
            </>
          ) : (
            <>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ScheduleDateField
                  id="schedule-startLocal"
                  label={allDay ? 'Start date' : 'Start date and time'}
                  dateOnly={allDay}
                  range={range}
                  minDate={today}
                  minimum={allDay ? today : clock}
                  value={timing.startLocal}
                  onChange={(startLocal) => updateTiming({ startLocal }, true)}
                  error={timingError('startLocal')}
                  onBlur={() => formik.setFieldTouched('timing.startLocal')}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ScheduleDateField
                  id="schedule-endLocal"
                  label={allDay ? 'End date' : 'End date and time'}
                  dateOnly={allDay}
                  range={range}
                  minDate={
                    allDay && inYear(timing.startLocal)
                      ? timing.startLocal
                      : earliestEnd.slice(0, 10)
                  }
                  minimum={allDay ? today : earliestEnd}
                  value={timing.endLocal}
                  onChange={(endLocal) => updateTiming({ endLocal })}
                  error={timingError('endLocal')}
                  onBlur={() => formik.setFieldTouched('timing.endLocal')}
                />
              </Grid>
            </>
          )}
        </Grid>
        {timedMeeting && currentMode !== 'None' && (
          <>
            <Divider />
            <ScheduleRepeatFields
              value={rule}
              mode={currentMode}
              dates={{ date: timing.meetingDate, range, minDate: today }}
              errorFor={repeatError}
              onChange={(next) => formik.setFieldValue('rule', next)}
              onModeChange={(nextMode, next) =>
                formik.setValues((previous) => ({ ...previous, mode: nextMode, rule: next }))
              }
              onNumberChange={(field, next) => formik.setFieldValue(`rule.${field}`, next)}
              onBlur={(field) => formik.setFieldTouched(`rule.${field}`)}
            />
          </>
        )}
        {suggested && (
          <Alert
            severity="info"
            action={
              <Button size="small" onClick={() => updateTiming({ meetingDate: suggested })}>
                Use date
              </Button>
            }
          >
            The next date matching this pattern is {suggested}.
          </Alert>
        )}
      </Stack>
      <Stack
        direction="row"
        justifyContent="flex-end"
        spacing={1}
        sx={{
          p: 1.5,
          bgcolor: 'background.paper',
          borderTop: 1,
          borderColor: 'divider',
        }}
      >
        <CancelButton
          onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
        />
        <SubmitButton
          buttonText="Apply"
          type="button"
          size="small"
          loading={formik.isSubmitting}
          onClick={() => formik.submitForm()}
          startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
        />
      </Stack>
    </Box>
  );
}

export default function ScheduleTimingField(props: Props) {
  const { value, timedMeeting, allDay, disabled, errors } = props;
  const [open, setOpen] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [previewSummary, setPreviewSummary] = useState<string>();
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const summary = scheduleSummary(value, timedMeeting, allDay);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  const close = (restoreFocus = true) => {
    setOpen(false);
    setPreviewSummary(undefined);
    if (restoreFocus) inputRef.current?.focus();
  };
  const toggle = () => {
    if (disabled) return;
    if (open) close();
    else {
      setPreviewSummary(undefined);
      setEditorKey((key) => key + 1);
      setOpen(true);
      inputRef.current?.focus();
    }
  };
  const messages = scheduleTimingKeys.filter((key) => errors[key]);
  return (
    // The select opens on mouse-down, so its portal can receive the trailing click.
    <ClickAwayListener
      mouseEvent="onMouseDown"
      onClickAway={() => {
        if (open) close(false);
      }}
    >
      <Box
        sx={{ minWidth: 0 }}
        onKeyDown={(event) => {
          if (
            open &&
            event.key === 'Escape' &&
            !event.defaultPrevented &&
            event.currentTarget.contains(event.target as Node)
          ) {
            event.stopPropagation();
            close();
          }
        }}
      >
        <ShakingTextField error={messages.length > 0}>
          <TextField
            id="schedule-timing"
            inputRef={inputRef}
            label="Schedule"
            required
            size="small"
            fullWidth
            multiline
            value={open ? (previewSummary ?? summary) : summary}
            placeholder="Select date and time"
            disabled={disabled}
            error={messages.length > 0}
            helperText={
              messages.length > 0 && (
                <Stack component="span" spacing={0.25}>
                  {messages.map((key) => (
                    <Box component="span" key={key}>
                      {errors[key]}
                    </Box>
                  ))}
                </Stack>
              )
            }
            slotProps={{
              inputLabel: { shrink: true },
              input: {
                readOnly: true,
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon={GlobalIcons.clock} width={20} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <Iconify
                      icon={GlobalIcons.expandMore}
                      width={20}
                      sx={{ transform: open ? 'rotate(180deg)' : 'none' }}
                    />
                  </InputAdornment>
                ),
                sx: {
                  cursor: disabled ? 'default' : 'pointer',
                  '& textarea': { cursor: 'inherit' },
                },
              },
              htmlInput: {
                'aria-haspopup': 'dialog',
                'aria-expanded': open,
                'aria-controls': open ? 'schedule-timing-popover' : undefined,
              },
            }}
            onClick={toggle}
            onKeyDown={(event) => {
              if (
                !disabled &&
                (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown')
              ) {
                event.preventDefault();
                if (event.key !== 'ArrowDown' || !open) toggle();
              }
            }}
          />
        </ShakingTextField>
        <Collapse in={open && !disabled} mountOnEnter unmountOnExit timeout="auto">
          <Paper variant="outlined" sx={{ mt: 1, borderRadius: 2, overflow: 'hidden' }}>
            <ScheduleEditor
              key={editorKey}
              {...props}
              onClose={close}
              onPreview={setPreviewSummary}
            />
          </Paper>
        </Collapse>
      </Box>
    </ClickAwayListener>
  );
}
