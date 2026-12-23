import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import AddEvent from '../addeventForm';
import { buildEventPayload } from './buildEventPayload';
import RecurringScheduleForm from './RecurringScheduleForm';
import { getEventInitialValues } from './getEventInitialValues';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, children }: any) => open && children,
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/components/editor', () => ({ Editor: () => null }));
vi.mock('src/components/custom-upload', () => ({ default: () => null }));
vi.mock('src/screens/hr/employee/employee-form-fields/InformationFields', () => ({
  SectionCard: ({ children }: any) => children,
}));
vi.mock('src/redux/calendar/events/eventApi', () => ({
  useUploadEventPosterMutation: () => [vi.fn()],
  useGetEventByIdQuery: vi.fn(),
  useCreateEventMutation: vi.fn(),
  useUpdateEventMutation: vi.fn(),
}));
const savedEvent = {
  id: 'existing',
  title: 'Briefing',
  eventType: { isMeeting: true },
  isRecurring: true,
  meetingDate: '2026-12-23',
  startTime: '09:00',
  endTime: '10:00',
  recurrenceJson: JSON.stringify({
    repeatFrequency: 'Weekly',
    customDays: ['Wednesday'],
    repeatUntil: '2027-01-28',
  }),
};
const retryEvent = vi.fn();
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, params }: any) => {
    if (type === 'mutation') return [vi.fn(), {}];
    if (params?.id === 'unavailable') return { isError: true, refetch: retryEvent };
    if (params?.id === 'pending') return { isFetching: true, data: savedEvent };
    return { data: params?.id ? savedEvent : { items: [] } };
  },
}));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: any) => children,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, onChange, value }: any) => label === 'Select Frequency *' &&
    <button type="button" onClick={() => onChange('Daily')}>{value}</button>,
}));
vi.mock('src/components/shaking-text-field', () => ({ default: ({ children }: any) => children }));
vi.mock('@mui/x-date-pickers', () => {
  const Picker = ({ label, value, onChange }: any) => (
    <input
      aria-label={label}
      value={value?.format('YYYY-MM-DD HH:mm') ?? ''}
      onChange={(e) => onChange(dayjs(e.target.value))}
    />
  );
  return { DatePicker: Picker, TimePicker: Picker, DateTimePicker: Picker };
});

it('hides a previous meeting while the selected meeting is loading', () => {
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AddEvent isEdit initialValues={{ id: 'pending' } as any} onClose={vi.fn()} />
    </ThemeProvider>
  );
  expect(screen.getByRole('status', { name: 'Loading event' })).toBeVisible();
  expect(screen.queryByTestId('calendar-event-submit-button')).not.toBeInTheDocument();
});

it('offers a retry instead of a blank create form when the saved event cannot load', () => {
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AddEvent isEdit initialValues={{ id: 'unavailable' } as any} onClose={vi.fn()} />
    </ThemeProvider>
  );
  expect(screen.queryByTestId('calendar-event-submit-button')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retryEvent).toHaveBeenCalledTimes(1);
});

it('preserves the written venue when editing a meeting', () => {
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AddEvent isEdit initialValues={savedEvent as any} onClose={vi.fn()} />
    </ThemeProvider>
  );
  const venue = screen.getByLabelText('Venue *');
  const address = 'सभा भवन, Block B-12 (IIT)';
  fireEvent.change(venue, { target: { value: address } });
  expect(venue).toHaveValue(address);
});

it('edits a saved weekly schedule and discards a cancelled frequency change', async () => {
  const currentYear = { id: 'year', startDate: '2026-04-01', endDate: '2027-03-31' };
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AddEvent isEdit initialValues={savedEvent as any} onClose={vi.fn()} />
    </ThemeProvider>,
    { preloadedState: { globalState: { currentYear } } }
  );
  fireEvent.click(screen.getByRole('button', { name: 'Weekly' }));
  const cancel = screen.getAllByRole('button', { name: 'Cancel' })[0];
  fireEvent.click(cancel);
  await waitFor(() => expect(screen.queryByLabelText('Start Date *')).toBeNull());
  expect(screen.getByRole('button', { name: 'Weekly' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Edit schedule' }));
  expect(screen.getByLabelText('Start Date *')).toHaveValue('2026-12-23 00:00');
});

it.each(['Weekly', 'Custom'])(
  'saves changed dates and clocks through the %s schedule dialog',
  async (repeatFrequency) => {
    const currentYear = { startDate: '2026-04-01', endDate: '2027-03-31' };
    const saved = {
      eventType: { name: 'Meeting', isMeeting: true },
      isRecurring: true,
      meetingDate: '2026-12-23',
      startTime: '09:00',
      endTime: '10:00',
      recurrenceJson: JSON.stringify({
        repeatFrequency,
        customInterval: 'weeks',
        customDays: ['Wednesday'],
        customIntervalCount: 2,
        repeatUntil: '2027-01-28',
      }),
    };
    const values = getEventInitialValues(saved as any, currentYear);
    const submit = vi.fn();
    renderWithProviders(
      <RecurringScheduleForm initialValues={values} onSubmit={submit} onClose={vi.fn()} />,
      { preloadedState: { globalState: { currentYear } } }
    );
    const date = screen.getByLabelText('Start Date *');
    const time = screen.getByLabelText('Start Time *');
    expect(date).toHaveValue('2026-12-23 00:00');
    expect(time).toHaveValue('2000-01-01 09:00');
    fireEvent.change(date, { target: { value: '2026-12-30 00:00' } });
    fireEvent.change(time, { target: { value: '2026-12-30 09:15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    const payload = buildEventPayload({ ...values, ...submit.mock.calls[0][0] }, 'year');
    expect(payload).toMatchObject({
      meetingDate: '2026-12-30',
      startTime: '09:15',
      endTime: '10:00',
    });
    expect(JSON.parse(payload.recurrenceJson)).toMatchObject({
      repeatFrequency,
      customDays: ['Wednesday'],
      customIntervalCount: 2,
      repeatUntil: '2027-01-28',
    });
  }
);
