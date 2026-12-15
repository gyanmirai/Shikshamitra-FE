import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';

import { it, vi, expect } from 'vitest';
import { GlobalIcons } from 'src/utils/icons';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import { assessmentResponse } from 'src/redux/student/admissions/assessment-test-fixture';

import { AssessmentApplicantTable } from './assessment-applicant-table';

vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => ({
    view: true,
    book: true,
    attendance: true,
    results: true,
    waive: true,
  }),
}));
vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

const row = (id: string, overrides: Partial<AssessmentRosterItem> = {}): AssessmentRosterItem => ({
  applicationId: `application-${id}`,
  applicationNumber: `APP-${id}`,
  applicantId: `applicant-${id}`,
  applicantName: id,
  stageInstanceId: `stage-${id}`,
  stageName: 'Assessment',
  applicationStatus: 1,
  stageStatus: 1,
  isActive: true,
  status: 'pending',
  queue: 'toBook',
  assessment: assessmentResponse,
  ...overrides,
});

const renderTable = (
  items: AssessmentRosterItem[],
  onSelectionChange = vi.fn(),
  selectedIds: ReadonlySet<string> = new Set(),
  onDetails = vi.fn()
) =>
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentApplicantTable
        items={items}
        selectedIds={selectedIds}
        onSelectionChange={onSelectionChange}
        canAdvance
        onAction={vi.fn()}
        onDetails={onDetails}
      />
    </ThemeProvider>
  );

it('merges the outcome into Status and shows waived attendance as not required', () => {
  renderTable([
    row('Waived student', {
      status: 'complete',
      queue: 'completed',
      isActive: false,
      assessment: {
        ...assessmentResponse,
        attempts: [
          {
            id: 'waived',
            createdAt: '2026-10-28T09:00:00Z',
            attemptNumber: 1,
            attendance: 'pending',
            status: 'completed',
            outcome: 'waived',
            concurrencyStamp: 'stamp',
          },
        ],
      },
    }),
  ]);
  expect(screen.queryByRole('columnheader', { name: /^Result\b/ })).not.toBeInTheDocument();
  const student = within(
    screen.getByRole('row', { name: 'Assessment Details For Waived student' })
  );
  expect(student.getByText('Not Required')).toBeInTheDocument();
  expect(student.getByText('Waived')).toBeInTheDocument();
  expect(student.queryByText('Pending')).not.toBeInTheDocument();
  expect(student.queryByText('Complete')).not.toBeInTheDocument();
});

it('places Status before the final Actions column and opens read-only details from its button', () => {
  const onDetails = vi.fn();
  renderTable(
    [row('History action', { isActive: false, queue: 'completed' })],
    vi.fn(),
    new Set(),
    onDetails
  );
  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent?.trim());
  expect(headers.slice(-2)).toEqual(['Status', 'Actions']);
  expect(screen.queryByRole('columnheader', { name: /^Next Action\b/ })).not.toBeInTheDocument();
  const viewDetails = screen.getByRole('button', { name: 'View details for History action' });
  expect(viewDetails.querySelector('[data-icon]')).toHaveAttribute('data-icon', GlobalIcons.eye);
  fireEvent.click(viewDetails);
  expect(onDetails).toHaveBeenCalledOnce();
});

it.each([
  { slotName: undefined, label: 'Entrance Exam for admission' },
  {
    slotName: 'School exam · Entrance Exam for admission · 02 Nov 2026',
    label: 'School exam · Entrance Exam for admission · 02 Nov 2026',
  },
])('opens the selected historical session with its display label $label', ({ slotName, label }) => {
  const onOpenSlot = vi.fn();
  const onDetails = vi.fn();
  const attempt = {
    id: 'attempt-1',
    createdAt: '2026-11-01T09:00:00Z',
    attemptNumber: 1,
    attendance: 'present' as const,
    status: 'completed' as const,
    outcome: 'passed' as const,
    concurrencyStamp: 'stamp',
    sessionName: 'School exam · Entrance Exam for admission · 02 Nov 2026',
    slotName,
    sessionId: 'old-session',
  };
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentApplicantTable
        items={[
          row('Historical student', {
            isActive: false,
            assessment: {
              ...assessmentResponse,
              attempts: [
                attempt,
                { ...attempt, id: 'attempt-2', attemptNumber: 2, sessionId: 'new-session', sessionName: 'Later slot' },
              ],
            },
          }),
        ]}
        selectedSessionId="old-session"
        canAdvance
        onAction={vi.fn()}
        onDetails={onDetails}
        onOpenSlot={onOpenSlot}
      />
    </ThemeProvider>
  );
  const slot = screen.getByRole('button', { name: label });
  fireEvent.click(slot);
  expect(onOpenSlot).toHaveBeenCalledExactlyOnceWith('old-session');
  expect(onDetails).not.toHaveBeenCalled();
});

it('names the column visibility toggle without duplicating the select-all checkbox', () => {
  renderTable([row('Student')]);
  expect(screen.getByRole('checkbox', { name: 'Select Applicants on This Page' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  expect(screen.getByRole('checkbox', { name: 'Row Selection' })).toBeChecked();
  expect(screen.queryByRole('checkbox', { name: 'Select Applicants on This Page' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Search columns' }), {
    target: { value: 'row selection' },
  });
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
});

it('exposes real scalar filters while leaving combined identity and next-action controls unfilterable', async () => {
  const onServerFilter = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentApplicantTable
        items={[row('Sam')]}
        canAdvance
        onAction={vi.fn()}
        onDetails={vi.fn()}
        onServerFilter={onServerFilter}
      />
    </ThemeProvider>
  );
  expect(screen.queryByRole('button', { name: 'Filter Student Name' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Filter Next Action' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Filter Attendance' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Attendance *' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Absent' }));
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(onServerFilter).toHaveBeenCalledWith([
      expect.objectContaining({
        column: 'attendance',
        type: 'equals',
        value: 'absent',
        valueType: 'enum',
      }),
    ])
  );
});

it('selects an active row without opening details and supports select-all for eligible rows only', () => {
  const pending = row('Pending student');
  const ready = row('Ready student', {
    status: 'complete',
    queue: 'ready',
    assessment: { ...assessmentResponse, canComplete: true },
  });
  const history = row('History student', {
    isActive: false,
    status: 'complete',
    queue: 'completed',
  });
  const onSelection = vi.fn();
  const onDetails = vi.fn();
  renderTable([pending, ready, history], onSelection, new Set(), onDetails);

  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Pending student' }));
  expect(onSelection).toHaveBeenLastCalledWith([expect.objectContaining(pending)], true);
  expect(onDetails).not.toHaveBeenCalled();
  expect(screen.getByRole('checkbox', { name: 'Select Ready student' })).toBeEnabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Applicants on This Page' }));
  expect(onSelection).toHaveBeenLastCalledWith([pending, ready], true);
  expect(screen.getByRole('checkbox', { name: 'Select History student' })).toBeDisabled();
});

it('shows partial selection and lets select-all clear the eligible rows', () => {
  const first = row('First');
  const second = row('Second');
  const onSelection = vi.fn();
  const view = renderTable([first, second], onSelection, new Set([first.stageInstanceId]));
  expect(screen.getByRole('checkbox', { name: 'Select First' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Select Applicants on This Page' })).toHaveAttribute(
    'data-indeterminate',
    'true'
  );
  view.unmount();
  renderTable(
    [first, second],
    onSelection,
    new Set([first.stageInstanceId, second.stageInstanceId])
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Applicants on This Page' }));
  expect(onSelection).toHaveBeenLastCalledWith([first, second], false);
});

it('keeps inactive and unmanaged assessment rows unavailable and explains why', async () => {
  const onDetails = vi.fn();
  renderTable(
    [
      row('History', { isActive: false }),
      row('Unmanaged', { assessment: { ...assessmentResponse, policy: null } }),
    ],
    vi.fn(),
    new Set(),
    onDetails
  );
  expect(screen.getByRole('checkbox', { name: 'Select Applicants on This Page' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: 'Select History' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: 'Select Unmanaged' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: 'Select History' })).toHaveAttribute(
    'aria-description',
    'This assessment stage is no longer active. Open the student row to view its history.'
  );
  expect(screen.getByRole('checkbox', { name: 'Select Unmanaged' })).toHaveAttribute(
    'aria-description',
    'Managed assessment is not configured for this stage.'
  );
  expect(screen.getByRole('checkbox', { name: 'Select Applicants on This Page' })).toHaveAttribute(
    'aria-description',
    'No active managed assessments on this page. Open a student row to view assessment details.'
  );
  const help = screen.getByLabelText('Why Selection Is Unavailable For History');
  expect(help).toHaveAttribute('tabindex', '0');
  expect(help).not.toHaveAttribute('title');
  fireEvent.mouseOver(help);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'This assessment stage is no longer active.'
  );
  fireEvent.click(help);
  expect(onDetails).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('row', { name: 'Assessment Details For History' }));
  expect(onDetails).toHaveBeenCalledOnce();
});
