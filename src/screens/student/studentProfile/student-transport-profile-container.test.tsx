import type { StudentTransportProfileData } from 'src/redux/transport/student-transport-profile-api';

import { skipToken } from '@reduxjs/toolkit/query';
import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import StudentTransportProfile from './transport';

const mocks = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  query: vi.fn(),
  refetch: vi.fn(),
  response: undefined as StudentTransportProfileData | undefined,
  workflow: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({
      auth: { permissions: mocks.permissions },
      globalState: { currentYear: { id: 'year-1', boards: [] } },
    }),
}));
vi.mock('src/redux/transport/student-transport-profile-api', () => ({
  useGetStudentTransportProfileQuery: (scope: unknown) => {
    mocks.query(scope);
    return {
      currentData: mocks.response,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: mocks.refetch,
    };
  },
}));
vi.mock('next/dynamic', () => ({
  default: () => (props: any) => {
    mocks.workflow(props);
    return (
      <button type="button" onClick={props.onClose}>
        Close workflow
      </button>
    );
  },
}));
vi.mock('./student-transport-history-dialog', () => ({
  StudentTransportHistoryDialog: () => null,
}));
vi.mock('./transport-profile', () => ({
  StudentTransportProfilePanel: ({ data, actions, accessDenied, error }: any) => (
    <div>
      {accessDenied && 'Access denied'}
      {error && 'Load error'}
      {data?.assignment?.route}
      {data?.assignment?.fee?.amount}
      {actions?.onNewRequest && (
        <button type="button" onClick={actions.onNewRequest}>
          New transport request
        </button>
      )}
      {actions?.onReviewRequest && data?.request && (
        <button type="button" onClick={() => actions.onReviewRequest(data.request.id)}>
          Review request
        </button>
      )}
      {actions?.onDiscontinue && data?.assignment && (
        <button type="button" onClick={() => actions.onDiscontinue(data.assignment.id)}>
          Discontinue transport
        </button>
      )}
      {actions?.onTransferRoute && <button type="button">Transfer route</button>}
      {actions?.discontinueUnavailableReason && <span>{actions.discontinueUnavailableReason}</span>}
      {data?.assignment?.lastServiceDate && <span>{data.assignment.lastServiceDate}</span>}
    </div>
  ),
}));

const student = {
  studentId: 'student-1',
  id: 'student-1',
  firstName: 'Aarav',
  lastName: 'Patel',
  status: 6,
  recordsAccess: 'Full',
  academicMediumId: 'medium-1',
} as any;

const emptyProfile: StudentTransportProfileData = {
  studentId: student.studentId,
  academicYearId: 'year-1',
  asOfDate: '2026-12-24',
  academicYearStart: '2026-04-01',
  academicYearEnd: '2027-03-31',
  journeys: [],
  history: { assignments: [], requests: [] },
  canViewAttendance: false,
  canViewFinance: false,
};

const grant = (...permissions: string[]) => {
  mocks.permissions = permissions.map((name) => ({ name, isGranted: true }));
};

const activeDiscontinuationProfile: StudentTransportProfileData = {
  ...emptyProfile,
  memberId: 'member-1',
  assignment: {
    id: 'assignment-1',
    memberId: 'member-1',
    status: 'Active',
    routeId: 'route-1',
    routeName: 'Vesu – City Light',
    service: 'Both',
    effectiveFrom: '2026-04-01',
  },
  canViewFinance: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.response = emptyProfile;
  grant('Students.Records.StudentList.View', 'Transport.ApplicationManagement.View');
});

it('skips transport reads without the complete student and transport view grants', () => {
  grant('Students.Records.StudentList.View');
  render(<StudentTransportProfile student={student} />);
  expect(mocks.query).toHaveBeenCalledWith(skipToken);
  expect(screen.getByText('Access denied')).toBeVisible();
});

it('opens a new request for the exact selected student and refreshes on close', () => {
  grant(
    'Students.Records.StudentList.View',
    'Transport.ApplicationManagement.View',
    'Transport.ApplicationManagement.Add'
  );
  render(<StudentTransportProfile student={student} />);
  expect(mocks.query).toHaveBeenCalledWith({ studentId: 'student-1', academicYearId: 'year-1' });
  fireEvent.click(screen.getByRole('button', { name: 'New transport request' }));
  expect(mocks.workflow).toHaveBeenCalledWith(
    expect.objectContaining({
      student: expect.objectContaining({ studentId: 'student-1', name: 'Aarav Patel' }),
      academicYearId: 'year-1',
      action: { type: 'new' },
    })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Close workflow' }));
  expect(mocks.refetch).toHaveBeenCalled();
});

it('does not show another student’s response or permit a duplicate request', () => {
  grant(
    'Students.Records.StudentList.View',
    'Transport.ApplicationManagement.View',
    'Transport.ApplicationManagement.Add'
  );
  mocks.response = { ...emptyProfile, studentId: 'other-student' };
  const rendered = render(<StudentTransportProfile student={student} />);
  expect(screen.getByText('Load error')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'New transport request' })).not.toBeInTheDocument();
  mocks.response = {
    ...emptyProfile,
    request: { id: 'pending-request', status: 'Pending', submittedOn: '2026-12-24' },
  };
  rendered.rerender(<StudentTransportProfile student={student} />);
  expect(screen.queryByRole('button', { name: 'New transport request' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Review request' }));
  expect(mocks.workflow).toHaveBeenCalledWith(
    expect.objectContaining({ action: { type: 'review', requestId: 'pending-request' } })
  );
});

it('requires the exact Finance permission and opens discontinuation for the verified assignment', () => {
  const permissions = [
    'Students.Records.StudentList.View',
    'Transport.ApplicationManagement.View',
    'Transport.ApplicationManagement.Add',
    'Finance.Fees.StructureAssign.View',
  ];
  grant(...permissions);
  mocks.response = activeDiscontinuationProfile;
  const rendered = render(<StudentTransportProfile student={student} />);
  expect(screen.queryByRole('button', { name: 'Discontinue transport' })).not.toBeInTheDocument();
  expect(
    screen.getByText('Finance fee assignment view and stop-service permissions are required.')
  ).toBeVisible();
  grant(...permissions, 'Finance.Fees.StructureAssign.StopOptionalService');
  rendered.rerender(<StudentTransportProfile student={student} />);
  fireEvent.click(screen.getByRole('button', { name: 'Discontinue transport' }));
  expect(mocks.workflow).toHaveBeenCalledWith(
    expect.objectContaining({
      studentId: 'student-1',
      academicYearId: 'year-1',
      assignmentId: 'assignment-1',
      minDate: '2026-12-24',
      maxDate: '2027-03-31',
    })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Close workflow' }));
  expect(mocks.refetch).toHaveBeenCalled();
});

it('retains the inclusive scheduled end date and suppresses conflicting active assignment actions', () => {
  grant(
    'Students.Records.StudentList.View',
    'Transport.ApplicationManagement.View',
    'Transport.ApplicationManagement.Add',
    'Finance.Fees.StructureAssign.View',
    'Finance.Fees.StructureAssign.StopOptionalService'
  );
  mocks.response = {
    ...activeDiscontinuationProfile,
    assignment: {
      ...activeDiscontinuationProfile.assignment!,
      discontinuation: { lastServiceDate: '2026-12-28', financeStatus: 'Ready' },
    },
  };
  render(<StudentTransportProfile student={student} />);
  expect(screen.getByText('28/12/2026')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Discontinue transport' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Transfer route' })).not.toBeInTheDocument();
});

it('allows an authorized existing service to be ended after enrollment ceases', () => {
  grant(
    'Students.Records.StudentList.View',
    'Transport.ApplicationManagement.View',
    'Transport.ApplicationManagement.Add',
    'Finance.Fees.StructureAssign.View',
    'Finance.Fees.StructureAssign.StopOptionalService'
  );
  mocks.response = activeDiscontinuationProfile;
  render(<StudentTransportProfile student={{ ...student, status: 8 }} />);
  expect(screen.queryByRole('button', { name: 'Transfer route' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Discontinue transport' }));
  expect(mocks.workflow).toHaveBeenCalledWith(expect.objectContaining({ assignmentId: 'assignment-1' }));
});
