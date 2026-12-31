'use client';

import type { RootState, AppDispatch } from 'src/redux/store';

import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useMemo, useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import CancelButton from 'src/components/cancel-button';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { academicPaths, academicPermissions } from 'src/constants/academic-menu';
import {
  seatAllocationApi,
  useGetExamRoomsQuery,
  useGetExamDivisionsQuery,
  useGetSeatingPlanDraftQuery,
  useGetSeatingPlanScopesQuery,
  usePublishSeatingPlanMutation,
  useFinalizeSeatingPlanMutation,
  useGetSeatAllocationStudentsQuery,
} from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/seat-allocationApi';

import { validateSeatingDraft } from '../utils/validate';
import { getUsableSeatCount } from '../utils/room-layout';
import SeatingExportActions from '../components/common/SeatingExportActions';
import StudentExceptionList from '../components/review/StudentExceptionList';
import RoomAllocationSummary from '../components/review/RoomAllocationSummary';
import SeatingReadinessBanner from '../components/review/SeatingReadinessBanner';
import { toSeatingStudents, toSeatingRoomLayout, toSeatingAssignments } from '../utils/mappers';

import type { SeatingRoomLayout, SeatingAssignment } from '../types';

interface Props {
  examId: string;
  standardId?: string;
  divisionId?: string;
  roomIds?: string[];
  seatingPlanId?: string;
  onBackToAllocation?: () => void;
}

export default function SeatingReviewPage({
  examId,
  standardId,
  divisionId: drawerDivisionId,
  roomIds: drawerRoomIds,
  seatingPlanId: drawerSeatingPlanId,
  onBackToAllocation,
}: Props) {
  const router = useRouter();
  const { permissions } = useSelector((state: RootState) => state.auth);
  const seatAllocationBase = academicPermissions.examination.seatAllocation;
  const canFinalize = hasGrantedPermission(permissions, `${seatAllocationBase}.Finalize`);
  const canPublish = hasGrantedPermission(permissions, `${seatAllocationBase}.Publish`);
  const publishConfirm = useBoolean();
  const canPrint = hasGrantedPermission(permissions, `${seatAllocationBase}.Print`);
  const dispatch = useDispatch<AppDispatch>();
  const searchParams = useSearchParams();
  const searchDivisionId = searchParams.get('divisionId') || '';
  const searchRoomIdsParam = searchParams.get('roomIds') || '';
  const requestedPlanId = drawerSeatingPlanId || searchParams.get('seatingPlanId') || '';
  const {
    currentData: scopes,
    isFetching: isScopeFetching,
    isError: isScopeError,
    refetch: retryScope,
  } = useGetSeatingPlanScopesQuery({ examId }, { skip: !examId || Boolean(requestedPlanId) });
  const seatingPlanId = requestedPlanId || scopes?.items?.[0]?.seatingPlanId || '';

  /**
   * Memoization Justification:
   * - Parses the URL room ids once per query string change.
   * - Prevents a fresh array from invalidating review-loading dependencies on every render.
   */
  const searchRoomIds = useMemo(
    () => searchRoomIdsParam.split(',').filter(Boolean),
    [searchRoomIdsParam]
  );

  const [rooms, setRooms] = useState<SeatingRoomLayout[]>([]);
  const [assignments, setAssignments] = useState<SeatingAssignment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [layoutError, setLayoutError] = useState(false);
  const [layoutAttempt, setLayoutAttempt] = useState(0);

  // ── Mutations via useQueryAndMutation (skill § 4.2) ───────────────────
  const [finalizeSeatingPlan, { isLoading: isFinalizing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useFinalizeSeatingPlanMutation,
  });

  const [publishSeatingPlan, { isLoading: isPublishing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePublishSeatingPlanMutation,
  });

  // ── Queries via useQueryAndMutation (skill § 4.1) ─────────────────────
  const {
    data: planDraftData,
    isLoading: isPlanLoading,
    isFetching: isPlanFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatingPlanDraftQuery,
    params: { examId, seatingPlanId },
    options: { skip: !examId || !seatingPlanId },
  });

  const {
    data: divisionsData,
    isLoading: isDivisionsLoading,
    isFetching: isDivisionsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamDivisionsQuery,
    params: { examId, standardId },
    options: { skip: !examId || !!drawerDivisionId || !!searchDivisionId },
  });

  const divisionId = drawerDivisionId || searchDivisionId || divisionsData?.items?.[0]?.id || '';

  // Combined loading flags (skill § 4.4) — isLoading || isFetching always
  const isPlanDataLoading = isScopeFetching || isPlanLoading || isPlanFetching;
  const isDivisionsDataLoading = isDivisionsLoading || isDivisionsFetching;

  /**
   * Memoization Justification:
   * - Keeps the effective room id array stable for review data loading hooks.
   */
  const {
    data: roomsData,
    isLoading: isRoomsLoading,
    isFetching: isRoomsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamRoomsQuery,
    params: { examId, divisionId, seatingPlanId },
    options: { skip: !examId || !divisionId || !seatingPlanId },
  });

  const {
    data: studentsData,
    isLoading: isStudentsLoading,
    isFetching: isStudentsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatAllocationStudentsQuery,
    params: { examId, divisionId, seatingPlanId },
    options: { skip: !examId || !divisionId || !seatingPlanId },
  });

  const isRoomsDataLoading = isRoomsLoading || isRoomsFetching;
  const isStudentsDataLoading = isStudentsLoading || isStudentsFetching;

  /**
   * Memoization Justification:
   * - Keeps the effective room id array stable for review data loading hooks.
   * - Prevents the downstream review draft memo/effect dependencies from changing on every render.
   * - The value may come from drawer props, URL params, fetched draft context, or division room fallback.
   */
  const roomIds = useMemo(
    () =>
      drawerRoomIds?.length
        ? drawerRoomIds
        : searchRoomIds.length
          ? searchRoomIds
          : planDraftData?.roomIds?.length
            ? planDraftData.roomIds
            : (roomsData?.items || [])
                .map((room: { id: string; roomName?: string }) => room.id)
                .filter(Boolean),
    [drawerRoomIds, searchRoomIds, planDraftData?.roomIds, roomsData]
  );

  const isLayoutLoading =
    isRoomsDataLoading || isDivisionsDataLoading || (roomIds.length > 0 && !loaded && !layoutError);

  useEffect(() => {
    setLoaded(false);
    setLayoutError(false);
    if (!examId || !divisionId || roomIds.length === 0 || !roomsData?.items) return;
    let cancelled = false;

    (async () => {
      const results = await Promise.all(
        roomIds.map((roomId: string) =>
          dispatch(
            seatAllocationApi.endpoints.getSeatLayout.initiate({
              examId,
              divisionId,
              roomId,
              seatingPlanId,
            })
          ).unwrap()
        )
      );
      if (cancelled) return;
      const loadedRooms: SeatingRoomLayout[] = [];
      const loadedAssignments: SeatingAssignment[] = [];
      results.forEach((seatLayoutData, idx: number) => {
        const roomId = roomIds[idx];
        const roomMeta = (roomsData.items || []).find(
          (r: { id: string; roomName?: string }) => r.id === roomId
        );
        loadedRooms.push(toSeatingRoomLayout(seatLayoutData, roomId, roomMeta?.roomName ?? roomId));
        loadedAssignments.push(...toSeatingAssignments(seatLayoutData.items, roomId));
      });
      setRooms(loadedRooms);
      setAssignments(loadedAssignments);
      setLoaded(true);
    })().catch(() => {
      if (!cancelled) setLayoutError(true);
    });

    // eslint-disable-next-line consistent-return
    return () => {
      cancelled = true;
    };
    // roomIds is derived fresh from searchParams each render; joining avoids infinite effect loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, divisionId, roomsData, dispatch, seatingPlanId, roomIds.join(','), layoutAttempt]);

  const students = useMemo(() => toSeatingStudents(studentsData?.items), [studentsData]);

  const draft = useMemo(
    () => ({
      examId,
      divisionIds: [divisionId],
      roomIds,
      students,
      rooms,
      assignments,
      allocationRules: {
        strategy: 'roll-number' as const,
        fillDirection: 'front-to-back' as const,
        leaveGap: false,
        mixDivisions: false,
        specialRequirementPriority: true,
      },
      excludedStudentIds: planDraftData?.excludedStudentIds ?? [],
      validation: { blockers: [], warnings: [] },
      status: 'in-progress' as const,
    }),
    [examId, divisionId, roomIds, students, rooms, assignments, planDraftData?.excludedStudentIds]
  );

  const validation = useMemo(() => validateSeatingDraft(draft), [draft]);

  const roomSummaries = useMemo(
    () =>
      rooms.map((room) => {
        const occupied = assignments.filter((a) => a.roomId === room.roomId).length;
        const usable = getUsableSeatCount(room);
        return {
          roomId: room.roomId,
          roomName: room.roomName,
          occupied,
          usable,
          empty: Math.max(0, usable - occupied),
          utilization: usable === 0 ? 0 : Math.round((occupied / usable) * 100),
        };
      }),
    [rooms, assignments]
  );

  const assignedIds = useMemo(() => new Set(assignments.map((a) => a.studentId)), [assignments]);
  const excludedIdsSet = useMemo(
    () => new Set(planDraftData?.excludedStudentIds ?? []),
    [planDraftData?.excludedStudentIds]
  );
  const unallocatedStudents = students.filter(
    (s) => !assignedIds.has(s.studentId) && !excludedIdsSet.has(s.studentId)
  );
  const excludedStudents = students.filter((s) => excludedIdsSet.has(s.studentId));
  const eligibleStudentsCount = students.length - excludedStudents.length;
  const allocationProgress =
    eligibleStudentsCount === 0 ? 0 : Math.round((assignedIds.size / eligibleStudentsCount) * 100);

  const handleBack = () => {
    if (onBackToAllocation) {
      onBackToAllocation();
      return;
    }
    const query = new URLSearchParams();
    if (divisionId) query.set('divisionId', divisionId);
    if (seatingPlanId) query.set('seatingPlanId', seatingPlanId);
    router.push(`/academic/seatallocation/${examId}/allocate?${query}`);
  };

  const handleFinalize = async () => {
    try {
      await finalizeSeatingPlan({ examId, seatingPlanId }).unwrap();
      shikshaMitraToast.success({ message: 'Seating plan finalized and locked.' });
      handleBack();
    } catch (err: unknown) {
      const e = err as {
        data?: { error?: { message?: string }; message?: string; detail?: string };
      };
      shikshaMitraToast.error({
        message:
          e?.data?.error?.message ||
          e?.data?.detail ||
          e?.data?.message ||
          'Could not finalize the seating plan.',
      });
    }
  };

  const handlePublish = async () => {
    try {
      await publishSeatingPlan({
        examId,
        seatingPlanId,
        body: { notifyStudents: true, notifyParents: true },
      }).unwrap();
      publishConfirm.onFalse();
      shikshaMitraToast.success({ message: 'Seating plan published successfully.' });
    } catch (err: unknown) {
      const e = err as {
        data?: { error?: { message?: string }; message?: string; detail?: string };
      };
      shikshaMitraToast.error({
        message:
          e?.data?.error?.message ||
          e?.data?.detail ||
          e?.data?.message ||
          'Could not publish the seating plan.',
      });
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        p: { xs: 1, sm: 2 },
        overflowY: 'auto',
      }}
    >
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Allocation Review"
        isBack
        onBack={handleBack}
        links={[
          { name: 'Academics', href: academicPaths.dashboard },
          { name: 'Examination' },
          { name: 'Seating Plan', href: '/academic/seatallocation' },
          { name: 'Review' },
        ]}
      />

      {isScopeError && (
        <Alert
          sx={{ mb: 2 }}
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={retryScope}>
              Retry
            </Button>
          }
        >
          Could not load the seating plans for this examination.
        </Alert>
      )}
      {isPlanDataLoading ? (
        <Skeleton variant="rounded" height={56} sx={{ mb: 2, borderRadius: 1 }} />
      ) : !layoutError && roomIds.length > 0 ? (
        <SeatingReadinessBanner
          blockers={validation.blockers.length}
          warnings={validation.warnings.length}
          allocationProgress={allocationProgress}
        />
      ) : null}

      {canPrint && (
        <Box sx={{ mb: 2 }}>
          <SeatingExportActions
            examId={examId}
            seatingPlanId={seatingPlanId}
            fileName={
              planDraftData?.examName
                ? `${planDraftData.examName} seating list`
                : 'Examination seating list'
            }
            disabled={isPlanDataLoading || !planDraftData}
          />
        </Box>
      )}

      <Typography variant="subtitle1" fontWeight={700} gutterBottom>
        Room Summary
      </Typography>
      {layoutError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              color="inherit"
              onClick={() => setLayoutAttempt((attempt) => attempt + 1)}
            >
              Retry
            </Button>
          }
        >
          Could not load the seating layout.
        </Alert>
      ) : !isLayoutLoading && !roomIds.length ? (
        <Alert severity="info">Select rooms in allocation to review this seating plan.</Alert>
      ) : (
        <RoomAllocationSummary rooms={roomSummaries} isLoading={isLayoutLoading} />
      )}

      <Typography variant="subtitle1" fontWeight={700} sx={{ mt: 3 }} gutterBottom>
        Student Exceptions
      </Typography>
      {layoutError ? null : isStudentsDataLoading || isLayoutLoading ? (
        <Stack spacing={1}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={48} sx={{ borderRadius: 1 }} />
          ))}
        </Stack>
      ) : (
        <StudentExceptionList
          unallocatedStudents={unallocatedStudents}
          excludedStudents={excludedStudents}
          onFix={handleBack}
        />
      )}

      <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1} sx={{ mt: 3 }}>
        <CancelButton buttonText="Back to Allocation" onClick={handleBack} />
        {!planDraftData?.isLocked ? (
          <SubmitButton
            buttonText={isFinalizing ? 'Finalizing…' : 'Finalize Seating Plan'}
            loading={isFinalizing}
            disabled={
              !canFinalize ||
              !seatingPlanId ||
              isLayoutLoading ||
              layoutError ||
              validation.blockers.length > 0 ||
              allocationProgress < 100 ||
              isFinalizing
            }
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            onClick={handleFinalize}
            type="button"
          />
        ) : canPublish && planDraftData.status !== 5 ? (
          <SubmitButton
            buttonText="Publish seating"
            disabled={isLayoutLoading || layoutError}
            startIcon={<Iconify icon={GlobalIcons.publish} />}
            onClick={publishConfirm.onTrue}
            type="button"
          />
        ) : null}
      </Stack>
      <ConfirmDialog
        open={publishConfirm.value}
        onClose={publishConfirm.onFalse}
        title="Publish Examination Seating?"
        icon="warning"
        content="Publishing locks the examination seating. Students and guardians may receive a notification according to the school's rules."
        action={
          <LoadingButton
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.publish} />}
            loading={isPublishing}
            onClick={handlePublish}
          >
            Publish seating
          </LoadingButton>
        }
      />
    </Box>
  );
}
