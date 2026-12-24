'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { Alert, Box, Button, Skeleton } from '@mui/material';
import { hasGrantedPermission } from 'src/utils/permissions';
import { TransportStatus } from 'src/enums/trasnport-status';
import { transportPermissions, transportRequestPermissions } from 'src/constants/transport-menu';
import { useGetRouteStopDataQuery } from 'src/redux/transport/vehicle-management/routeStopApi';
import {
  normalizeApplicationRow,
  useGetTransportMemberQuery,
} from 'src/redux/transport/vehicle-management/member-manage-api';

import { isReviewable } from '../request-workflow';
import TransportRequestForm from './TransportRequestForm';
import RouteTransferDrawer from './route-transfer-drawer';
import { TransportDrawer } from '../../components/transport-form-drawer';
import TransportRequestDetail from './TransportApplicationDetails/TransportApplicationDetail';

import type { ITransportApplicationPayload } from '../type';

export type StudentTransportWorkflowAction =
  | { type: 'new' }
  | { type: 'review' | 'view'; requestId: string }
  | { type: 'transfer' | 'change-stop' | 'change-service'; memberId: string; service?: string };

export type StudentTransportWorkflowStudent = {
  studentId: string;
  name: string;
  grNumber?: string | null;
  applicationNumber?: string | null;
  boardName?: string | null;
  mediumName?: string | null;
  standardName?: string | null;
  photoUrl?: string | null;
};

type Props = {
  academicYearId: string;
  student: StudentTransportWorkflowStudent;
  action: StudentTransportWorkflowAction;
  onClose: () => void;
  onSuccess?: () => void;
  showFinanceDetails?: boolean;
};

function selectedStudent(
  student: StudentTransportWorkflowStudent,
  memberId?: string,
  service?: string
): ITransportApplicationPayload {
  return {
    ...student,
    photoUrl: student.photoUrl ?? undefined,
    sourceId: student.studentId,
    selectedStudent: student.studentId,
    memberType: 0,
    memberId,
    name: student.name,
    grNo: student.grNumber ?? '',
    class: student.standardName ?? '',
    division: '',
    rollNo: '',
    role: 'Student',
    contactNo: '',
    searchStop: '',
    pickupType: service ?? 'Both',
    landmark: '',
    areaLocality: '',
    status: TransportStatus.Pending,
    isStopExist: false,
  };
}

export default function StudentTransportWorkflow(props: Props) {
  const { academicYearId, student, action } = props;
  const recordId =
    'requestId' in action ? action.requestId : 'memberId' in action ? action.memberId : '';
  return (
    <StudentTransportWorkflowContent
      key={`${academicYearId}:${student.studentId}:${action.type}:${recordId}`}
      {...props}
    />
  );
}

function StudentTransportWorkflowContent({
  academicYearId,
  student,
  action,
  onClose,
  onSuccess,
  showFinanceDetails = false,
}: Props) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(permissions, transportRequestPermissions.view);
  const canWrite = hasGrantedPermission(permissions, transportRequestPermissions.write);
  const permitted = canView && (action.type === 'view' || canWrite);
  const requestId = 'requestId' in action ? action.requestId : undefined;
  const memberId = 'memberId' in action ? action.memberId : undefined;
  const query = useGetRouteStopDataQuery(
    permitted && requestId && academicYearId
      ? { applicationId: requestId, academicYearId }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const memberQuery = useGetTransportMemberQuery(
    permitted && memberId && academicYearId ? { memberId, academicYearId } : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const raw = query.currentData;
  const matchingRequest = Boolean(
    raw &&
    raw.studentId === student.studentId &&
    raw.id === requestId &&
    raw.memberType === 0 &&
    raw.academicYearId === academicYearId
  );
  const [loadedRequest, setLoadedRequest] = useState<ITransportApplicationPayload>();
  const request =
    loadedRequest ??
    (matchingRequest && !query.isFetching ? normalizeApplicationRow(raw) : undefined);
  if (request && !loadedRequest) setLoadedRequest(request);
  const [verifiedMember, setVerifiedMember] = useState(false);
  const member = memberQuery.currentData;
  if (
    !verifiedMember &&
    !memberQuery.isFetching &&
    member &&
    member.id === memberId &&
    member.studentId === student.studentId &&
    member.academicYearId === academicYearId &&
    member.memberType === 0 &&
    member.status === 0
  ) {
    setVerifiedMember(true);
  }

  function unavailable(message: string, retry?: () => void) {
    return (
      <TransportDrawer
        title="Transport Request"
        description="Manage this student’s transport request."
        onClose={onClose}
      >
        <Box sx={{ p: 2 }}>
          <Alert
            severity="error"
            action={
              retry ? (
                <Button color="inherit" onClick={retry}>
                  Retry
                </Button>
              ) : undefined
            }
          >
            {message}
          </Alert>
        </Box>
      </TransportDrawer>
    );
  }

  function loading() {
    return (
      <TransportDrawer
        title="Transport Request"
        description="Loading transport details."
        onClose={onClose}
      >
        <Box sx={{ p: 2 }} role="status" aria-label="Loading transport details">
          <Skeleton variant="rounded" height={120} />
        </Box>
      </TransportDrawer>
    );
  }

  if (!permitted || !academicYearId || !student.studentId) {
    return unavailable('You do not have access to this transport action.');
  }
  if ('requestId' in action && !requestId) {
    return unavailable('This transport request is no longer available.');
  }
  if ('memberId' in action && !action.memberId) {
    return unavailable('No active transport assignment is available.');
  }
  if (requestId) {
    if (!request && query.isError)
      return unavailable('Could not load the transport request.', () => query.refetch());
    if (!request && query.isFetching) return loading();
    if (!request)
      return unavailable('This transport request is no longer available for this student.');
    if (action.type === 'review' && !isReviewable(request.status))
      return unavailable('This request has already been reviewed. Refresh the student profile.');
  }
  if (memberId && !verifiedMember) {
    if (memberQuery.isError)
      return unavailable('Could not load the active transport assignment.', () =>
        memberQuery.refetch()
      );
    if (memberQuery.isFetching) return loading();
    return unavailable('No active transport assignment is available for this student.');
  }

  if (action.type === 'view' && request) {
    return (
      <TransportDrawer
        wide
        title="Transport Request Details"
        description="View this student’s transport request and review history."
        onClose={onClose}
      >
        <TransportRequestDetail
          academicYearId={academicYearId}
          request={request}
          showFinanceDetails={showFinanceDetails}
          canRetryFinance={canWrite && showFinanceDetails}
        />
      </TransportDrawer>
    );
  }

  const currentMember =
    'memberId' in action ? selectedStudent(student, action.memberId, action.service) : undefined;

  if (action.type === 'transfer' || (action.type === 'review' && request?.applicationType === 2)) {
    const transferSource = request ?? currentMember;
    if (!transferSource?.memberId)
      return unavailable('No active transport assignment is available.');
    return (
      <RouteTransferDrawer
        academicYearId={academicYearId}
        request={transferSource}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );
  }

  return (
    <TransportRequestForm
      academicYearId={academicYearId}
      request={request ?? currentMember}
      initialMember={action.type === 'new' ? selectedStudent(student) : undefined}
      changeStop={action.type === 'change-stop'}
      changeService={action.type === 'change-service'}
      canAddStop={hasGrantedPermission(permissions, 'Transport.StopManagement.Add')}
      canAttachStop={
        hasGrantedPermission(permissions, 'Transport.RouteManagement.Add') &&
        hasGrantedPermission(permissions, `${transportPermissions.routeManagement}.Publish`)
      }
      canAssignSeats={canWrite}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}
