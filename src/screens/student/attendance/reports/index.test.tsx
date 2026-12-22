import type { ReactNode } from 'react';

import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import AttendanceReports from './index';

const state = vi.hoisted(() => ({
  params: '',
  canGenerate: true,
  picker: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(state.params),
  useRouter: () => ({ replace: state.replace }),
}));
vi.mock('react-redux', () => ({
  useSelector: (select: (value: unknown) => unknown) =>
    select({
      auth: {
        sessionContext: { tenantId: 'tenant' },
        user: { sub: 'staff' },
        permissions: [{ name: 'Students.Attendance.Reports.Add', isGranted: state.canGenerate }],
      },
    }),
}));
vi.mock('./use-attendance-report-queue', () => ({
  useAttendanceReportQueue: () => ({ busy: false, queue: vi.fn() }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading }: { heading: string }) => <h1>{heading}</h1>,
}));
vi.mock('./components/attendance-report-history', () => ({
  default: ({ actions }: { actions: ReactNode }) => (
    <section aria-label="Report history">{actions}</section>
  ),
}));
vi.mock('src/components/common-report', () => ({
  default: (props: { initialReportId?: string }) => {
    state.picker(props);
    return <section aria-label="Report configuration" />;
  },
}));
vi.mock('./components/attendance-register-configuration', () => ({ default: () => null }));

beforeEach(() => {
  state.params = '';
  state.canGenerate = true;
  vi.clearAllMocks();
});

it('opens report history with only Generate report in the header actions', () => {
  render(<AttendanceReports />);
  expect(screen.getByRole('heading', { name: 'Reports' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Generate report' })).toHaveAttribute(
    'href',
    '/student/attendance/reports?view=picker'
  );
  expect(screen.queryByRole('link', { name: 'Live Register' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Generate with AI' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Report configuration' })).not.toBeInTheDocument();
});

it('offers the report picker before selecting a report for a new generation', () => {
  state.params = 'view=picker';
  render(<AttendanceReports />);
  expect(screen.getByRole('heading', { name: 'Generate Report' })).toBeVisible();
  expect(state.picker).toHaveBeenCalledWith(
    expect.objectContaining({ initialReportId: undefined })
  );
});

it.each([
  'view=register',
  'year=year&assignedOnly=1&belowTarget=1',
  'view=picker&report=EligibleRegister',
])('opens the existing eligible register configuration for %s', (query) => {
  state.params = query;
  render(<AttendanceReports />);
  expect(screen.getByRole('region', { name: 'Report configuration' })).toBeVisible();
  expect(state.picker).toHaveBeenCalledWith(
    expect.objectContaining({ initialReportId: 'EligibleRegister' })
  );
});

it('allows view-only staff to enter the report picker without a generation action', () => {
  state.canGenerate = false;
  render(<AttendanceReports />);
  expect(screen.getByRole('link', { name: 'Preview report' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Generate report' })).not.toBeInTheDocument();
});
