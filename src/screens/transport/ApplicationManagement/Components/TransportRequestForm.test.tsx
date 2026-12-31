import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { TransportStatus } from 'src/enums/trasnport-status';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import TransportRequestForm from './TransportRequestForm';

import type { ITransportApplicationPayload } from '../type';

const mutations = vi.hoisted(() => ({
  create: vi.fn(),
  edit: vi.fn(),
  changeStatus: vi.fn(),
  searchMembers: vi.fn(),
  searchStops: vi.fn(),
  routeOptions: vi.fn(),
  seating: vi.fn(),
}));

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('src/redux/transport/vehicle-management/routeStopApi', async (original) => ({
  ...(await original<typeof import('src/redux/transport/vehicle-management/routeStopApi')>()),
  useGetTransportRequestNearbyStopsQuery: () => ({}),
  useLazyGetTransportRequestStopOptionsQuery: () => [mutations.searchStops],
  useGetTransportRequestRouteOptionsQuery: (args: unknown, { skip }: { skip: boolean }) => ({
    currentData: skip ? undefined : mutations.routeOptions(args),
  }),
  useStatusRouteStopDataMutation: () => [mutations.changeStatus, { isLoading: false }],
}));

vi.mock('src/redux/transport/vehicle-management/member-manage-api', async (original) => ({
  ...(await original<typeof import('src/redux/transport/vehicle-management/member-manage-api')>()),
  useAddTransportMemberMutation: () => [mutations.create, { isLoading: false }],
  useUpdateTransportApplicationMutation: () => [mutations.edit, { isLoading: false }],
  useLazyGetTransportMemberCandidatesQuery: () => [mutations.searchMembers],
}));

vi.mock('src/redux/transport/seating-api', async (original) => ({
  ...(await original<typeof import('src/redux/transport/seating-api')>()),
  useGetSeatingWorkspaceQuery: () => ({ currentData: mutations.seating() }),
}));

vi.mock('src/redux/student/records/student-record-photo-api', async (original) => ({
  ...(await original<typeof import('src/redux/student/records/student-record-photo-api')>()),
  useGetStudentRecordPhotoQuery: () => ({}),
}));

const request: ITransportApplicationPayload = {
  id: 'request-1',
  sourceId: 'student-1',
  studentId: 'student-1',
  memberType: 0,
  name: 'Aarav Patel',
  selectedStudent: 'student-1',
  class: '6',
  division: 'A',
  rollNo: '24',
  role: 'Student',
  grNo: '2045',
  grNumber: 'GR-2045',
  applicationNumber: 'APP-2026-000104',
  boardName: 'CBSE',
  mediumName: 'English',
  standardName: 'Grade 6',
  contactNo: '',
  searchStop: '',
  pickupType: 'both',
  landmark: '',
  areaLocality: '',
  status: TransportStatus.Pending,
  isStopExist: false,
  preferredRouteId: 'route-1',
  requestedPickupStopId: 'stop-1',
  requestedPickupStopName: 'Station',
  requestedPickupStopKmFromSchool: 5.63,
  requestedDropStopId: 'stop-2',
  requestedDropStopName: 'Library',
  requestedDropStopKmFromSchool: 5.24,
  requestedStartDate: '2026-12-21',
};

const eligibleRoute = {
  routeId: 'route-1',
  routeName: 'Lakeview Route',
  routeCode: 'LV',
  capacity: 20,
  remainingSeats: 12,
  estimatedFeeAmount: 250,
  feePeriod: 'Monthly',
  pricingModel: 'StopBased',
  canAssign: true,
  serviceCoverage: 'Both',
};

function renderRequest(
  record: ITransportApplicationPayload | null = request,
  canAttachStop = false,
  canAssignSeats = false,
  initialMember?: ITransportApplicationPayload
) {
  const onClose = vi.fn();
  renderWithTransportYear(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <TransportRequestForm
          academicYearId="year-1"
          request={record ?? undefined}
          initialMember={initialMember}
          canAddStop={false}
          canAttachStop={canAttachStop}
          canAssignSeats={canAssignSeats}
          onClose={onClose}
        />
      </ThemeProvider>
    </LocalizationProvider>
  );
  return onClose;
}

beforeEach(() => {
  vi.clearAllMocks();
  mutations.searchStops.mockReturnValue({
    unwrap: async () => ({ data: [{ id: 'stop-1', stopName: 'Station' }], totalCount: 1 }),
  });
  mutations.routeOptions.mockReturnValue([eligibleRoute]);
  mutations.edit.mockReturnValue({ unwrap: async () => ({ id: request.id }) });
  mutations.changeStatus.mockReturnValue({
    unwrap: async () => ({ id: request.id, estimatedFeeAmount: 250 }),
  });
});

it('creates a pending request for the preselected profile student without changing that student', async () => {
  const user = userEvent.setup();
  mutations.create.mockReturnValue({ unwrap: async () => ({ id: 'profile-request' }) });
  const onClose = renderRequest(null, false, false, {
    ...request,
    id: undefined,
    preferredRouteId: undefined,
    requestedPickupStopId: undefined,
    requestedDropStopId: undefined,
    requestedStartDate: undefined,
  });

  const drawer = screen.getByRole('dialog', { name: 'New Transport Request' });
  expect(within(drawer).getByRole('region', { name: 'Selected member' })).toHaveTextContent(
    'Aarav Patel'
  );
  expect(within(drawer).queryByRole('button', { name: 'Change student' })).toBeNull();
  expect(within(drawer).queryByRole('combobox', { name: 'Search student' })).toBeNull();
  await user.click(within(drawer).getByRole('button', { name: 'Save as pending' }));

  await waitFor(() =>
    expect(mutations.create).toHaveBeenCalledExactlyOnceWith({
      academicYearId: 'year-1',
      body: expect.objectContaining({ studentId: 'student-1', memberType: 0, applicationType: 0 }),
    })
  );
  expect(mutations.edit).not.toHaveBeenCalled();
  expect(mutations.searchMembers).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledOnce();
});

it('approves with both seat selections after suggesting the same seat for the shared vehicle', async () => {
  const user = userEvent.setup();
  const layout = { id: 'layout-1', definition: { rows: 6, leftSeats: 2, rightSeats: 2, numbering: 'RowLetter', driverPosition: 'Right', doorPosition: 'Left', lastRowSeats: 5, overrides: [] } };
  mutations.seating.mockReturnValue({ canEdit: true, students: [], timings: [
    { tripId: 'pickup', direction: 'Pickup', stopIds: ['stop-1'], vehicleId: 'bus', layout, occupied: [], studentCapacity: 25 },
    { tripId: 'drop', direction: 'Drop', stopIds: ['stop-2'], vehicleId: 'bus', layout, occupied: [], studentCapacity: 25 },
  ] });
  renderRequest(request, false, true);
  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));
  const review = await screen.findByRole('dialog', { name: 'Review & Approve Request' });
  await user.click(within(review).getByRole('button', { name: 'Assign seat now' }));
  expect(within(review).getByRole('button', { name: 'Approve request' })).toBeDisabled();
  await user.click(within(review).getByRole('button', { name: 'Seat 3A, Available' }));
  expect(within(review).getByText('Same vehicle · same seat suggested')).toBeVisible();
  await user.click(within(review).getByRole('button', { name: 'Approve request' }));
  expect(mutations.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ body: expect.objectContaining({ seatSelections: [
    { tripId: 'pickup', layoutId: 'layout-1', row: 3, position: 1, expectedAllocationId: null },
    { tripId: 'drop', layoutId: 'layout-1', row: 3, position: 1, expectedAllocationId: null },
  ] }) }));
});

it('shows why a Pickup route is unavailable for Both and reviews or saves the chosen route directly', async () => {
  const user = userEvent.setup();
  mutations.routeOptions.mockImplementation(({ pickupType }) => [
    {
      ...eligibleRoute,
      serviceCoverage: 'Pickup',
      estimatedFeeAmount: null,
      canAssign: pickupType === 'pickup',
    },
  ]);
  renderRequest(
    { ...request, requestedDropStopId: request.requestedPickupStopId, preferredRouteId: null },
    true
  );

  expect(screen.getByRole('button', { name: 'Both' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('combobox', { name: 'Route' })).toHaveAccessibleDescription(
    /only picks up at this stop. Choose Pickup or add a drop schedule/i
  );
  expect(screen.queryByRole('button', { name: 'Assign route' })).toBeNull();
  expect(screen.getByText('Route needed')).toBeVisible();
  expect(screen.queryByRole('button', { name: /attach.*to a route/i })).toBeNull();
  await user.click(screen.getByRole('combobox', { name: 'Route' }));
  const pickupOption = screen.getByRole('option', { name: /Lakeview Route.*Pickup/i });
  expect(pickupOption).toHaveAttribute('aria-disabled', 'true');
  expect(within(pickupOption).getByText(/add a drop schedule/i)).toBeVisible();
  await user.keyboard('{Escape}');

  await user.click(screen.getByRole('button', { name: 'Pickup' }));
  await user.click(screen.getByRole('combobox', { name: 'Route' }));
  await user.click(screen.getByRole('option', { name: /Lakeview Route.*Pickup/i }));
  expect(screen.getByText('Lakeview Route · LV')).toBeVisible();
  expect(screen.getByText('Fare pending')).toBeVisible();
  expect(screen.getByRole('progressbar', { name: 'Seat availability' })).toHaveAttribute(
    'aria-valuenow',
    '60'
  );
  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));
  const review = await screen.findByRole('dialog', { name: 'Review & Approve Request' });
  expect(within(review).getByRole('button', { name: 'Approve request' })).toBeEnabled();
  await user.click(within(review).getByRole('button', { name: 'Close' }));
  expect(mutations.edit).not.toHaveBeenCalled();
  expect(mutations.changeStatus).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(mutations.edit).toHaveBeenCalledWith(
    expect.objectContaining({
      body: expect.objectContaining({ preferredRouteId: 'route-1', pickupType: 'pickup' }),
    })
  );
});

it('offers route attachment when a selected stop has no published route and setup is permitted', () => {
  mutations.routeOptions.mockReturnValue([]);
  renderRequest(
    { ...request, requestedDropStopId: request.requestedPickupStopId, preferredRouteId: null },
    true
  );
  expect(screen.getByRole('button', { name: 'Attach stop to a route' })).toBeVisible();
});

it('searches only students and keeps the request fields in the drawer', async () => {
  const user = userEvent.setup();
  const student = {
    ...request,
    grNo: '',
    grNumber: null,
    preferredRouteId: null,
    standardIsIntended: true,
  };
  const studentWithGr = { ...request, sourceId: 'student-2', name: 'Aarav Shah' };
  const staffMatches = ['Driver', 'Conductor'].map((role) => ({
    ...student,
    sourceId: role,
    memberType: 1,
    name: `Aarav ${role}`,
    role,
  }));
  mutations.searchMembers.mockImplementation(({ memberType }) => {
    const data = memberType === 0 ? [student, studentWithGr] : [student, ...staffMatches];
    return { unwrap: async () => ({ data, totalCount: data.length }) };
  });
  mutations.create.mockReturnValue({ unwrap: async () => ({ id: 'created-request' }) });
  const onClose = renderRequest(null);
  const drawer = screen.getByRole('dialog', { name: 'New Transport Request' });
  const search = within(drawer).getByRole('combobox', { name: 'Search student' });

  expect(
    within(drawer).queryByRole('button', { name: /^(all|students|employees|next|cancel)$/i })
  ).toBeNull();
  expect(within(drawer).getByRole('button', { name: 'Save as pending' })).toBeDisabled();
  expect(mutations.searchMembers).not.toHaveBeenCalled();
  await user.type(search, 'Aarav');
  const studentOption = await screen.findByRole('option', {
    name: /Aarav Patel.*Application no\. APP-2026-000104.*CBSE.*English.*Grade 6/i,
  });
  const grOption = screen.getByRole('option', { name: /Aarav Shah.*GR no\. GR-2045/i });
  expect(grOption).not.toHaveTextContent('Application no.');
  expect(screen.queryByRole('option', { name: /driver|conductor/i })).toBeNull();
  await user.click(studentOption);

  expect(within(drawer).getByText('Request Details')).toBeVisible();
  const selected = within(drawer).getByRole('region', { name: 'Selected member' });
  expect(within(selected).getByText('Aarav Patel')).toBeVisible();
  expect(selected).toHaveTextContent(
    'Application no. APP-2026-000104 · CBSE / English / Grade 6 (intended)'
  );
  expect(mutations.searchMembers).toHaveBeenLastCalledWith(
    {
      academicYearId: 'year-1',
      memberType: 0,
      search: 'Aarav',
      pageNumber: 1,
      pageSize: 15,
      excludeExisting: true,
    },
    true
  );
  await user.type(within(drawer).getByRole('textbox', { name: 'Notes' }), 'Use the main gate');
  const changeStudent = within(selected).getByRole('button', { name: 'Change student' });
  expect(changeStudent).not.toHaveTextContent(/change/i);
  await user.click(changeStudent);
  expect(search).toHaveFocus();
  expect(within(drawer).getByRole('textbox', { name: 'Notes' })).toHaveValue('Use the main gate');
  await user.keyboard('{Escape}');
  await user.type(
    within(drawer).getByRole('combobox', { name: 'Pickup and drop stop' }),
    'Station'
  );
  await user.click(await screen.findByRole('option', { name: 'Station' }));
  await user.click(within(drawer).getByRole('combobox', { name: 'Route' }));
  await user.click(await screen.findByRole('option', { name: /Lakeview Route.*Both/ }));
  await user.click(within(drawer).getByRole('button', { name: 'Save as pending' }));

  await waitFor(() =>
    expect(mutations.create).toHaveBeenCalledExactlyOnceWith({
      academicYearId: 'year-1',
      body: expect.objectContaining({
        memberType: 0,
        studentId: 'student-1',
        description: 'Use the main gate',
        requestedStartDate: undefined,
        preferredRouteId: 'route-1',
      }),
    })
  );
  expect(onClose).toHaveBeenCalledOnce();
});

it('opens Requested Location from the stop action and restores focus on close', async () => {
  const user = userEvent.setup();
  renderRequest({ ...request, requestedDropStopId: request.requestedPickupStopId });

  const open = screen.getByRole('button', { name: 'Find stop for pickup and drop' });
  await user.click(open);
  const panel = screen.getByRole('region', { name: 'Requested Location' });
  expect(panel).toHaveFocus();
  expect(open).toHaveAttribute('aria-expanded', 'true');
  expect(open).toHaveAttribute('aria-controls', panel.id);
  await user.click(within(panel).getByRole('button', { name: 'Close Requested Location' }));
  expect(screen.queryByRole('region', { name: 'Requested Location' })).toBeNull();
  expect(open).toHaveFocus();
});

it('confirms only the effective date and fare before approving with both stops', async () => {
  const user = userEvent.setup();
  const onClose = renderRequest();

  expect(screen.getByRole('region', { name: 'Selected member' })).toHaveTextContent(
    'GR no. GR-2045 · CBSE / English / Grade 6'
  );
  expect(screen.getByRole('checkbox', { name: /use the same stop/i })).not.toBeChecked();
  expect(screen.getByRole('combobox', { name: 'Pickup stop' })).toHaveValue('Station · 6 km');
  expect(screen.getByRole('combobox', { name: 'Drop stop' })).toHaveValue('Library · 5 km');
  expect(screen.queryByText('Address Details')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));

  const dialogName = 'Review & Approve Request';
  const dialog = await screen.findByRole('dialog', { name: dialogName });
  expect(dialog).toHaveAccessibleDescription(
    /Approve transport from 21\/12\/2026 at ₹\s*250 per month\?/
  );
  expect(
    within(dialog).queryByText(/Station|Library|Seats available|Finance Fee Structure/i)
  ).toBeNull();
  expect(within(dialog).queryByRole('button', { name: 'Cancel' })).toBeNull();
  expect(mutations.changeStatus).not.toHaveBeenCalled();

  await user.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog', { name: dialogName })).toBeNull();
  expect(mutations.changeStatus).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));
  const reopened = await screen.findByRole('dialog', { name: dialogName });
  await user.click(within(reopened).getByRole('button', { name: 'Approve request' }));
  expect(mutations.changeStatus).toHaveBeenCalledExactlyOnceWith({
    applicationId: request.id,
    academicYearId: 'year-1',
    body: {
      status: TransportStatus.Approve,
      routeId: 'route-1',
      pickupStopId: 'stop-1',
      dropStopId: 'stop-2',
      effectiveDate: '2026-12-21',
    },
  });
  expect(mutations.edit).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledOnce();
});

it('uses one saved effective date for the fare, seats, and approval', async () => {
  const user = userEvent.setup();
  mutations.routeOptions.mockImplementation(({ effectiveDate }) => [
    {
      ...eligibleRoute,
      estimatedFeeAmount: effectiveDate === '2026-12-22' ? 275.5 : 250,
      remainingSeats: effectiveDate === '2026-12-22' ? 8 : 12,
      feePeriod: 'Quarterly',
    },
  ]);
  renderRequest();

  const effectiveDate = screen.getByRole('group', { name: 'Effective start date' });
  expect(screen.queryByRole('group', { name: 'Requested start date' })).toBeNull();
  expect(within(effectiveDate).getByRole('spinbutton', { name: 'Day' })).toHaveAttribute(
    'aria-valuenow',
    '21'
  );
  await user.click(within(effectiveDate).getByRole('spinbutton', { name: 'Day' }));
  await user.keyboard('22');
  expect(screen.getByText(/₹\s*275\.50 \/ quarter/)).toBeVisible();
  expect(screen.getByText('8 / 20')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));

  const dialog = await screen.findByRole('dialog', { name: 'Review & Approve Request' });
  expect(dialog).toHaveAccessibleDescription(
    /Approve transport from 22\/12\/2026 at ₹\s*275\.50 per quarter\?/
  );
  await user.click(within(dialog).getByRole('button', { name: 'Approve request' }));
  expect(mutations.changeStatus).toHaveBeenCalledWith(
    expect.objectContaining({ body: expect.objectContaining({ effectiveDate: '2026-12-22' }) })
  );
  expect(mutations.edit).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ body: expect.objectContaining({ requestedStartDate: '2026-12-22' }) })
  );
});

it('requires an effective start date for approval and withholds the dated fare and seats until then', async () => {
  const user = userEvent.setup();
  renderRequest({ ...request, requestedStartDate: null });

  expect(
    screen.getByText('Choose an effective start date to see the fare and available seats.')
  ).toBeVisible();
  expect(screen.queryByRole('progressbar', { name: 'Seat availability' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));
  expect(
    await screen.findByText('Select an effective start date to approve this request.')
  ).toBeVisible();
  expect(mutations.changeStatus).not.toHaveBeenCalled();
});

it('keeps approval available with a pending fare', async () => {
  const user = userEvent.setup();
  mutations.routeOptions.mockReturnValue([{ ...eligibleRoute, estimatedFeeAmount: null }]);
  renderRequest();

  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));
  const dialog = await screen.findByRole('dialog', { name: 'Review & Approve Request' });
  expect(dialog).toHaveAccessibleDescription(
    'Approve transport from 21/12/2026 with fare pending?'
  );
  expect(within(dialog).getByRole('button', { name: 'Approve request' })).toBeEnabled();
});

it('blocks approval when the route is unavailable on the effective date', async () => {
  const user = userEvent.setup();
  mutations.routeOptions.mockImplementation(({ includeLinkedRoutes }) => [
    { ...eligibleRoute, canAssign: Boolean(includeLinkedRoutes) },
  ]);
  renderRequest();

  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));
  const dialog = await screen.findByRole('dialog', { name: 'Review & Approve Request' });
  expect(
    within(dialog).getByText('This route is unavailable for the selected date.')
  ).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Approve request' })).toBeDisabled();
  expect(mutations.changeStatus).not.toHaveBeenCalled();
});

it('validates missing stops for approval and saves an unmatched request on hold with a reason', async () => {
  const user = userEvent.setup();
  const onClose = renderRequest({
    ...request,
    preferredRouteId: null,
    requestedPickupStopId: null,
    requestedDropStopId: null,
  });

  await user.click(screen.getByRole('button', { name: 'Review & Approve' }));
  expect(await screen.findByText('Select a stop')).toBeVisible();
  expect(mutations.changeStatus).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Put on hold' }));
  const dialog = await screen.findByRole('dialog', { name: 'Put Request on Hold' });
  await user.click(within(dialog).getByRole('button', { name: 'Put on hold' }));
  expect(within(dialog).getByText('Enter a reason')).toBeVisible();

  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Reason' }), {
    target: { value: 'Waiting for a stop' },
  });
  await user.click(within(dialog).getByRole('button', { name: 'Put on hold' }));
  expect(mutations.edit).toHaveBeenCalledWith({
    applicationId: request.id,
    academicYearId: 'year-1',
    body: expect.objectContaining({
      initialStatus: TransportStatus.Hold,
      remarks: 'Waiting for a stop',
      preferredRouteId: undefined,
    }),
  });
  expect(mutations.changeStatus).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledOnce();
});
