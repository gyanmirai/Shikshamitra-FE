import type { StudentTransportProfileData } from 'src/redux/transport/student-transport-profile-api';

import { it, expect } from 'vitest';
import {
  buildStudentTransportProfileRequest,
  buildStudentTransportDiscontinueRequest,
} from 'src/redux/transport/student-transport-profile-api';

import {
  profileIdentityMatches,
  buildStudentTransportProfileModel,
} from './student-transport-profile-model';

const selectedStudent = 'student-1';
const selectedYear = 'year-1';
const profile: StudentTransportProfileData = {
  studentId: selectedStudent,
  academicYearId: selectedYear,
  asOfDate: '2026-12-16',
  academicYearStart: '2026-04-01',
  academicYearEnd: '2027-03-31',
  timeZone: 'Asia/Kolkata',
  memberId: 'member-1',
  assignment: {
    id: 'assignment-1',
    memberId: 'member-1',
    routeId: 'route-1',
    routeName: 'Vesu – City Light',
    routeCode: 'TR-06',
    status: 'Active',
    service: 'Both',
    effectiveFrom: '2026-04-01',
  },
  journeys: [
    {
      direction: 'Pickup',
      serviceDate: '2026-12-16',
      fromName: 'City Light Stop',
      toName: 'School',
      fromTime: '07:15:00',
      toTime: '08:00:00',
      attendanceAvailable: true,
      attendanceStatus: 'DroppedOff',
      actualAt: '2026-12-16T02:32:00+00:00',
    },
  ],
  fee: { amount: 800, period: 'Monthly', model: 'StopBased', financeSyncStatus: 'Applied' },
  history: { assignments: [], requests: [], attendance: [] },
  canViewAttendance: true,
  canViewFinance: true,
  attention: [],
};

it('requests transport data only for the selected student and academic year', () => {
  expect(buildStudentTransportProfileRequest(profile)).toEqual({
    url: '/transport/student-profile/student-1',
    method: 'GET',
    params: { academicYearId: selectedYear },
  });
  expect(profileIdentityMatches(profile, selectedStudent, selectedYear)).toBe(true);
  expect(profileIdentityMatches(profile, 'other-student', selectedYear)).toBe(false);
  expect(profileIdentityMatches(profile, selectedStudent, 'other-year')).toBe(false);
});

it('uses scoped preview and confirmation endpoints with the inclusive service date', () => {
  const input = {
    studentId: selectedStudent,
    academicYearId: selectedYear,
    assignmentId: 'assignment-1',
    lastServiceDate: '2026-12-28',
    reason: 'Family relocation',
    requestId: 'request-id',
  };
  const { studentId, ...body } = input;
  expect(buildStudentTransportDiscontinueRequest(input, true)).toEqual({
    url: `/transport/student-profile/${studentId}/discontinue/preview`,
    method: 'POST',
    body,
  });
  expect(
    buildStudentTransportDiscontinueRequest({ ...input, previewToken: 'token' }, false)
  ).toEqual({
    url: `/transport/student-profile/${studentId}/discontinue`,
    method: 'POST',
    body: { ...body, previewToken: 'token' },
  });
});

it('displays the scheduled final service day and only authorized Finance review details', () => {
  const assignment = {
    ...profile.assignment!,
    discontinuation: {
      lastServiceDate: '2026-12-28',
      financeStatus: 'ReviewRequired' as const,
      reviewMessage: 'One protected installment needs Finance review.',
    },
  };
  const scheduled = {
    ...profile,
    assignment,
    history: { ...profile.history, assignments: [assignment] },
  };
  const view = buildStudentTransportProfileModel(scheduled);
  expect(view.assignment).toMatchObject({ status: 'active', lastServiceDate: '28/12/2026' });
  expect(view.history?.[0]).toMatchObject({
    status: 'End scheduled',
    date: '01/04/2026 – 28/12/2026',
  });
  expect(view.attention).toContain('One protected installment needs Finance review.');
  const restricted = buildStudentTransportProfileModel({ ...scheduled, canViewFinance: false });
  expect(restricted.assignment?.lastServiceDate).toBe('28/12/2026');
  expect(restricted.attention).toBeUndefined();
});

it('preserves authoritative fare and distinguishes planned and recorded journey times', () => {
  const view = buildStudentTransportProfileModel(profile);
  expect(view.assignment).toMatchObject({
    status: 'active',
    route: 'Vesu – City Light (TR-06)',
    service: 'Pickup & Drop',
    effectiveFrom: '01/04/2026',
    fee: { amount: 800, period: 'month', model: 'Stop-Based', financeStatus: 'Applied' },
    journeys: [
      {
        departureTime: '07:15 AM',
        arrivalTime: '08:00 AM',
        status: 'Dropped off',
        actualDetail: 'Dropped off · 16/12/2026 08:02',
      },
    ],
  });
});

it('preserves a pending request alongside active service and omits restricted money data', () => {
  const view = buildStudentTransportProfileModel({
    ...profile,
    canViewFinance: false,
    request: {
      id: 'request-1',
      status: 'Hold',
      submittedOn: '2026-12-15T20:00:00Z',
      service: 'Both',
      effectiveFrom: '2026-12-18',
      estimate: { amount: 500 },
    },
  });
  expect(view.assignment?.fee).toBeNull();
  expect(view.request).toMatchObject({
    status: 'hold',
    submittedOn: '16/12/2026',
    effectiveFrom: '18/12/2026',
    estimatedFare: null,
  });
  expect(view.attention).toBeUndefined();
});

it('does not fabricate journey times or a fare when no transport is assigned', () => {
  const view = buildStudentTransportProfileModel({
    ...profile,
    assignment: null,
    memberId: null,
    journeys: [],
    fee: null,
  });
  expect(view.assignment).toBeNull();
  expect(view.request).toBeNull();
  expect(view.history).toEqual([]);
  expect(view.attention).toBeUndefined();
});
