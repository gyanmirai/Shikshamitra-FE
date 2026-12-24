import { transportType, financeModuleType, studentAdmissionType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

export type StudentTransportProfileScope = { studentId: string; academicYearId: string };
export type StudentTransportDiscontinuationFinanceStatus =
  'Ready' | 'NoFee' | 'ReviewRequired' | 'Blocked';

export type StudentTransportDiscontinuation = {
  lastServiceDate: string;
  financeStatus?: StudentTransportDiscontinuationFinanceStatus | null;
  retainedInstallmentCount?: number | null;
  reviewMessage?: string | null;
};

export type StudentTransportDiscontinueInput = StudentTransportProfileScope & {
  assignmentId: string;
  lastServiceDate: string;
  reason: string;
  requestId: string;
};

export type StudentTransportDiscontinueResult = {
  assignmentId: string;
  lastServiceDate: string;
  effectiveEndDate: string;
  canConfirm: boolean;
  financeStatus: StudentTransportDiscontinuationFinanceStatus;
  cancelledInstallmentCount: number;
  cancelledAmount: number;
  retainedInstallmentCount: number;
  retainedAmount: number;
  reviewMessage?: string | null;
  blockedReason?: string | null;
  previewToken?: string | null;
};

export type StudentTransportProfileFee = {
  amount?: number | null;
  period?: string | null;
  model?: string | null;
  effectiveFrom?: string | null;
  financeSyncStatus?: string | null;
};

export type StudentTransportProfileAssignment = {
  id: string;
  memberId: string;
  applicationId?: string | null;
  routeId: string;
  routeName: string | null;
  routeCode?: string | null;
  status: 'Active' | 'Scheduled' | 'Ended';
  effectiveFrom: string;
  effectiveTo?: string | null;
  service?: string | null;
  pickupStopId?: string | null;
  pickupStopName?: string | null;
  dropStopId?: string | null;
  dropStopName?: string | null;
  discontinuation?: StudentTransportDiscontinuation | null;
};

export type StudentTransportProfileJourney = {
  direction: 'Pickup' | 'Drop';
  serviceDate: string;
  scheduledTripId?: string | null;
  fromName?: string | null;
  toName?: string | null;
  fromTime?: string | null;
  toTime?: string | null;
  vehicleRegistration?: string | null;
  seatLabel?: string | null;
  driverName?: string | null;
  conductorName?: string | null;
  attendanceStatus?: string | null;
  actualAt?: string | null;
  attendanceAvailable: boolean;
};

export type StudentTransportProfileRequest = {
  id: string;
  status: string;
  applicationType?: string | null;
  submittedOn: string;
  effectiveFrom?: string | null;
  service?: string | null;
  routeName?: string | null;
  pickupStopName?: string | null;
  dropStopName?: string | null;
  estimate?: StudentTransportProfileFee | null;
};

export type StudentTransportProfileData = StudentTransportProfileScope & {
  asOfDate: string;
  academicYearStart: string;
  academicYearEnd: string;
  timeZone?: string | null;
  memberId?: string | null;
  assignment?: StudentTransportProfileAssignment | null;
  upcomingAssignment?: StudentTransportProfileAssignment | null;
  journeys: StudentTransportProfileJourney[];
  request?: StudentTransportProfileRequest | null;
  fee?: StudentTransportProfileFee | null;
  attention?: string[] | null;
  history: {
    assignments: Pick<
      StudentTransportProfileAssignment,
      | 'id'
      | 'routeName'
      | 'routeCode'
      | 'effectiveFrom'
      | 'effectiveTo'
      | 'service'
      | 'status'
      | 'discontinuation'
    >[];
    requests: {
      id: string;
      status: string;
      applicationType?: string | null;
      submittedOn: string;
      reviewedAt?: string | null;
    }[];
    attendance?:
      | {
          runId: string;
          memberId: string;
          scheduledTripId: string;
          date: string;
          direction: 'Pickup' | 'Drop';
          status: string;
          boardedAt?: string | null;
          droppedAt?: string | null;
          flagged?: boolean;
        }[]
      | null;
  };
  canViewAttendance: boolean;
  canViewFinance: boolean;
};

export const buildStudentTransportProfileRequest = ({
  studentId,
  academicYearId,
}: StudentTransportProfileScope) => ({
  url: `/transport/student-profile/${encodeURIComponent(studentId)}`,
  method: 'GET',
  params: { academicYearId },
});

export const buildStudentTransportDiscontinueRequest = (
  { studentId, ...body }: StudentTransportDiscontinueInput & { previewToken?: string },
  preview: boolean
) => ({
  url: `/transport/student-profile/${encodeURIComponent(studentId)}/discontinue${preview ? '/preview' : ''}`,
  method: 'POST',
  body,
});

const unwrapDiscontinue = (
  response: StudentTransportDiscontinueResult | { data: StudentTransportDiscontinueResult }
) => ('data' in response ? response.data : response);

const studentTransportProfileApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getStudentTransportProfile: builder.query<
      StudentTransportProfileData,
      StudentTransportProfileScope
    >({
      query: buildStudentTransportProfileRequest,
      transformResponse: (
        response: StudentTransportProfileData | { data: StudentTransportProfileData }
      ) => ('data' in response ? response.data : response),
      providesTags: [
        transportType.member,
        transportType.routeManagement,
        transportType.routeStop,
        transportType.stopManagement,
        transportType.seatAllocations,
        transportType.seatLayouts,
        transportType.vehicleManagement,
        transportType.driverConductorData,
        transportType.transportAttendance,
        transportType.feeConfiguration,
      ],
    }),
    previewStudentTransportDiscontinuation: builder.mutation<
      StudentTransportDiscontinueResult,
      StudentTransportDiscontinueInput
    >({
      query: (input) => buildStudentTransportDiscontinueRequest(input, true),
      transformResponse: unwrapDiscontinue,
    }),
    discontinueStudentTransport: builder.mutation<
      StudentTransportDiscontinueResult,
      StudentTransportDiscontinueInput & { previewToken: string }
    >({
      query: (input) => buildStudentTransportDiscontinueRequest(input, false),
      transformResponse: unwrapDiscontinue,
      invalidatesTags: (result, _error, { studentId, academicYearId }) =>
        result
          ? [
              transportType.member,
              transportType.routeStop,
              transportType.seatAllocations,
              transportType.transportAttendance,
              transportType.transportDashboard,
              transportType.transportReports,
              transportType.feeDues,
              studentAdmissionType.studentAdmission,
              financeModuleType.feeCollection,
              financeModuleType.feeDetails,
              {
                type: financeModuleType.studentFeeAssignment,
                id: `${academicYearId}:student:${studentId}`,
              },
              { type: financeModuleType.studentFeeAssignment, id: `${academicYearId}:students` },
            ]
          : [],
    }),
  }),
});

export const {
  useGetStudentTransportProfileQuery,
  usePreviewStudentTransportDiscontinuationMutation,
  useDiscontinueStudentTransportMutation,
} = studentTransportProfileApi;
