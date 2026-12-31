import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { type DragEndEvent } from '@dnd-kit/core';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useSensor, useSensors, MouseSensor, TouchSensor, KeyboardSensor } from '@dnd-kit/core';
import {
  useGetExamRoomsQuery,
  useGetSeatLayoutQuery,
  useGetExamDivisionsQuery,
  useGetSeatingPlanDraftQuery,
  useGetSeatingPlanScopesQuery,
  useSaveSeatingPlanBulkMutation,
  useSaveSeatingPlanScopeMutation,
  useGetSeatAllocationStudentsQuery,
} from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/seat-allocationApi';

import { type Props } from './seating-page-props';
import { DEFAULT_ALLOCATION_RULES } from '../types';
import { autoAllocate } from '../utils/autoAllocate';
import { validateSeatingDraft } from '../utils/validate';
import { getUsableSeatCount } from '../utils/room-layout';
import { useSeatingDraft } from '../hooks/useSeatingDraft';
import {
  buildEmptyDraft,
  toSeatingStudents,
  toSeatingRoomLayout,
  toSeatingAssignments,
  upsertSeatingRoomLayout,
  toSaveSeatingPlanPayload,
  toSeatingStudentsFromAllocations,
} from '../utils/mappers';

import type {
  SeatingSeat,
  SeatingStudent,
  SeatingPlanScope,
  SeatingAssignment,
  SeatingPlanSubject,
  SeatingAllocationRules,
} from '../types';

export function useSeatingAllocation({
  examId,
  initialStandardId,
  onClose,
  onOpenReview,
  onDirtyStateChange,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canAutoAllocate = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.seatAllocation}.AutoAllocate`
  );
  const canPrint = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.seatAllocation}.Print`
  );

  const [division, setDivision] = useState(searchParams.get('divisionId') ?? '');
  const [activeRoomId, setActiveRoomId] = useState('');
  const roomNameByIdRef = useRef(new Map<string, string>());

  const [multiSelectedIds, setMultiSelectedIds] = useState<Set<string>>(new Set());
  const [rulesOpen, setRulesOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(searchParams.get('seatingPlanId') ?? '');
  const [scopeDialogOpen, setScopeDialogOpen] = useState(false);
  const [scopeName, setScopeName] = useState('');
  const [scopeSubjectIds, setScopeSubjectIds] = useState<string[]>([]);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const scopeModeStorageKey = `seating-plan-scope-mode:${examId}`;
  const [isSubjectWiseMode, setIsSubjectWiseMode] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.localStorage.getItem(scopeModeStorageKey) === 'subject-wise'
  );
  const [scopeModeInitialized, setScopeModeInitialized] = useState(
    () => typeof window !== 'undefined' && window.localStorage.getItem(scopeModeStorageKey) !== null
  );

  // ── Queries via useQueryAndMutation (skill § 4.1) ───────────────────────
  const {
    data: divisionsData,
    isLoading: isDivisionsLoading,
    isFetching: isDivisionsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamDivisionsQuery,
    params: { examId, standardId: initialStandardId },
    options: { skip: !examId },
  });

  const {
    data: scopesData,
    isLoading: isScopesLoading,
    isFetching: isScopesFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatingPlanScopesQuery,
    params: { examId },
    options: { skip: !examId },
  });

  const {
    data: roomsData,
    isLoading: isRoomsLoading,
    isFetching: isRoomsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamRoomsQuery,
    params: { examId, divisionId: division, seatingPlanId: selectedPlanId },
    options: { skip: !examId || !division || !selectedPlanId },
  });

  const {
    data: studentsData,
    isLoading: isStudentsLoading,
    isFetching: isStudentsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatAllocationStudentsQuery,
    params: { examId, divisionId: division, seatingPlanId: selectedPlanId },
    options: { skip: !examId || !division || !selectedPlanId },
  });

  const {
    data: seatLayoutData,
    isLoading: isSeatLayoutLoading,
    isFetching: isSeatLayoutFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatLayoutQuery,
    params: { examId, divisionId: division, roomId: activeRoomId, seatingPlanId: selectedPlanId },
    options: { skip: !examId || !division || !activeRoomId || !selectedPlanId },
  });

  const {
    data: planDraftData,
    isLoading: isPlanDraftLoading,
    isFetching: isPlanDraftFetching,
    isSuccess: isPlanDraftSuccess,
    isError: isPlanDraftError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatingPlanDraftQuery,
    params: { examId, seatingPlanId: selectedPlanId },
    options: { skip: !examId || !selectedPlanId },
  });

  // ── Combined loading flags for queries (only show skeletons when data is missing) ──
  const isScopesDataLoading = (isScopesLoading || isScopesFetching) && !scopesData;
  const isDivisionsDataLoading = (isDivisionsLoading || isDivisionsFetching) && !divisionsData;
  const isRoomsDataLoading = (isRoomsLoading || isRoomsFetching) && !roomsData;
  // Student data stays visible during a same-query background refresh. The seat-layout
  // skeleton intentionally appears for every layout request, including the refetch caused
  // by saving a draft, so stale seat assignments are never presented as current.
  const isStudentsDataLoading = (isStudentsLoading || isStudentsFetching) && !studentsData;
  const isSeatLayoutDataLoading = isSeatLayoutLoading || isSeatLayoutFetching;
  const isPlanDraftDataLoading = (isPlanDraftLoading || isPlanDraftFetching) && !planDraftData;

  // Keep the full workspace skeleton mounted through the dependent bootstrap sequence.
  // The draft query is skipped until a plan is selected, so checking only its loading flag
  // creates a brief false/loading/false transition and exposes the empty workspace.
  const isInitialLoading =
    isScopesDataLoading ||
    isDivisionsDataLoading ||
    !selectedPlanId ||
    (!isPlanDraftSuccess && !isPlanDraftError);

  // Room results are division-scoped. Retain their labels so switching divisions or
  // subject-wise plans cannot let a late layout response expose an internal room UUID.
  useEffect(() => {
    (roomsData?.items || []).forEach((room: { id?: string; roomName?: string }) => {
      if (room.id && room.roomName) roomNameByIdRef.current.set(room.id, room.roomName);
    });
  }, [roomsData]);

  // ── Mutations via useQueryAndMutation (skill § 4.2) ─────────────────────
  const [saveSeatingPlanScope, { isLoading: isSavingScope }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveSeatingPlanScopeMutation,
  });

  const [saveSeatingPlanBulk, { isLoading: isSavingBulk }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveSeatingPlanBulkMutation,
  });

  const allSubjectScope = useMemo(
    () => (scopesData?.items || []).find((scope: SeatingPlanScope) => scope.scopeType === 0),
    [scopesData?.items]
  );

  useEffect(() => {
    if (scopeModeInitialized || !scopesData) return;
    const hasSubjectWisePlans = (scopesData.items || []).some(
      (scope: SeatingPlanScope) => scope.scopeType !== 0
    );
    setIsSubjectWiseMode(hasSubjectWisePlans);
    window.localStorage.setItem(
      scopeModeStorageKey,
      hasSubjectWisePlans ? 'subject-wise' : 'all-subjects'
    );
    setScopeModeInitialized(true);
  }, [scopesData, scopeModeInitialized, scopeModeStorageKey]);

  const seatingPlanOptions = useMemo(() => {
    const allItems = scopesData?.items || [];
    const subjectWiseItems = allItems.filter((scope: SeatingPlanScope) => scope.scopeType !== 0);
    if (isSubjectWiseMode && subjectWiseItems.length > 0) {
      return subjectWiseItems;
    }
    if (allSubjectScope) {
      return [allSubjectScope];
    }
    return allItems;
  }, [scopesData?.items, isSubjectWiseMode, allSubjectScope]);

  useEffect(() => {
    if (seatingPlanOptions.length) {
      const exists = seatingPlanOptions.some(
        (s: SeatingPlanScope) => s.seatingPlanId === selectedPlanId
      );
      if (!selectedPlanId || !exists) {
        setSelectedPlanId(seatingPlanOptions[0].seatingPlanId);
      }
    }
  }, [seatingPlanOptions, selectedPlanId]);

  useEffect(() => {
    if (divisionsData?.items?.length) {
      const exists = divisionsData.items.some(
        (d: { id: string; roomName?: string }) => d.id === division
      );
      if (!division || !exists) {
        setDivision(divisionsData.items[0].id);
        setActiveRoomId('');
      }
    }
  }, [divisionsData, division]);

  useEffect(() => {
    if (roomsData?.items?.length) {
      const exists = roomsData.items.some(
        (r: { id: string; roomName?: string }) => r.id === activeRoomId
      );
      if (!activeRoomId || !exists) {
        setActiveRoomId(roomsData.items[0].id);
      }
    }
  }, [roomsData, activeRoomId]);

  const { draft, setDraft, actions, canUndo, canRedo } = useSeatingDraft(buildEmptyDraft(examId));

  const isSaving = isSavingBulk;

  const selectedScope = (scopesData?.items || []).find(
    (scope: SeatingPlanScope) => scope.seatingPlanId === selectedPlanId
  );
  const isPublished =
    selectedScope?.status === 5 || planDraftData?.status === 5 || draft.status === 'published';
  const selectedPlanIsLocked = !!selectedScope?.isLocked || isPublished;
  const selectedPlanHasAllocations = (selectedScope?.allocatedStudents ?? 0) > 0;
  const isSubjectWiseActive =
    isSubjectWiseMode || (!!selectedScope && selectedScope.scopeType !== 0);
  const subjectWiseSubjectOwners = useMemo(() => {
    const owners = new Map<string, SeatingPlanScope>();
    (scopesData?.items || [])
      .filter((scope: SeatingPlanScope) => scope.scopeType !== 0)
      .forEach((scope: SeatingPlanScope) => {
        scope.subjects.forEach((subject: SeatingPlanSubject) =>
          owners.set(subject.examSubjectId, scope)
        );
      });
    return owners;
  }, [scopesData?.items]);
  const allSubjectPlanWithAllocations = useMemo(
    () =>
      (scopesData?.items || []).find(
        (scope: SeatingPlanScope) => scope.scopeType === 0 && scope.allocatedStudents > 0
      ),
    [scopesData?.items]
  );

  // Keep the host (workspace drawer) in sync so close actions can be intercepted
  // with an unsaved-changes confirmation instead of silently discarding the draft.
  useEffect(() => {
    onDirtyStateChange?.(!!draft.isDirty);
  }, [draft.isDirty, onDirtyStateChange]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const assignmentBySeat = useMemo(() => {
    const map = new Map<string, SeatingAssignment>();
    draft.assignments.forEach((a) => {
      if (a.roomId === activeRoomId) map.set(a.seatId, a);
    });
    return map;
  }, [draft.assignments, activeRoomId]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (selectedPlanIsLocked) return;
      const { active, over } = event;
      if (!over) return;
      const activeData = active.data.current as
        | { type: 'student'; student?: SeatingStudent }
        | { type: 'assigned-seat'; assignment?: SeatingAssignment }
        | undefined;
      const overData = over.data.current as
        { type: string; seat?: SeatingSeat; roomId?: string } | undefined;
      if (
        !activeData ||
        overData?.type !== 'seat' ||
        !overData.seat ||
        !overData.roomId ||
        overData.seat.isDisabled
      ) {
        return;
      }
      const existing = assignmentBySeat.get(overData.seat.seatId);
      if (activeData.type === 'assigned-seat') {
        const draggedAssignment = activeData.assignment;
        if (!draggedAssignment || draggedAssignment.seatId === overData.seat.seatId) return;
        if (existing && existing.studentId !== draggedAssignment.studentId) {
          actions.swapSeats(draggedAssignment.studentId, existing.studentId);
          return;
        }
        actions.moveStudent(draggedAssignment.studentId, overData.roomId, overData.seat);
        return;
      }

      if (!activeData.student) return;
      if (existing && existing.studentId !== activeData.student.studentId) {
        actions.assignStudent(activeData.student, overData.roomId, overData.seat);
        return;
      }
      const isAlreadyPlaced = draft.assignments.some(
        (a) => a.studentId === activeData.student!.studentId
      );
      if (isAlreadyPlaced) {
        actions.moveStudent(activeData.student.studentId, overData.roomId, overData.seat);
      } else {
        actions.assignStudent(activeData.student, overData.roomId, overData.seat);
      }
    },
    [assignmentBySeat, draft.assignments, actions, selectedPlanIsLocked]
  );

  // Merge server-persisted plan-level state once, on first load
  const [planLoaded, setPlanLoaded] = useState(false);
  useEffect(() => {
    setPlanLoaded(false);
    setActiveRoomId('');
    setDraft(buildEmptyDraft(examId));
  }, [selectedPlanId, examId, setDraft]);

  useEffect(() => {
    // RTK Query can retain the previous plan's data while the new plan request
    // is in flight. Never hydrate this workspace with a draft for another plan.
    if (planLoaded || !planDraftData || planDraftData.seatingPlanId !== selectedPlanId) return;
    setDraft((d) => ({
      ...d,
      examName: selectedScope?.name ?? d.examName,
      roomIds: planDraftData.roomIds ?? d.roomIds,
      allocationRules: planDraftData.allocationRulesJson
        ? JSON.parse(planDraftData.allocationRulesJson)
        : d.allocationRules,
      excludedStudentIds: planDraftData.excludedStudentIds ?? d.excludedStudentIds,
    }));
    setPlanLoaded(true);
  }, [planDraftData, planLoaded, selectedPlanId, selectedScope, setDraft]);

  // Load students into draft once per division
  useEffect(() => {
    if (!studentsData?.items) return;
    const specialIds = new Set(planDraftData?.specialRequirementStudentIds ?? []);
    setDraft((d) => ({
      ...d,
      divisionIds: division ? [division] : d.divisionIds,
      students: toSeatingStudents(studentsData.items).map((s) => ({
        ...s,
        hasSpecialRequirement: specialIds.has(s.studentId),
      })),
    }));
  }, [studentsData, division, planDraftData, setDraft]);

  // Merge active room layout + existing assignments into draft
  useEffect(() => {
    if (!activeRoomId || isSeatLayoutDataLoading || !seatLayoutData) return;
    const roomMeta = (roomsData?.items || []).find(
      (r: { id: string; roomName?: string }) => r.id === activeRoomId
    );
    const layout = toSeatingRoomLayout(
      seatLayoutData,
      activeRoomId,
      roomMeta?.roomName ?? roomNameByIdRef.current.get(activeRoomId) ?? activeRoomId
    );
    const loadedAssignments = toSeatingAssignments(seatLayoutData.items, activeRoomId);

    setDraft((d) => {
      const rooms = upsertSeatingRoomLayout(d.rooms, layout);
      const assignments = [
        ...d.assignments.filter((a) => a.roomId !== activeRoomId),
        ...loadedAssignments,
      ];
      const roomIds = d.roomIds.includes(activeRoomId) ? d.roomIds : [...d.roomIds, activeRoomId];
      return { ...d, rooms, assignments, roomIds };
    });
  }, [activeRoomId, seatLayoutData, isSeatLayoutDataLoading, roomsData, setDraft]);

  const currentDivisionRoomIds = useMemo(() => {
    const roomIds = new Set<string>(
      (roomsData?.items || []).map((room: { id: string }) => room.id).filter(Boolean)
    );

    // activeRoomId is cleared whenever the division changes. Until the new division's
    // first room is selected, hide any cached rooms from the previous division.
    return activeRoomId && roomIds.has(activeRoomId) ? roomIds : new Set<string>();
  }, [roomsData, activeRoomId]);

  const workspaceDraft = useMemo(
    () => ({
      ...draft,
      roomIds: draft.roomIds.filter((roomId) => currentDivisionRoomIds.has(roomId)),
      rooms: draft.rooms.filter((room) => currentDivisionRoomIds.has(room.roomId)),
      assignments: draft.assignments.filter((assignment) =>
        currentDivisionRoomIds.has(assignment.roomId)
      ),
    }),
    [draft, currentDivisionRoomIds]
  );

  const workspaceCounters = useMemo(() => {
    const eligibleStudents = workspaceDraft.students.filter(
      (student) => !workspaceDraft.excludedStudentIds.includes(student.studentId)
    );
    const assignedStudentIds = new Set(
      workspaceDraft.assignments.map((assignment) => assignment.studentId)
    );
    const allocatedCount = eligibleStudents.filter((student) =>
      assignedStudentIds.has(student.studentId)
    ).length;
    const totalStudents = eligibleStudents.length;

    return {
      totalStudents,
      allocatedCount,
      pendingCount: Math.max(0, totalStudents - allocatedCount),
      allocationProgress:
        totalStudents === 0 ? 0 : Math.round((allocatedCount / totalStudents) * 100),
    };
  }, [workspaceDraft]);

  const workspaceRoomUtilization = useMemo(
    () =>
      workspaceDraft.rooms.map((room) => {
        const occupied = workspaceDraft.assignments.filter(
          (assignment) => assignment.roomId === room.roomId
        ).length;
        const usable = getUsableSeatCount(room);
        return { roomId: room.roomId, roomName: room.roomName, occupied, usable };
      }),
    [workspaceDraft]
  );

  const validation = useMemo(() => validateSeatingDraft(workspaceDraft), [workspaceDraft]);
  const conflictStudentIds = useMemo(
    () =>
      new Set(
        [...validation.blockers, ...validation.warnings]
          .map((i) => i.studentId)
          .filter(Boolean) as string[]
      ),
    [validation]
  );
  const conflictSeatIds = useMemo(
    () =>
      new Set(
        [...validation.blockers, ...validation.warnings]
          .map((i) => i.seatId)
          .filter(Boolean) as string[]
      ),
    [validation]
  );

  const activeRoom = draft.rooms.find((r) => r.roomId === activeRoomId);
  const studentsById = useMemo(() => {
    const students = new Map(draft.students.map((student) => [student.studentId, student]));

    // Keep the queue scoped to the selected division, while resolving every occupied
    // seat from the room response (including students from other divisions/exams).
    toSeatingStudentsFromAllocations(seatLayoutData?.items).forEach((student) => {
      const existing = students.get(student.studentId);
      students.set(student.studentId, existing ? { ...student, ...existing } : student);
    });

    return students;
  }, [draft.students, seatLayoutData]);

  const emptySeats = workspaceDraft.rooms.reduce(
    (sum, r) =>
      sum +
      Math.max(
        0,
        r.seats.length - workspaceDraft.assignments.filter((a) => a.roomId === r.roomId).length
      ),
    0
  );
  const overallUtilization =
    workspaceDraft.rooms.length === 0
      ? 0
      : Math.round(
          (workspaceDraft.assignments.length /
            workspaceDraft.rooms.reduce((s, r) => s + (r.seats.length || r.capacity), 0 || 1)) *
            100
        );

  const handleSaveDraft = useCallback(async () => {
    if (selectedPlanIsLocked) return;
    if (!planDraftData || planDraftData.seatingPlanId !== selectedPlanId) {
      shikshaMitraToast.info({
        message: 'The selected seating plan is still loading. Please try again.',
      });
      return;
    }
    if (validation.blockers.length > 0) {
      shikshaMitraToast.error({
        message: `Resolve ${validation.blockers.length} seating issue${validation.blockers.length === 1 ? '' : 's'} before saving.`,
      });
      return;
    }
    try {
      const scopedRoomIds = new Set(draft.roomIds);
      await saveSeatingPlanBulk({
        examId,
        body: {
          seatingPlanId: selectedPlanId,
          name: planDraftData.name,
          scopeType: planDraftData.scopeType,
          examSubjectIds: planDraftData.examSubjectIds,
          roomIds: draft.roomIds,
          allocationRulesJson: JSON.stringify(draft.allocationRules),
          excludedStudentIds: draft.excludedStudentIds,
          specialRequirementStudentIds: draft.students
            .filter((s) => s.hasSpecialRequirement)
            .map((s) => s.studentId),
          lastKnownModifiedTime: planDraftData?.lastModifiedTime ?? null,
          // Only submit room layouts that are part of the current plan scope.
          // Cached room layouts from a previous subject must not be sent.
          rooms: draft.rooms
            .filter((room) => scopedRoomIds.has(room.roomId))
            .map((room) => ({
              roomId: room.roomId,
              students: toSaveSeatingPlanPayload(draft, room.roomId).students,
            })),
        },
      });
      setDraft((d) => ({ ...d, isDirty: false }));
      shikshaMitraToast.success({ message: 'Seating plan saved successfully.' });
    } catch (err: unknown) {
      const error = err as {
        data?: { error?: { message?: string }; detail?: string; message?: string };
      };
      shikshaMitraToast.error({
        message:
          error.data?.error?.message ||
          error.data?.detail ||
          error.data?.message ||
          'Failed to save seating plan draft.',
      });
    }
  }, [
    draft,
    examId,
    saveSeatingPlanBulk,
    planDraftData,
    selectedPlanId,
    setDraft,
    selectedPlanIsLocked,
    validation.blockers.length,
  ]);

  const handleConfirmReset = useCallback(() => {
    if (selectedPlanIsLocked || isPublished) return;

    // Reset subject-wise mode and return Seating Plan dropdown to All Subjects
    setIsSubjectWiseMode(false);
    window.localStorage.setItem(scopeModeStorageKey, 'all-subjects');
    if (allSubjectScope?.seatingPlanId) {
      setSelectedPlanId(allSubjectScope.seatingPlanId);
    } else if (scopesData?.items?.length) {
      const defaultScope =
        scopesData.items.find((s: SeatingPlanScope) => s.scopeType === 0) || scopesData.items[0];
      setSelectedPlanId(defaultScope.seatingPlanId);
    }

    // Reset local draft state in UI and mark dirty for manual Save Draft
    setDraft((d) => ({
      ...d,
      assignments: [],
      allocationRules: DEFAULT_ALLOCATION_RULES,
      excludedStudentIds: [],
      isDirty: true,
    }));

    setMultiSelectedIds(new Set());
    if (divisionsData?.items?.length) {
      setDivision(divisionsData.items[0].id);
    }
    setActiveRoomId('');
    setResetConfirmOpen(false);
    shikshaMitraToast.success({
      message: 'Seating plan has been reset. Click "Save Draft" to save changes.',
    });
  }, [
    selectedPlanIsLocked,
    isPublished,
    allSubjectScope,
    scopeModeStorageKey,
    scopesData?.items,
    setDraft,
    divisionsData?.items,
  ]);

  const handleAutoAllocatePreview = useCallback(
    (rules: SeatingAllocationRules) => {
      const result = autoAllocate(
        workspaceDraft.students,
        workspaceDraft.rooms,
        workspaceDraft.assignments,
        rules,
        workspaceDraft.excludedStudentIds
      );
      const studentIdSet = new Set(workspaceDraft.students.map((s) => s.studentId));
      const newlyAllocatedForThisScope = result.assignments.filter((a) =>
        studentIdSet.has(a.studentId)
      ).length;
      const totalEligible = workspaceDraft.students.filter(
        (s) => !workspaceDraft.excludedStudentIds.includes(s.studentId)
      ).length;
      const roomsUsed = new Set(result.assignments.map((a) => a.roomId)).size;
      const usableTotal = workspaceDraft.rooms.reduce(
        (s, r) => s + (r.seats.filter((se) => !se.isDisabled).length || r.capacity),
        0
      );
      return {
        totalStudents: totalEligible,
        allocated: newlyAllocatedForThisScope,
        roomsUsed,
        remaining: result.unallocatedStudentIds.length,
        emptySeats: Math.max(0, usableTotal - result.assignments.length),
        utilization:
          usableTotal === 0 ? 0 : Math.round((result.assignments.length / usableTotal) * 100),
      };
    },
    [workspaceDraft]
  );

  const applyAutoAllocate = useCallback(
    (appliedRules?: SeatingAllocationRules) => {
      if (selectedPlanIsLocked) return;
      const rulesToUse = appliedRules || draft.allocationRules;
      const result = autoAllocate(
        workspaceDraft.students,
        workspaceDraft.rooms,
        workspaceDraft.assignments,
        rulesToUse,
        workspaceDraft.excludedStudentIds
      );
      const otherDivisionAssignments = draft.assignments.filter(
        (assignment) => !currentDivisionRoomIds.has(assignment.roomId)
      );
      actions.applyAssignments(
        [...otherDivisionAssignments, ...result.assignments],
        'auto-allocate'
      );
      setDraft((d) => ({ ...d, allocationRules: rulesToUse }));
      shikshaMitraToast.success({ message: 'Auto-allocation applied.' });
    },
    [
      draft.assignments,
      draft.allocationRules,
      workspaceDraft,
      currentDivisionRoomIds,
      actions,
      setDraft,
      selectedPlanIsLocked,
    ]
  );

  const handleBulkAllocateSequential = useCallback(
    (studentIds: string[]) => {
      if (selectedPlanIsLocked) return;
      if (!activeRoom || studentIds.length === 0) return;
      const studentIdSet = new Set(studentIds);
      const existingOtherAssignments = draft.assignments.filter(
        (a) => !studentIdSet.has(a.studentId)
      );
      const occupiedSeatIds = new Set(existingOtherAssignments.map((a) => a.seatId));
      const freeSeats = activeRoom.seats.filter(
        (s) => !s.isDisabled && !s.isReserved && !occupiedSeatIds.has(s.seatId)
      );
      const next = [...existingOtherAssignments];
      studentIds.forEach((studentId, idx) => {
        const seat = freeSeats[idx];
        if (!seat) return;
        next.push({
          studentId,
          roomId: activeRoom.roomId,
          seatId: seat.seatId,
          seatNumber: seat.seatNumber,
          benchId: seat.benchId,
          assignedBy: 'manual',
        });
      });
      actions.applyAssignments(next, 'bulk-allocate');
      setMultiSelectedIds(new Set());
    },
    [activeRoom, draft.assignments, actions, selectedPlanIsLocked]
  );

  const handleToggleReserveSeat = useCallback(
    (roomId: string, seatNumber: number) => {
      if (selectedPlanIsLocked) return;
      setDraft((d) => ({
        ...d,
        rooms: d.rooms.map((room) =>
          room.roomId === roomId
            ? {
                ...room,
                seats: room.seats.map((seat) =>
                  seat.seatNumber === seatNumber ? { ...seat, isReserved: !seat.isReserved } : seat
                ),
              }
            : room
        ),
        isDirty: true,
      }));
    },
    [setDraft, selectedPlanIsLocked]
  );

  const handleCreatePlanScope = useCallback(
    async (values: { planName: string; subjectIds: string[] }) => {
      const subjects = scopesData?.availableSubjects || [];
      const chosenIds = values.subjectIds;
      if (!chosenIds.length) {
        shikshaMitraToast.error({ message: 'Please select at least one subject.' });
        return;
      }
      const ownedSubject = chosenIds.find((subjectId: string) =>
        subjectWiseSubjectOwners.has(subjectId)
      );
      if (ownedSubject) {
        shikshaMitraToast.error({
          message: 'One or more selected subjects already belong to another subject-wise plan.',
        });
        return;
      }
      try {
        const response = await saveSeatingPlanScope({
          examId,
          body: {
            name: values.planName.trim(),
            scopeType: chosenIds.length === subjects.length ? 0 : chosenIds.length === 1 ? 2 : 1,
            examSubjectIds: chosenIds,
          },
        }).unwrap();
        setIsSubjectWiseMode(true);
        window.localStorage.setItem(scopeModeStorageKey, 'subject-wise');
        setSelectedPlanId(response.seatingPlanId);
        setScopeDialogOpen(false);
        setScopeName('');
        setScopeSubjectIds([]);
        shikshaMitraToast.success({ message: 'Seating plan created successfully.' });
      } catch {
        shikshaMitraToast.error({ message: 'Failed to create seating plan.' });
      }
    },
    [
      scopesData?.availableSubjects,
      subjectWiseSubjectOwners,
      saveSeatingPlanScope,
      examId,
      scopeModeStorageKey,
    ]
  );

  const handleCreateIndividualScopes = async () => {
    if (isSubjectWiseMode) {
      setIsSubjectWiseMode(false);
      window.localStorage.setItem(scopeModeStorageKey, 'all-subjects');
      if (allSubjectScope?.seatingPlanId) {
        setSelectedPlanId(allSubjectScope.seatingPlanId);
      }
      return;
    }

    const subjects = scopesData?.availableSubjects || [];
    const missingSubjects = subjects.filter(
      (subject: SeatingPlanSubject) => !subjectWiseSubjectOwners.has(subject.examSubjectId)
    );
    if (!missingSubjects.length) {
      const firstExisting = (scopesData?.items || []).find(
        (scope: SeatingPlanScope) => scope.scopeType !== 0
      );
      if (firstExisting?.seatingPlanId) {
        setIsSubjectWiseMode(true);
        window.localStorage.setItem(scopeModeStorageKey, 'subject-wise');
        setSelectedPlanId(firstExisting.seatingPlanId);
      }
      return;
    }

    try {
      const created = await Promise.all(
        missingSubjects.map((subject: SeatingPlanSubject) =>
          saveSeatingPlanScope({
            examId,
            body: {
              name: subject.subjectName,
              scopeType: 2,
              examSubjectIds: [subject.examSubjectId],
            },
          }).unwrap()
        )
      );
      setIsSubjectWiseMode(true);
      window.localStorage.setItem(scopeModeStorageKey, 'subject-wise');
      if (created[0]?.seatingPlanId) setSelectedPlanId(created[0].seatingPlanId);
      shikshaMitraToast.success({ message: 'Subject-wise plans created successfully.' });
    } catch {
      shikshaMitraToast.error({ message: 'Failed to create subject-wise plans.' });
    }
  };
  return {
    examId,
    onClose,
    onOpenReview,
    router,
    canAutoAllocate,
    canPrint,
    division,
    setDivision,
    activeRoomId,
    setActiveRoomId,
    multiSelectedIds,
    setMultiSelectedIds,
    rulesOpen,
    setRulesOpen,
    selectedPlanId,
    setSelectedPlanId,
    scopeDialogOpen,
    setScopeDialogOpen,
    scopeName,
    scopeSubjectIds,
    resetConfirmOpen,
    setResetConfirmOpen,
    divisionsData,
    scopesData,
    roomsData,
    isScopesDataLoading,
    isDivisionsDataLoading,
    isRoomsDataLoading,
    isStudentsDataLoading,
    isSeatLayoutDataLoading,
    isPlanDraftDataLoading,
    isInitialLoading,
    isSavingScope,
    seatingPlanOptions,
    draft,
    actions,
    canUndo,
    canRedo,
    isSaving,
    selectedScope,
    isPublished,
    selectedPlanIsLocked,
    selectedPlanHasAllocations,
    isSubjectWiseActive,
    subjectWiseSubjectOwners,
    allSubjectPlanWithAllocations,
    sensors,
    handleDragEnd,
    workspaceDraft,
    workspaceCounters,
    workspaceRoomUtilization,
    validation,
    conflictStudentIds,
    conflictSeatIds,
    activeRoom,
    studentsById,
    emptySeats,
    overallUtilization,
    handleSaveDraft,
    handleConfirmReset,
    handleAutoAllocatePreview,
    applyAutoAllocate,
    handleBulkAllocateSequential,
    handleToggleReserveSeat,
    handleCreatePlanScope,
    handleCreateIndividualScopes,
  };
}
