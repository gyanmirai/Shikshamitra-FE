import { Provider } from 'react-redux';
import '@testing-library/jest-dom/vitest';
import { it, vi, expect, describe, afterEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { LocalizationProvider } from 'src/components/Localization-provider/localization-provider';

import SchoolScheduleForm from './SchoolScheduleForm';
import ScheduleDateField from './ScheduleDateField';
import { defaultRepeat, formatRepeatDescription } from './ScheduleRepeatFields';

vi.mock('../hooks/use-communication-year-guard', () => ({
  useCommunicationYearGuard: () => null,
}));

const theme = createTheme(defaultSettings);
let emailEnabled = false;

afterEach(() => {
  emailEnabled = false;
});

const renderForm = (calendarDate?: string) =>
  render(
    <Provider store={configureStore({ reducer: { confirmPopup } })}>
      <ThemeProvider theme={theme}>
        <LocalizationProvider>
          <SchoolScheduleForm
            yearId="year-id"
            dateRange={{ minDate: '2026-04-01', maxDate: '2027-03-31' }}
            calendarDate={calendarDate}
            onClose={vi.fn()}
            onSaved={vi.fn()}
          />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );

async function pick(label: string | RegExp, option: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

vi.mock('src/redux/communication/schoolScheduleApi', () => ({
  useGetScheduleCategoriesQuery: (args: { kind?: string }) => ({
    currentData: args.kind
      ? [
          { id: 'category', name: 'Staff activity', isDefault: false },
          { id: `${args.kind}-default`, name: `Default ${args.kind} category`, isDefault: true },
        ]
      : undefined,
  }),
  useGetSchoolScheduleRoomsQuery: () => ({}),
  useGetSchoolScheduleStaffQuery: () => ({}),
  usePreviewSchoolScheduleMutation: () => [vi.fn(), {}],
  useSaveSchoolScheduleMutation: () => [vi.fn(), {}],
  useUploadScheduleAttachmentMutation: () => [vi.fn(), {}],
  useDownloadScheduleAttachmentMutation: () => [vi.fn(), {}],
}));
vi.mock('src/redux/communication/academic-audience-api', () => ({
  useGetCommunicationStudentAudienceQuery: () => ({}),
  useGetCommunicationGroupAudienceQuery: () => ({}),
}));
vi.mock('src/redux/board/boardApi', () => ({ useGetAcademicHierarchyQuery: () => ({}) }));
vi.mock('src/redux/role/roleApi', () => ({ useGetRolesQuery: () => ({ data: [] }) }));
vi.mock('src/redux/communication/setting/notificationChannelSettingsApi', () => ({
  useGetNotificationChannelOptionsQuery: () => ({
    currentData: [
      { id: '1', label: 'SMS' },
      { id: '3', label: 'In-App' },
      ...(emailEnabled ? [{ id: '2', label: 'Email' }] : []),
    ],
  }),
}));

describe('Meeting and event form', () => {
  it('formats the recurrence summary with the meeting date and 12-hour times', () => {
    const date = '2026-12-30';
    const repeat = defaultRepeat('Yearly', date);

    expect(formatRepeatDescription(repeat, date, '05:00', '06:00')).toBe(
      'Repeats every year on 30 December, 5:00 AM to 6:00 AM, from Wed, 30/12/2026 until the end of the academic year.'
    );
    expect(formatRepeatDescription(repeat, date, '00:00', '12:00')).toContain(
      '12:00 AM to 12:00 PM'
    );
    expect(formatRepeatDescription(null, date, '05:00', '06:00')).toBeUndefined();
  });

  it('shows the meridiem in a meeting time field and its clock picker', async () => {
    render(
      <ThemeProvider theme={theme}>
        <LocalizationProvider>
          <ScheduleDateField
            label="Start time"
            timeOnly
            value="17:00"
            range={{ minDate: '2026-04-01', maxDate: '2027-03-31' }}
            onChange={vi.fn()}
          />
        </LocalizationProvider>
      </ThemeProvider>
    );
    expect(screen.getByRole('spinbutton', { name: /meridiem/i })).toHaveTextContent('PM');
    fireEvent.click(screen.getByRole('button', { name: /choose time/i }));
    expect(await screen.findByRole('button', { name: 'AM' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'PM' })).toBeVisible();
  });

  it.each(['Meeting', 'Event'])('allows Email to be selected for %s when enabled', async (kind) => {
    emailEnabled = true;
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: kind }));
    const email = screen.getByRole('checkbox', { name: 'Email' });

    fireEvent.click(email);

    expect(email).toBeChecked();
    expect(screen.getByText('Email subject')).toBeVisible();
    fireEvent.click(screen.getByRole('checkbox', { name: 'In-App' }));
    expect(screen.getByRole('tab', { name: 'In-App' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Email' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'In-App' }));
    expect(screen.getByText('Notification title', { selector: 'label' })).toBeVisible();
  });

  it.each(['Meeting', 'Event'])('offers the saved notification channels for %s', async (kind) => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: kind }));
    expect(screen.getByRole('combobox', { name: new RegExp(`^${kind} type`) })).toHaveTextContent(
      `Default ${kind} category`
    );
    expect(screen.getByRole('checkbox', { name: 'SMS' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'In-App' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).at(-1)).toHaveTextContent('Channels');
    expect(screen.queryByRole('checkbox', { name: 'WhatsApp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Email' })).not.toBeInTheDocument();
  });

  it('starts with Type and opens the shared audience and recurrence after choosing Meeting', async () => {
    renderForm();
    expect(screen.getByRole('radiogroup', { name: /^Type/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Repeat' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Meeting' }));
    expect((screen.getByLabelText(/^Schedule/) as HTMLTextAreaElement).value).toMatch(
      /\d{2}\/\d{2}\/\d{4}.*(?:AM|PM).*–.*(?:AM|PM)/
    );
    const meetingType = screen.getByRole('combobox', { name: /^Meeting type/ });
    fireEvent.mouseDown(meetingType);
    fireEvent.click(await screen.findByRole('option', { name: 'Staff activity' }));
    expect(meetingType).toHaveTextContent('Staff activity');
    expect(
      await screen.findByRole('textbox', { name: 'Description and agenda' })
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Auto Group' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Custom Group' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/^Schedule/));
    fireEvent.click(screen.getByRole('button', { name: 'Recurring' }));
    await pick(/^Repeat(?! ends)/, 'Custom');
    expect(await screen.findByRole('dialog', { name: 'Edit schedule' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Repeat every/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Monday' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /^Repeat ends/ })).toBeInTheDocument();
  });

  it('uses the same audience and shows a single event message editor', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Event' }));
    expect(
      await screen.findByRole('textbox', { name: 'Description and programme' })
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Auto Group' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Custom Group' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^Venue/ })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/^Schedule/));
    const schedule = within(await screen.findByRole('dialog', { name: 'Edit schedule' }));
    expect(schedule.getByText('Start date and time', { selector: 'label' })).toBeVisible();
    expect(schedule.getByText('End date and time', { selector: 'label' })).toBeVisible();
    expect(schedule.queryByRole('combobox', { name: 'Repeat' })).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Co-organizers|Find people|Time zone|Response|Show as|Reminders/)
    ).not.toBeInTheDocument();
  });

  it('shows the schedule summary inside the field and applies recurrence only when confirmed', async () => {
    renderForm('2027-03-30');
    fireEvent.click(screen.getByRole('radio', { name: 'Meeting' }));
    const schedule = screen.getByLabelText(/^Schedule/);
    expect((schedule as HTMLTextAreaElement).value).toContain('30/03/2027');
    expect(screen.queryByText('Start time')).not.toBeInTheDocument();

    fireEvent.click(schedule);
    const dialog = await screen.findByRole('dialog', { name: 'Edit schedule' });
    expect(within(dialog).getByText('Meeting date', { selector: 'label' })).toBeVisible();
    const endTime = within(dialog).getByText('End time', { selector: 'label' });
    const recurringButton = within(dialog).getByRole('button', { name: 'Recurring' });
    expect(
      endTime.compareDocumentPosition(recurringButton) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeVisible();
    expect(
      within(dialog).queryByRole('combobox', { name: /^Repeat frequency/ })
    ).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Recurring' }));
    expect((schedule as HTMLTextAreaElement).value).toContain('Repeats every week');
    // Opening the select on mouse-down can retarget the trailing click to its portal.
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: /^Repeat frequency/ }));
    const daily = await screen.findByRole('option', { name: 'Daily' });
    fireEvent.mouseUp(document.body);
    fireEvent.click(document.body);
    expect(schedule).toHaveAttribute('aria-expanded', 'true');
    fireEvent.mouseDown(daily);
    fireEvent.mouseUp(daily);
    fireEvent.click(daily);
    expect(schedule).toHaveAttribute('aria-expanded', 'true');
    expect((schedule as HTMLTextAreaElement).value).toContain('Repeats every day');
    await pick(/^Repeat(?! ends)/, 'Weekly');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Apply' }));
    await waitFor(() =>
      expect((schedule as HTMLTextAreaElement).value).toContain('Repeats every week')
    );

    fireEvent.click(schedule);
    fireEvent.click(screen.getByRole('button', { name: 'Recurring' }));
    expect((schedule as HTMLTextAreaElement).value).not.toContain('Repeats every week');
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Edit schedule' })).getByRole('button', {
        name: 'Cancel',
      })
    );
    expect((schedule as HTMLTextAreaElement).value).toContain('Repeats every week');
  });

  it.each([
    ['Daily', true, false],
    ['Every weekday (Mon–Fri)', false, false],
    ['Weekly', true, true],
    ['Monthly', true, false],
    ['Yearly', false, false],
  ])('shows the fields that apply to %s', async (frequency, interval, days) => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Meeting' }));
    fireEvent.click(screen.getByLabelText(/^Schedule/));
    fireEvent.click(screen.getByRole('button', { name: 'Recurring' }));
    await pick(/^Repeat(?! ends)/, frequency);
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit schedule' }));
    expect(Boolean(dialog.queryByLabelText(/Repeat every/))).toBe(interval);
    expect(Boolean(dialog.queryByRole('button', { name: 'Monday' }))).toBe(days);
    if (frequency === 'Monthly' || frequency === 'Yearly')
      expect(
        dialog.getByRole('radio', { name: /On (the start date|day \d+|\d+ [A-Za-z]+)/ })
      ).toBeInTheDocument();
  });

  it('shows required errors together and clears recipient and title errors when corrected', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Meeting' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Auto Group' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review & schedule' }));
    [
      'Enter a title.',
      'Choose at least one recipient type.',
      'Enter a venue.',
      'Select at least one delivery channel.',
    ].forEach((text) => {
      expect(screen.getByText(text)).toBeVisible();
    });
    expect(screen.queryByText('Select at least one recipient type.')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: /^Title/ }), {
      target: { value: 'Staff check-in' },
    });
    fireEvent.keyDown(screen.getByRole('combobox', { name: /^Recipients/ }), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: 'Staff' }));
    await waitFor(() => {
      expect(screen.queryByText('Enter a title.')).not.toBeInTheDocument();
      expect(screen.queryByText('Choose at least one recipient type.')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Enter a venue.')).toBeVisible();
    fireEvent.click(screen.getByRole('checkbox', { name: 'In-App' }));
    await waitFor(() =>
      expect(screen.queryByText('Select at least one delivery channel.')).not.toBeInTheDocument()
    );
  });
});
