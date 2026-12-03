import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';

import { vi, it, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, within } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import StudentRecordChanges from './student-record-changes';

const state = vi.hoisted(() => ({
  search: '',
  snapshot: vi.fn(),
  list: vi.fn(),
  detail: undefined as RecordChange | undefined,
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(state.search),
  usePathname: () => '/student/records/changes',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.ComponentProps<'a'>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock('react-redux', () => ({
  useSelector: (select: (value: unknown) => unknown) =>
    select({
      auth: {
        permissions: ['Students.Records.Changes.Add', 'Students.Records.StudentList.View'].map(
          (name) => ({ name, isGranted: true })
        ),
      },
      confirmPopup: { isChanges: false },
    }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action }: { action: React.ReactNode }) => <div>{action}</div>,
}));
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, options }: { label: string; options: { value: string; label: string }[] }) => (
    <select aria-label={label}>
      {options.map((option) => (
        <option value={option.value} key={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('src/redux/student/records/student-record-changes-api', () => ({
  useGetStudentRecordChangesQuery: (...args: unknown[]) => {
    state.list(...args);
    return { currentData: { items: [], totalCount: 0 } };
  },
  useGetStudentRecordChangeQuery: () => ({ currentData: state.detail }),
  useGetStudentRecordSnapshotQuery: (...args: unknown[]) => {
    state.snapshot(...args);
    return {};
  },
  useDecideStudentRecordChangeMutation: () => [vi.fn(), {}],
}));
vi.mock('src/redux/student/records/student-record-details-api', () => ({
  useGetStudentRecordDetailsQuery: () => ({}),
}));
vi.mock('src/redux/student/records/student-records-api', () => ({
  useGetStudentRecordsDirectoryQuery: () => ({}),
  useGetStudentRecordsDirectoryOptionsQuery: () => ({}),
}));
vi.mock('./student-record-change-diff', () => ({ useProfileChangeDiff: () => ({ rows: [] }) }));
vi.mock('./record-change-form', () => ({ default: () => <div>Record editor</div> }));
vi.mock('./records-student-picker', () => ({ default: () => null }));
vi.mock('./student-duplicate-reviews', () => ({ default: () => null }));

function renderChanges() {
  return render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentRecordChanges />
    </ThemeProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  state.search = '';
  state.detail = undefined;
});

it('shows the request list and guidance for retired placement links without loading an editor', () => {
  state.search = '?mode=new&section=placement&student=student-1&corrects=old-placement';
  renderChanges();
  expect(screen.getByText(/placement editor has been retired/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open profile' })).toHaveAttribute(
    'href',
    '/student/profile?student=student-1&view=overview'
  );
  expect(screen.queryByRole('combobox', { name: 'Record section' })).not.toBeInTheDocument();
  expect(state.list).toHaveBeenCalledWith(expect.objectContaining({ studentId: 'student-1' }), {
    skip: false,
  });
  expect(state.snapshot).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ skip: true })
  );
  const createUrl = screen.getByRole('link', { name: 'Request change' }).getAttribute('href');
  expect(createUrl).toContain('mode=new');
  expect(createUrl).not.toMatch(/section=|corrects=/);
});

it('keeps other request editors in the create menu', () => {
  state.search = '?mode=new&section=family&student=student-1';
  renderChanges();
  const sections = within(screen.getByRole('combobox', { name: 'Record section' }));
  expect(sections.getByRole('option', { name: 'Family and guardians' })).toBeInTheDocument();
  expect(sections.queryByRole('option', { name: 'Class and division' })).not.toBeInTheDocument();
  expect(state.snapshot).toHaveBeenCalledWith(
    { studentId: 'student-1', section: 'family' },
    expect.objectContaining({ skip: false })
  );
});

it.each(['placement', 'family'] as const)(
  'retains the applied %s request details with the appropriate correction action',
  (section) => {
    state.search = '?request=change-1';
    state.detail = {
      id: 'change-1',
      studentId: 'student-1',
      studentName: 'Aanya Patel',
      academicYearId: 'year-1',
      requestedBy: 'staff-1',
      section,
      action: 'Update',
      status: 'Applied',
      reason: 'Existing audit entry',
      concurrencyStamp: 'change-stamp',
      approvalCount: 1,
      requiredApprovals: 1,
      canApprove: false,
      canCancel: false,
      payloadMasked: true,
      decisions: [],
      effectiveAt: '2026-04-01T12:00:00Z',
      creationTime: '2026-04-01T12:00:00Z',
    };
    renderChanges();
    expect(screen.getByText('Existing audit entry')).toBeVisible();
    const correction = screen.queryByRole('link', { name: 'Request correction' });
    if (section === 'placement') {
      expect(correction).not.toBeInTheDocument();
    } else {
      expect(correction).toHaveAttribute('href', expect.stringContaining('section=family'));
    }
  }
);
