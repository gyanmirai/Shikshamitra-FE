'use client';

import type { Frequency, RepeatRule } from 'src/redux/communication/schoolScheduleApi';

import {
  Stack,
  Checkbox,
  MenuItem,
  TextField,
  FormLabel,
  FormGroup,
  FormControlLabel,
} from '@mui/material';

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const presets = {
  Daily: 'Daily',
  Weekdays: 'Every weekday (Mon–Fri)',
  Weekly: 'Weekly',
  Monthly: 'Monthly',
  Yearly: 'Yearly',
};

export function defaultRepeat(frequency: Frequency, date?: string): RepeatRule {
  const start = date ? new Date(`${date.slice(0, 10)}T12:00:00Z`) : new Date();
  const day = start.getUTCDay() || 0;
  return {
    frequency,
    interval: 1,
    days: [day],
    monthPattern: 'Date',
    ordinal: 1,
    weekday: day,
    endMode: 'OnDate',
  };
}

export function suggestStartDay(repeat: RepeatRule, date?: string) {
  if (!date || (repeat.frequency !== 'Weekly' && repeat.frequency !== 'Weekdays')) return undefined;
  const start = new Date(`${date.slice(0, 10)}T12:00:00Z`);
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

export function ScheduleRepeatFields({
  value,
  mode,
  date,
  onChange,
}: {
  value: RepeatRule | null;
  mode: string;
  date?: string;
  onChange: (rule: RepeatRule | null, mode?: string) => void;
}) {
  const update = (change: Partial<RepeatRule>) => value && onChange({ ...value, ...change });
  return (
    <Stack spacing={2}>
      <TextField
        select
        size="small"
        label="Repeat"
        value={mode}
        onChange={(event) => {
          const next = event.target.value;
          onChange(
            next === 'None'
              ? null
              : next === 'Custom'
                ? (value ?? defaultRepeat('Weekly', date))
                : defaultRepeat(next as Frequency, date),
            next
          );
        }}
      >
        <MenuItem value="None">Does not repeat</MenuItem>
        {Object.entries(presets).map(([key, label]) => (
          <MenuItem key={key} value={key}>
            {label}
          </MenuItem>
        ))}
        <MenuItem value="Custom">Custom</MenuItem>
      </TextField>
      {value && (
        <>
          {mode === 'Custom' && (
            <>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  type="number"
                  label="Repeat every"
                  size="small"
                  value={value.interval || ''}
                  slotProps={{ htmlInput: { min: 1, max: 99 } }}
                  onChange={(event) => update({ interval: Number(event.target.value) })}
                />
                <TextField
                  select
                  label="Frequency"
                  size="small"
                  value={value.frequency}
                  onChange={(event) => update({ frequency: event.target.value as Frequency })}
                >
                  {Object.entries(presets).map(([key, label]) => (
                    <MenuItem key={key} value={key}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
              {value.frequency === 'Weekly' && (
                <>
                  <FormLabel>Repeat on</FormLabel>
                  <FormGroup row>
                    {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                      <FormControlLabel
                        key={day}
                        label={weekdays[day]}
                        control={
                          <Checkbox
                            size="small"
                            checked={value.days.includes(day)}
                            onChange={(_, checked) =>
                              update({
                                days: checked
                                  ? [...value.days, day]
                                  : value.days.filter((item) => item !== day),
                              })
                            }
                          />
                        }
                      />
                    ))}
                  </FormGroup>
                </>
              )}
              {(value.frequency === 'Monthly' || value.frequency === 'Yearly') && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    select
                    label="Repeat on"
                    size="small"
                    value={value.monthPattern}
                    onChange={(event) =>
                      update({ monthPattern: event.target.value as RepeatRule['monthPattern'] })
                    }
                  >
                    <MenuItem value="Date">Day of the start date</MenuItem>
                    <MenuItem value="LastDay">Last day of the month</MenuItem>
                    <MenuItem value="Weekday">Specific weekday</MenuItem>
                  </TextField>
                  {value.monthPattern === 'Weekday' && (
                    <>
                      <TextField
                        select
                        label="Week of month"
                        size="small"
                        value={value.ordinal}
                        onChange={(event) => update({ ordinal: Number(event.target.value) })}
                      >
                        {['First', 'Second', 'Third', 'Fourth', 'Last'].map((label, index) => (
                          <MenuItem key={label} value={index === 4 ? -1 : index + 1}>
                            {label}
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        select
                        label="Weekday"
                        size="small"
                        value={value.weekday}
                        onChange={(event) => update({ weekday: Number(event.target.value) })}
                      >
                        {weekdays.map((label, index) => (
                          <MenuItem key={label} value={index}>
                            {label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </>
                  )}
                </Stack>
              )}
            </>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              select
              label="Repeat ends"
              size="small"
              value={value.endMode}
              onChange={(event) => update({ endMode: event.target.value as RepeatRule['endMode'] })}
            >
              <MenuItem value="OnDate">On a date</MenuItem>
              <MenuItem value="After">After a number of occurrences</MenuItem>
              <MenuItem value="Never">No end date</MenuItem>
            </TextField>
            {value.endMode === 'OnDate' && (
              <TextField
                label="Last date"
                type="date"
                size="small"
                value={value.until?.slice(0, 10) ?? ''}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: date?.slice(0, 10) } }}
                onChange={(event) => update({ until: event.target.value || undefined })}
              />
            )}
            {value.endMode === 'After' && (
              <TextField
                label="Occurrences"
                type="number"
                size="small"
                value={value.count ?? ''}
                slotProps={{ htmlInput: { min: 1, max: 400 } }}
                onChange={(event) => update({ count: Number(event.target.value) })}
              />
            )}
          </Stack>
        </>
      )}
    </Stack>
  );
}
