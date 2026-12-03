import type { AssignmentContext } from 'src/redux/finance/studentFeeAssignment';
import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import OnboardingFinanceAssignment from './onboarding-finance-assignment';

const mocks = vi.hoisted(() => ({
  permissions: {} as Record<string, boolean>,
  status: 'Unassigned' as AssignmentContext['status'],
  query: vi.fn(),
  drawer: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ auth: { permissions: Object.entries(mocks.permissions).map(([name, isGranted]) => ({ name, isGranted })) } }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/redux/finance/studentFeeAssignment', () => ({
  useAssignmentContextsQuery: (params: unknown, options: { skip: boolean }) => {
    mocks.query(params, options);
    return { currentData: options.skip ? undefined : [{ studentId: 'student-1', status: mocks.status, source: 'Finance' }] };
  },
}));
vi.mock('src/screens/finance/FeeStructureAssign/Components/AssignmentDrawer', () => ({
  default: (props: { onClose: () => void }) => {
    mocks.drawer(props);
    return <button type="button" onClick={props.onClose}>Close assignment</button>;
  },
}));

const student = {
  studentId: 'student-1',
  studentName: 'Karan',
  studentEnrollmentId: 'enrollment-1',
  academicYearId: 'year-1',
} as StudentOnboardingCase;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions = {
    'Finance.Fees.StructureAssign.View': true,
    'Finance.Fees.StructureAssign.Add': true,
  };
  mocks.status = 'Unassigned';
});

it('opens the existing assignment form with the enrolled student and year', () => {
  const view = render(<OnboardingFinanceAssignment student={student} disabled={false} variant="section" />);
  expect(screen.getByText('Not assigned')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Assign fee structure' }));
  expect(mocks.drawer).toHaveBeenCalledWith(expect.objectContaining({
    academicYearId: 'year-1',
    students: [expect.objectContaining({ studentId: 'student-1', assignmentState: 'Unassigned', isFeeStructureAssigned: false })],
  }));
  mocks.status = 'Assigned';
  view.rerender(<OnboardingFinanceAssignment student={student} disabled={false} variant="section" />);
  fireEvent.click(screen.getByRole('button', { name: 'Close assignment' }));
  expect(screen.queryByRole('button', { name: 'Assign fee structure' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'View fee structure' })).toBeEnabled();
});

it('lets a Finance viewer open saved details without assignment permission', () => {
  delete mocks.permissions['Finance.Fees.StructureAssign.Add'];
  mocks.status = 'Assigned';
  render(<OnboardingFinanceAssignment student={student} disabled={false} variant="section" />);
  fireEvent.click(screen.getByRole('button', { name: 'View fee structure' }));
  expect(mocks.drawer).toHaveBeenCalledWith(expect.objectContaining({
    students: [expect.objectContaining({ assignmentState: 'Assigned', isFeeStructureAssigned: true })],
  }));
});

it('skips the Finance read and hides assignment actions without View access', () => {
  delete mocks.permissions['Finance.Fees.StructureAssign.View'];
  render(<OnboardingFinanceAssignment student={student} disabled={false} variant="section" />);
  expect(mocks.query).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ skip: true }));
  expect(screen.queryByRole('button', { name: /assign|view fee structure/i })).not.toBeInTheDocument();
});
