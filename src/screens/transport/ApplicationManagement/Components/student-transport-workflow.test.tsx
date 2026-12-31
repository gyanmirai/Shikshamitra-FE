import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { skipToken } from '@reduxjs/toolkit/query';

import StudentTransportWorkflow from './student-transport-workflow';

import type { StudentTransportWorkflowAction } from './student-transport-workflow';

const mocks = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  request: vi.fn(),
  member: vi.fn(),
  form: vi.fn(),
  transfer: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: { auth: { permissions: typeof mocks.permissions } }) => unknown) =>
    selector({ auth: { permissions: mocks.permissions } }),
}));
vi.mock('src/redux/transport/vehicle-management/routeStopApi', () => ({
  useGetRouteStopDataQuery: mocks.request,
}));
vi.mock('src/redux/transport/vehicle-management/member-manage-api', () => ({
  useGetTransportMemberQuery: mocks.member,
  normalizeApplicationRow: (record: unknown) => record,
}));
vi.mock('./TransportRequestForm', () => ({
  default: (props: unknown) => {
    mocks.form(props);
    return <div>Existing request form</div>;
  },
}));
vi.mock('./route-transfer-drawer', () => ({
  default: (props: unknown) => {
    mocks.transfer(props);
    return <div>Existing transfer form</div>;
  },
}));
vi.mock('./TransportApplicationDetails/TransportApplicationDetail', () => ({
  default: () => <div>Existing request detail</div>,
}));
vi.mock('../../components/transport-form-drawer', () => ({
  TransportDrawer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const student = { studentId: 'student-1', name: 'Aarav Patel' };
const request = {
  id: 'request-1',
  studentId: student.studentId,
  academicYearId: 'year-1',
  memberType: 0,
  status: 0,
};

function renderWorkflow(action: StudentTransportWorkflowAction) {
  return render(
    <StudentTransportWorkflow
      academicYearId="year-1"
      student={student}
      action={action}
      onClose={vi.fn()}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions = [
    'Transport.ApplicationManagement.View',
    'Transport.ApplicationManagement.Add',
  ].map((name) => ({ name, isGranted: true }));
  mocks.request.mockReturnValue({});
  mocks.member.mockReturnValue({});
});

it('does not query or mount a mutation action when Add is not granted', () => {
  mocks.permissions = mocks.permissions.slice(0, 1);
  renderWorkflow({ type: 'review', requestId: 'request-1' });
  expect(mocks.request).toHaveBeenCalledWith(skipToken, expect.anything());
  expect(mocks.form).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('You do not have access');
});

it('opens a pending request by its exact id and year for the student being viewed', () => {
  mocks.request.mockReturnValue({ currentData: request, isFetching: false });
  renderWorkflow({ type: 'review', requestId: 'request-1' });
  expect(mocks.request).toHaveBeenCalledWith(
    { applicationId: 'request-1', academicYearId: 'year-1' },
    expect.anything()
  );
  expect(mocks.form).toHaveBeenCalledWith(expect.objectContaining({ request }));
});

it('rejects a mismatched student request and never mounts the form', () => {
  mocks.request.mockReturnValue({
    currentData: { ...request, studentId: 'student-2' },
    isFetching: false,
  });
  renderWorkflow({ type: 'review', requestId: 'request-1' });
  expect(mocks.form).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('no longer available for this student');
});

it('opens transfer only after confirming the membership belongs to this active student', () => {
  mocks.member.mockReturnValue({
    currentData: {
      id: 'member-1',
      studentId: student.studentId,
      academicYearId: 'year-1',
      memberType: 0,
      status: 0,
    },
    isFetching: false,
  });
  renderWorkflow({ type: 'transfer', memberId: 'member-1' });
  expect(mocks.member).toHaveBeenCalledWith(
    { memberId: 'member-1', academicYearId: 'year-1' },
    expect.anything()
  );
  expect(mocks.transfer).toHaveBeenCalledWith(
    expect.objectContaining({
      request: expect.objectContaining({ studentId: student.studentId, memberId: 'member-1' }),
    })
  );
});
