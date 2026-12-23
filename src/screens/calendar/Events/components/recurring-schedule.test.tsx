import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { buildEventPayload } from './buildEventPayload';
import RecurringScheduleForm from './RecurringScheduleForm';
import { getEventInitialValues } from './getEventInitialValues';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('@mui/x-date-pickers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mui/x-date-pickers')>()),
  TimePicker: () => null,
  DatePicker: ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: Dayjs;
    onChange: (date: Dayjs) => void;
  }) => (
    <button type="button" aria-label={label} onClick={() => onChange(dayjs('2027-01-07'))}>
      {value.format('YYYY-MM-DD')}
    </button>
  ),
}));

it('edits the start of a series independently of the ordinary event date', async () => {
  const year = { id: 'year', startDate: '2026-04-01', endDate: '2027-03-31' };
  const initial = {
    ...getEventInitialValues(null, year),
    isMeeting: true,
    isRecurring: true,
    meetingDate: dayjs('2026-12-23'),
    startTime: dayjs('2026-12-23T10:00'),
    endTime: dayjs('2026-12-23T11:00'),
    repeatFrequency: 'Daily',
    repeatUntil: dayjs('2027-01-28'),
  };
  const saved = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <RecurringScheduleForm
        initialValues={initial}
        onClose={vi.fn()}
        onSubmit={(values) => saved(buildEventPayload({ ...initial, ...values }, year.id))}
      />
    </ThemeProvider>
  );
  const start = screen.getByRole('button', { name: /Start Date/ });
  const previous = start.textContent;
  fireEvent.click(start);
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(saved.mock.calls[0][0].meetingDate).toBe('2027-01-07');
  expect(previous).toBe('2026-12-23');
});
