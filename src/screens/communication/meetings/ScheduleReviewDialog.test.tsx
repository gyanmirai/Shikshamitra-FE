import type { ScheduleInput, SchedulePreview } from 'src/redux/communication/schoolScheduleApi';

import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings';
import { render, screen, within, fireEvent } from '@testing-library/react';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';

import ScheduleReviewDialog from './ScheduleReviewDialog';

it('reviews schedule details in form order and expands the bounded occurrence list on demand', () => {
  const form: ScheduleInput = {
    id: 'schedule',
    academicYearId: 'year',
    kind: 'Meeting',
    title: 'Parent meeting',
    category: 'parent',
    audienceMode: 'CustomGroup',
    groupIds: ['group'],
    people: [],
    coOrganizerIds: [],
    optionalGroup: false,
    startLocal: '2026-12-18T21:00',
    endLocal: '2026-12-18T22:00',
    timeZone: 'Asia/Kolkata',
    allDay: false,
    repeat: {
      frequency: 'Daily',
      interval: 1,
      days: [],
      monthPattern: 'Date',
      ordinal: 1,
      weekday: 1,
      endMode: 'AcademicYear',
    },
    locationMode: 'InPerson',
    venue: 'School hall',
    joinLink: '',
    description: '<ul><li>Discuss results</li></ul>',
    agenda: '',
    programme: '',
    responseMode: 'CalendarOnly',
    collectGuests: false,
    showAs: 'Busy',
    private: false,
    reminders: [],
    channels: [3, 2],
    attachments: [{ id: 'file', name: 'Agenda.pdf', contentType: 'application/pdf', size: 1024 }],
  };
  const preview: SchedulePreview = {
    recipients: 27,
    required: 27,
    optional: 0,
    audienceVersion: 'reviewed',
    occurrenceCount: 165,
    warnings: [
      'Some invitees have no linked account for their in-app calendar.',
      'A reminder is outside the academic year.',
    ],
    conflicts: [],
    email: { reachable: 25, missingEmail: 2 },
    dates: Array.from({ length: 40 }, (_, i) => {
      const start = new Date(Date.UTC(2026, 11, 18 + i, 15, 30));
      return {
        key: start.toISOString().slice(0, 10),
        start: start.toISOString(),
        end: new Date(start.getTime() + 3_600_000).toISOString(),
      };
    }),
  };

  render(
    <Provider store={configureStore({ reducer: { confirmPopup } })}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <ScheduleReviewDialog
          form={form}
          preview={preview}
          categoryName="Parent meeting type"
          scheduled={false}
          saving={false}
          onClose={vi.fn()}
          onConfirm={vi.fn()}
        />
      </ThemeProvider>
    </Provider>
  );

  const dialog = screen.getByRole('dialog', { name: 'Review Schedule' });
  expect(
    Array.from(dialog.querySelectorAll('section h2'), (heading) => heading.textContent)
  ).toEqual(['Basic Information', 'Audience', 'Date and Time', 'Message', 'Location', 'Channels']);
  const basicSection = within(dialog)
    .getByRole('heading', { name: 'Basic Information' })
    .closest('section')!;
  expect(within(basicSection).getByText('Parent meeting')).toBeVisible();
  expect(
    within(basicSection)
      .getAllByText(/^(Type|Title|Meeting type)$/)
      .map((field) => field.textContent)
  ).toEqual(['Type', 'Title', 'Meeting type']);
  const messageSection = within(dialog)
    .getByRole('heading', { name: 'Message' })
    .closest('section')!;
  expect(within(messageSection).getByText('Discuss results')).toBeVisible();
  expect(within(messageSection).getByText('Agenda.pdf')).toBeVisible();
  expect(
    within(dialog).queryByText('Some invitees have no linked account for their in-app calendar.')
  ).not.toBeInTheDocument();
  expect(within(dialog).queryByText(/Email can reach/)).not.toBeInTheDocument();
  expect(within(dialog).getByText('A reminder is outside the academic year.')).toBeVisible();
  const table = within(dialog).getByRole('table', { name: 'Occurrence dates and times' });
  expect(within(table).getAllByRole('row')).toHaveLength(6);
  expect(within(dialog).getByText(/Repeats every day/)).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Show all 40 listed dates' }));
  expect(within(table).getAllByRole('row')).toHaveLength(41);
  expect(within(dialog).getByText('Showing the first 40 of 165 occurrences.')).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Show fewer dates' }));
  expect(within(table).getAllByRole('row')).toHaveLength(6);
  expect(within(dialog).getByRole('button', { name: 'Schedule' })).toBeEnabled();
});
