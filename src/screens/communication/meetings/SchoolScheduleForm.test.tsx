import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import SchoolScheduleForm from './SchoolScheduleForm';

vi.mock('src/redux/communication/schoolScheduleApi', () => ({
  useGetScheduleCategoriesQuery: () => ({
    currentData: [{ id: 'category', name: 'Staff activity' }],
  }),
  useGetSchoolScheduleRoomsQuery: () => ({}),
  useGetSchoolScheduleStaffQuery: () => ({}),
  useSuggestSchoolScheduleMutation: () => [vi.fn(), {}],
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
vi.mock('src/redux/communication/setting/notificationChannelSettingsApi', () => ({
  useGetNotificationChannelOptionsQuery: () => ({
    currentData: [
      { id: '1', label: 'SMS' },
      { id: '3', label: 'In-App' },
    ],
  }),
}));

describe('Meeting and event form', () => {
  it.each(['Meeting', 'Event'])('offers the saved notification channels for %s', async (kind) => {
    render(<SchoolScheduleForm yearId="year-id" onClose={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /^Type/ }));
    fireEvent.click(await screen.findByRole('option', { name: kind }));
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Notification channels' }), {
      key: 'ArrowDown',
    });

    expect(await screen.findByRole('option', { name: 'SMS' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'In-App' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'WhatsApp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Email' })).not.toBeInTheDocument();
  });

  it('starts with Type and opens the shared audience and recurrence after choosing Meeting', async () => {
    render(<SchoolScheduleForm yearId="year-id" onClose={vi.fn()} onSaved={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: /^Type/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Repeat' })).not.toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /^Type/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Meeting' }));
    expect(screen.getByLabelText('Agenda')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Auto Group' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Custom Group' })).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Repeat' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Custom' }));
    expect(screen.getByLabelText('Repeat every')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Repeat ends' })).toBeInTheDocument();
  });

  it('shows the programme and event registration fields for Event', async () => {
    render(<SchoolScheduleForm yearId="year-id" onClose={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /^Type/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Event' }));
    expect(screen.getByLabelText('Programme and arrival information')).toBeInTheDocument();
    expect(screen.queryByLabelText('Agenda')).not.toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Response' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Registration' }));
    expect(screen.getByLabelText('Capacity per occurrence')).toBeInTheDocument();
    expect(screen.queryByLabelText('Maximum guests per invitee')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Collect guest count' }));
    expect(screen.getByLabelText('Maximum guests per invitee')).toBeInTheDocument();
  });
});
import '@testing-library/jest-dom/vitest';
