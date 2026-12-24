'use client';

import type { RootState } from 'src/redux/store';
import type { Board, Medium } from 'src/types/school';
import type { StudentTransportWorkflowAction } from 'src/screens/transport/ApplicationManagement/Components/student-transport-workflow';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Alert } from '@mui/material';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { hasGrantedPermission } from 'src/utils/permissions';
import { studentPermissions } from 'src/constants/student-menu';
import { financePermissions } from 'src/constants/finance-menu';
import { formatStudentName } from 'src/utils/format-student-name';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useGetStudentTransportProfileQuery } from 'src/redux/transport/student-transport-profile-api';
import {
  transportRequestPermissions,
  transportAttendancePermissions,
} from 'src/constants/transport-menu';

import { StudentTransportProfilePanel } from './transport-profile';
import { StudentTransportHistoryDialog } from './student-transport-history-dialog';
import {
  profileIdentityMatches,
  buildStudentTransportProfileModel,
} from './student-transport-profile-model';

import type { StudentTabsComponentType } from '.';
import type { TransportHistoryKind } from './student-transport-history-dialog';

const StudentTransportWorkflow = dynamic(
  () => import('src/screens/transport/ApplicationManagement/Components/student-transport-workflow')
);
const DiscontinueStudentTransportDialog = dynamic(
  () =>
    import('src/screens/transport/ApplicationManagement/Components/discontinue-student-transport-dialog')
);

function StudentTransportScope({
  student,
  tabs,
  academicYearId,
}: StudentTabsComponentType & { academicYearId: string }) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const [workflow, setWorkflow] = useState<StudentTransportWorkflowAction | null>(null);
  const [history, setHistory] = useState<TransportHistoryKind | null>(null);
  const [discontinueAssignmentId, setDiscontinueAssignmentId] = useState<string | null>(null);
  const canRead =
    student.recordsAccess === 'Full' &&
    !student.maskedFields?.includes('Identity') &&
    hasGrantedPermission(permissions, studentPermissions.records.studentList) &&
    hasGrantedPermission(permissions, transportRequestPermissions.view);
  const canWrite = canRead && hasGrantedPermission(permissions, transportRequestPermissions.write);
  const query = useGetStudentTransportProfileQuery(
    canRead && academicYearId ? { academicYearId, studentId: student.studentId } : skipToken,
    { refetchOnMountOrArgChange: true, refetchOnFocus: true, refetchOnReconnect: true }
  );
  const errorStatus = query.error && 'status' in query.error ? query.error.status : undefined;
  const denied =
    errorStatus === 401 ||
    errorStatus === 403 ||
    (query.error && parseApiProblemDetail(query.error).errorCode === 'UserScope:AccessDenied');
  const data =
    canRead &&
    !query.isError &&
    profileIdentityMatches(query.currentData, student.studentId, academicYearId)
      ? query.currentData
      : undefined;
  const canManageYear = Boolean(data && data.asOfDate <= data.academicYearEnd);
  const activeAssignment = data?.assignment?.status === 'Active' ? data.assignment : undefined;
  const canEndAssignment = Boolean(
    canWrite &&
    canManageYear &&
    activeAssignment &&
    !activeAssignment.discontinuation &&
    data?.memberId &&
    !data.request &&
    !data.upcomingAssignment
  );
  const canChangeAssignment = canEndAssignment && student.status === 6;
  const showFinanceDetails = Boolean(
    data?.canViewFinance &&
    hasGrantedPermission(permissions, `${financePermissions.fees.structureAssign}.View`)
  );
  const canDiscontinue =
    canEndAssignment &&
    showFinanceDetails &&
    hasGrantedPermission(
      permissions,
      `${financePermissions.fees.structureAssign}.StopOptionalService`
    );
  const canViewFeeDetails = Boolean(
    showFinanceDetails &&
    tabs &&
    hasGrantedPermission(permissions, `${financePermissions.fees.collections}.View`)
  );
  const canViewAttendance = Boolean(
    data?.canViewAttendance &&
    hasGrantedPermission(permissions, transportAttendancePermissions.view)
  );
  const model =
    data &&
    buildStudentTransportProfileModel({
      ...data,
      canViewFinance: showFinanceDetails,
      canViewAttendance,
      journeys: canViewAttendance
        ? data.journeys
        : data.journeys.map((journey) => ({
            ...journey,
            attendanceAvailable: false,
            actualAt: null,
          })),
      attention: data.attention?.filter((issue) => {
        if (issue === 'FarePending' || issue === 'ActionRequired') return showFinanceDetails;
        if (issue === 'AttendanceFlagged') return canViewAttendance;
        return true;
      }),
    });

  const openRequest = (id: string, review = false) => {
    setHistory(null);
    setWorkflow({ type: review ? 'review' : 'view', requestId: id });
  };
  const openAssignment = (type: 'transfer' | 'change-stop' | 'change-service') => {
    if (!canChangeAssignment || !data?.memberId) return;
    setWorkflow({ type, memberId: data.memberId, service: activeAssignment?.service ?? undefined });
  };

  if (!canRead || denied) return <StudentTransportProfilePanel accessDenied />;
  if (!academicYearId)
    return <Alert severity="info">Select an academic year to see transport details.</Alert>;

  const boardName = currentYear?.boards?.find((board: Board) =>
    board.educationMediums?.some((medium: Medium) => medium.id === student.academicMediumId)
  )?.name;
  const applicationNumber = student.admissionOnboarding?.find(
    (item) => item.academicYearId === academicYearId
  )?.applicationNumber;

  return (
    <>
      <StudentTransportProfilePanel
        data={model}
        isLoading={query.isLoading || (query.isFetching && !data)}
        isFetching={query.isFetching}
        error={query.isError || (!query.isFetching && !query.isLoading && !data)}
        onRetry={() => query.refetch()}
        actions={
          data && {
            onNewRequest:
              canWrite &&
              canManageYear &&
              student.status === 6 &&
              !data.assignment &&
              !data.request &&
              !data.upcomingAssignment
                ? () => setWorkflow({ type: 'new' })
                : undefined,
            onReviewRequest:
              canWrite && canManageYear && student.status === 6
                ? (id) => openRequest(id, true)
                : undefined,
            onViewRequest: (id) => openRequest(id),
            onTransferRoute: canChangeAssignment ? () => openAssignment('transfer') : undefined,
            onChangeStop: canChangeAssignment ? () => openAssignment('change-stop') : undefined,
            onChangeService: canChangeAssignment
              ? () => openAssignment('change-service')
              : undefined,
            onDiscontinue: canDiscontinue
              ? (id) => {
                  if (id === activeAssignment?.id) setDiscontinueAssignmentId(id);
                }
              : undefined,
            discontinueUnavailableReason:
              canEndAssignment && !canDiscontinue
                ? 'Finance fee assignment view and stop-service permissions are required.'
                : undefined,
            onViewFee: canViewFeeDetails ? () => tabs?.setValue('finance') : undefined,
            onViewAssignments: () => setHistory('assignment'),
            onViewAttendance: canViewAttendance ? () => setHistory('attendance') : undefined,
            onViewRequests: () => setHistory('request'),
          }
        }
      />
      {history && model && (
        <StudentTransportHistoryDialog
          kind={history}
          entries={model.history ?? []}
          onClose={() => setHistory(null)}
          onOpenRequest={(id) => openRequest(id)}
        />
      )}
      {workflow && (
        <StudentTransportWorkflow
          academicYearId={academicYearId}
          student={{
            studentId: student.studentId,
            name: formatStudentName(student.firstName, student.middleName, student.lastName),
            grNumber: student.grNumber ?? (student.grNo == null ? null : String(student.grNo)),
            applicationNumber,
            boardName,
            mediumName: student.academicMediumName,
            standardName: [student.standardName, student.divisionName].filter(Boolean).join(' / '),
          }}
          action={workflow}
          onClose={() => {
            setWorkflow(null);
            query.refetch();
          }}
          onSuccess={() => query.refetch()}
          showFinanceDetails={showFinanceDetails}
        />
      )}
      {discontinueAssignmentId &&
        canDiscontinue &&
        activeAssignment?.id === discontinueAssignmentId &&
        data && (
          <DiscontinueStudentTransportDialog
            academicYearId={academicYearId}
            studentId={student.studentId}
            studentName={formatStudentName(student.firstName, student.middleName, student.lastName)}
            assignmentId={discontinueAssignmentId}
            minDate={data.asOfDate}
            maxDate={data.academicYearEnd}
            onSuccess={() => query.refetch()}
            onClose={() => {
              setDiscontinueAssignmentId(null);
              query.refetch();
            }}
          />
        )}
    </>
  );
}

export default function StudentTransportProfile({
  student,
  tabs,
  refetch,
}: StudentTabsComponentType) {
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id) ?? '';
  return (
    <StudentTransportScope
      key={`${student.studentId}:${academicYearId}`}
      student={student}
      tabs={tabs}
      refetch={refetch}
      academicYearId={academicYearId}
    />
  );
}
