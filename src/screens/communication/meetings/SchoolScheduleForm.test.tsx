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

vi.mock('../hooks/use-communication-year-guard', () => ({
  useCommunicationYearGuard: () => null,
}));

const theme = createTheme(defaultSettings);
let emailEnabled = false;

afterEach(() => {
  emailEnabled = false;
});

const renderForm = () =>
  render(
    <Provider store={configureStore({ reducer: { confirmPopup } })}>
      <ThemeProvider theme={theme}>
        <LocalizationProvider>
          <SchoolScheduleForm
            yearId="year-id"
            dateRange={{ minDate: '2026-04-01', maxDate: '2027-03-31' }}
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
    const meetingType = screen.getByRole('combobox', { name: /^Meeting type/ });
    fireEvent.mouseDown(meetingType);
    fireEvent.click(await screen.findByRole('option', { name: 'Staff activity' }));
    expect(meetingType).toHaveTextContent('Staff activity');
    expect(
      await screen.findByRole('textbox', { name: 'Description and agenda' })
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Auto Group' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Custom Group' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Recurring' }));
    await pick(/^Repeat frequency/, 'Custom');
    expect(await screen.findByRole('dialog', { name: 'Repeat Settings' })).toBeInTheDocument();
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
    expect(
      screen.queryByLabelText(/Co-organizers|Find people|Time zone|Response|Show as|Reminders/)
    ).not.toBeInTheDocument();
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
    fireEvent.click(screen.getByRole('button', { name: 'Recurring' }));
    await pick(/^Repeat frequency/, frequency);
    const dialog = within(await screen.findByRole('dialog', { name: 'Repeat Settings' }));
    expect(Boolean(dialog.queryByLabelText(/Repeat every/))).toBe(interval);
    expect(Boolean(dialog.queryByRole('button', { name: 'Monday' }))).toBe(days);
    if (frequency === 'Monthly' || frequency === 'Yearly')
      expect(dialog.getByRole('radio', { name: 'On the start date' })).toBeInTheDocument();
  });

  it('shows required errors together and clears recipient and title errors when corrected', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Meeting' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Auto Group' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review & schedule' }));
    [
      'Enter a title.',
      'Choose at least one recipient type.',
      'Choose a meeting date.',
      'Choose a start time.',
      'Choose an end time.',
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
