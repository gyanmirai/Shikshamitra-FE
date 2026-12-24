import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';
import type {
  StudentTransportProfileData,
  StudentTransportProfileAssignment,
  StudentTransportDiscontinueInput,
  StudentTransportDiscontinueResult,
} from 'src/redux/transport/student-transport-profile-api';

import { TransportStatus } from 'src/enums/trasnport-status';

export const profileYearId = 'year-a';
export const profileStart = '2026-04-01';
export const profileEnd = '2027-03-31';
export const profileDate = '2026-12-24';

const studentIds = {
  active: 'student-profile-active',
  pending: 'student-profile-pending',
  empty: 'student-profile-empty',
  mismatch: 'student-profile-mismatch',
};
export type ProfileState = keyof typeof studentIds;

export const fixtureStudent = (state: ProfileState): StudentRecordProfile => ({
  id: studentIds[state],
  studentId: studentIds[state],
  firstName: 'Aarav',
  middleName: null,
  lastName: 'Patel',
  grNo: 2045,
  grNumber: 'GR-2045',
  rollNo: 12,
  standardId: 'class-6',
  standardName: 'Class 6',
  divisionId: 'division-a',
  divisionName: 'A',
  academicMediumId: 'medium-a',
  academicMediumName: 'English',
  status: 6,
  dateOfBirth: null,
  gender: null,
  academicYearId: profileYearId,
  recordsAccess: 'Full',
  hasPhoto: false,
});

const emptyProfile = (state: ProfileState): StudentTransportProfileData => ({
  studentId: studentIds[state],
  academicYearId: profileYearId,
  asOfDate: profileDate,
  academicYearStart: profileStart,
  academicYearEnd: profileEnd,
  timeZone: 'Asia/Kolkata',
  journeys: [],
  history: { assignments: [], requests: [], attendance: [] },
  canViewAttendance: true,
  canViewFinance: true,
});

const assignment: StudentTransportProfileAssignment = {
  id: 'assignment-current',
  memberId: 'member-active',
  routeId: 'route-current',
  routeName: 'Vesu – City Light',
  routeCode: 'TR-06',
  status: 'Active',
  service: 'Both',
  effectiveFrom: '2026-06-01',
};

const activeProfile: StudentTransportProfileData = {
  ...emptyProfile('active'),
  assignment,
  memberId: assignment.memberId,
  journeys: [
    {
      direction: 'Pickup',
      serviceDate: profileDate,
      fromName: 'City Light Stop',
      toName: 'School',
      fromTime: '07:15:00',
      toTime: '08:00:00',
      attendanceStatus: 'DroppedOff',
      actualAt: `${profileDate}T08:02:00+05:30`,
      attendanceAvailable: true,
      vehicleRegistration: 'GJ05 AB 1234',
      seatLabel: '12',
      driverName: 'Ramesh Patel',
      conductorName: 'Mahesh Shah',
    },
    {
      direction: 'Drop',
      serviceDate: profileDate,
      fromName: 'School',
      toName: 'Vesu Circle Stop',
      fromTime: '14:00:00',
      toTime: '14:30:00',
      attendanceStatus: 'Scheduled',
      attendanceAvailable: true,
      vehicleRegistration: 'GJ05 AB 5678',
      seatLabel: '08',
      driverName: 'Amit Desai',
      conductorName: 'Kiran Joshi',
    },
  ],
  fee: {
    amount: 800,
    period: 'Monthly',
    model: 'StopBased',
    financeSyncStatus: 'Applied',
    effectiveFrom: assignment.effectiveFrom,
  },
  attention: [],
  history: {
    assignments: [
      assignment,
      {
        id: 'assignment-previous',
        routeName: 'Previous school route',
        routeCode: 'TR-02',
        status: 'Ended',
        service: 'Both',
        effectiveFrom: '2026-04-01',
        effectiveTo: '2026-06-01',
      },
    ],
    requests: [],
    attendance: [
      {
        runId: 'run-active',
        memberId: 'member-active',
        scheduledTripId: 'trip-active',
        date: profileDate,
        direction: 'Pickup',
        status: 'DroppedOff',
      },
    ],
  },
};

const pendingRequest = {
  id: 'request-pending',
  status: 'Pending',
  service: 'Both',
  submittedOn: `${profileDate}T06:00:00Z`,
  effectiveFrom: '2027-01-01',
  routeName: 'Vesu – City Light',
  pickupStopName: 'City Light Stop',
  dropStopName: 'Vesu Circle Stop',
  estimate: { amount: 800, period: 'Monthly', model: 'StopBased' },
};

let savedEmptyRequest: StudentTransportProfileData['request'];
let discontinuedProfile: StudentTransportProfileData | undefined;
let discontinuationPreview: StudentTransportDiscontinueInput | undefined;

export function fixtureDiscontinue(
  studentId: string,
  body: Omit<StudentTransportDiscontinueInput, 'studentId'> & { previewToken?: string },
  preview: boolean
): StudentTransportDiscontinueResult | undefined {
  if (studentId !== studentIds.active || body.academicYearId !== profileYearId ||
      body.assignmentId !== assignment.id || body.lastServiceDate !== '2026-12-31' ||
      body.reason !== 'QA transport discontinuation' || !body.requestId || discontinuedProfile) {
    return undefined;
  }
  const result: StudentTransportDiscontinueResult = {
    assignmentId: assignment.id, lastServiceDate: body.lastServiceDate,
    effectiveEndDate: '2027-01-01', canConfirm: true, financeStatus: 'ReviewRequired',
    cancelledInstallmentCount: 2, cancelledAmount: 1600,
    retainedInstallmentCount: 1, retainedAmount: 800,
    reviewMessage: 'Paid installment retained for Finance review.', previewToken: 'fixture-preview-token',
  };
  if (preview) {
    discontinuationPreview = { ...body, studentId };
    return result;
  }
  if (body.previewToken !== result.previewToken || !discontinuationPreview ||
      discontinuationPreview.requestId !== body.requestId) return undefined;
  const endingAssignment: StudentTransportProfileAssignment = {
    ...assignment, effectiveTo: result.effectiveEndDate,
    discontinuation: { lastServiceDate: body.lastServiceDate, financeStatus: result.financeStatus,
      retainedInstallmentCount: result.retainedInstallmentCount, reviewMessage: result.reviewMessage },
  };
  discontinuedProfile = { ...activeProfile, assignment: endingAssignment,
    history: { ...activeProfile.history, assignments: [endingAssignment, ...activeProfile.history.assignments.slice(1)] } };
  return result;
}

export function fixtureProfile(studentId: string): StudentTransportProfileData | undefined {
  if (studentId === studentIds.active) return discontinuedProfile ?? activeProfile;
  if (studentId === studentIds.mismatch) return activeProfile;
  if (studentId === studentIds.pending)
    return {
      ...emptyProfile('pending'),
      request: pendingRequest,
      history: { assignments: [], requests: [pendingRequest] },
    };
  if (studentId === studentIds.empty)
    return {
      ...emptyProfile('empty'),
      request: savedEmptyRequest ?? null,
      history: { assignments: [], requests: savedEmptyRequest ? [savedEmptyRequest] : [] },
    };
  return undefined;
}

export function saveFixtureRequest(body: {
  studentId?: string;
  memberType?: number;
  pickupType?: string;
}) {
  if (body.studentId !== studentIds.empty || body.memberType !== 0 || savedEmptyRequest)
    return undefined;
  savedEmptyRequest = {
    id: 'request-created',
    status: 'Pending',
    service: body.pickupType ?? 'Both',
    submittedOn: `${profileDate}T07:00:00Z`,
  };
  return { id: savedEmptyRequest.id };
}

export function fixtureRequest(requestId: string) {
  const state =
    requestId === pendingRequest.id
      ? 'pending'
      : requestId === savedEmptyRequest?.id
        ? 'empty'
        : null;
  if (!state) return undefined;
  const student = fixtureStudent(state);
  return {
    id: requestId,
    studentId: student.studentId,
    sourceId: student.studentId,
    academicYearId: profileYearId,
    memberType: 0,
    status: TransportStatus.Pending,
    applicationType: 0,
    name: `${student.firstName} ${student.lastName}`,
    grNumber: student.grNumber,
    boardName: 'CBSE',
    mediumName: student.academicMediumName,
    standardName: student.standardName,
    pickupType: 'Both',
    ...(state === 'pending' && {
      requestedPickupStopId: 'stop-city-light',
      requestedPickupStopName: pendingRequest.pickupStopName,
      requestedDropStopId: 'stop-vesu-circle',
      requestedDropStopName: pendingRequest.dropStopName,
      requestedStartDate: pendingRequest.effectiveFrom,
      preferredRouteId: assignment.routeId,
      estimatedFeeAmount: pendingRequest.estimate.amount,
    }),
  };
}

export function fixtureRouteOptions(pickupStopId: string, dropStopId: string) {
  return pickupStopId === 'stop-city-light' && dropStopId === 'stop-vesu-circle'
    ? [
        {
          routeId: assignment.routeId,
          routeName: assignment.routeName,
          routeCode: assignment.routeCode,
          canAssign: true,
          serviceCoverage: 'Both',
          capacity: 30,
          occupiedSeats: 10,
          remainingSeats: 20,
          estimatedFeeAmount: pendingRequest.estimate.amount,
          feePeriod: pendingRequest.estimate.period,
          pricingModel: pendingRequest.estimate.model,
        },
      ]
    : [];
}
