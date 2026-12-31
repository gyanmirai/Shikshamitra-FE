import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { useMemo, useEffect, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';

import { useSubstitutionData } from './useSubstitutionData';
import { resolveDutyActionErrorMessage } from './services/duty-actions';
import { DEFAULT_SUBSTITUTION_FILTERS } from './components/SubstitutionFilters';
import {
  createSubstitutionSegments,
  resolveAvailabilityTeacherSelection,
} from './services/create-substitution-action';
import {
  type CreateTeacherOrigin,
  type CreateSubstitutionOriginMode,
  createTeacherOriginFromAvailability,
} from './services/create-substitution-origin';
import {
  toMinutes,
  isOverlap,
  buildAudit,
  sourceValueMap,
  priorityValueMap,
  toDateTimeOffset,
  sourceTypeValueMap,
  mapApiSubstitution,
  defaultSubstitutionForm,
  mapApiTeacherAvailability,
  availabilityStatusValueMap,
  toAssignmentSourceFromAvailability,
} from './substitution-model';

import type {
  SubstitutionRow,
  AffectedLectureRow,
  SubstitutionStatus,
  AvailableTeacherRow,
  TeacherAvailabilityRow,
} from './substitutionData';

export function useSubstitutionActions() {
  const substitutionData = useSubstitutionData();
  const {
    substitutions,
    selectedSubstitutionId,
    actionRowId,
    setFilters,
    setSubstitutions,
    completeSubstitution,
    acknowledgeSubstitution,
    cancelSubstitution,
    setSelectedSubstitutionId,
    setSelectedTeacherId,
    setAssignRoom,
    setAssignRemarks,
    setAssignDialogOpen,
    selectedCreateLecture,
    setSubstitutionForm,
    substitutionForm,
    currentYear,
    setCreateSubmitType,
    setCreateSubmitted,
    suggestedTeacherRows,
    resetCreateSubstitution,
    medium,
    setCreateDialogOpen,
    cameFromAvailability,
    setAvailabilityDialogOpen,
    setCameFromAvailability,
    createSubstitution,
    selectedTeacherId,
    assignRoom,
    assignRemarks,
    assignSubstitute,
    setFormError,
    setCreateOriginMode,
    setCreateTeacherOrigin,
    setQuickSubstitution,
    setEmployeeSearchTerm,
    createTeacherOrigin,
    createOriginStartTime,
    createOriginEndTime,
    availabilityStartTimeStr,
    availabilityEndTimeStr,
    availabilityForm,
    setAvailabilitySubmitted,
    setAvailabilityError,
    teacherAvailability,
    setTeacherAvailability,
    createTeacherAvailability,
    createFormDirty,
    setCreateUnsavedConfirmOpen,
    availabilityFormDirty,
    setAvailabilityUnsavedConfirmOpen,
    createDialogOpen,
    createFormSnapshotRef,
    setCreateFormDirty,
    availabilityDialogOpen,
    availabilityFormSnapshotRef,
    setAvailabilityFormDirty,
  } = substitutionData;

  const selectedSubstitution = useMemo(
    () => substitutions.find((item) => item.id === selectedSubstitutionId),
    [selectedSubstitutionId, substitutions]
  );

  const actionRow = useMemo(
    () => substitutions.find((item) => item.id === actionRowId),
    [actionRowId, substitutions]
  );

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_SUBSTITUTION_FILTERS);
  }, [setFilters]);

  const updateSubstitution = useCallback(
    (id: string, updater: (row: SubstitutionRow) => SubstitutionRow) => {
      setSubstitutions((current) => current.map((item) => (item.id === id ? updater(item) : item)));
    },
    [setSubstitutions]
  );

  const updateSubstitutionStatus = useCallback(
    async (id: string, status: SubstitutionStatus) => {
      try {
        if (status === 'Completed') {
          const updated = await completeSubstitution(id).unwrap();
          updateSubstitution(id, () => mapApiSubstitution(updated));
        } else if (status === 'Acknowledged') {
          const updated = await acknowledgeSubstitution({ id }).unwrap();
          updateSubstitution(id, () => mapApiSubstitution(updated));
        } else if (status === 'Cancelled') {
          const updated = await cancelSubstitution({
            id,
            reason: 'Cancelled from board action.',
          }).unwrap();
          updateSubstitution(id, () => mapApiSubstitution(updated));
        } else {
          updateSubstitution(id, (item) => ({
            ...item,
            status,
            acknowledgementStatus: item.acknowledgementStatus,
            acknowledgedAt: item.acknowledgedAt,
            completedAt: item.completedAt,
            auditLog: [buildAudit(`Substitution marked as ${status}.`, 'Admin'), ...item.auditLog],
          }));
        }
        shikshaMitraToast.success({ message: `Substitution marked as ${status}.` });
      } catch (error) {
        const message = resolveDutyActionErrorMessage(error, `Unable to mark as ${status}.`);
        shikshaMitraToast.error({ message });
      }
    },
    [acknowledgeSubstitution, cancelSubstitution, completeSubstitution, updateSubstitution]
  );

  const openAssignDialog = useCallback(
    (id: string) => {
      setSelectedSubstitutionId(id);
      setSelectedTeacherId('');
      setAssignRoom('');
      setAssignRemarks('');
      setAssignDialogOpen(true);
    },
    [
      setAssignDialogOpen,
      setAssignRemarks,
      setAssignRoom,
      setSelectedSubstitutionId,
      setSelectedTeacherId,
    ]
  );

  const addSubstituteCoverage = (teacher: AvailableTeacherRow) => {
    if (teacher.conflictSeverity === 'Hard Block') return;

    const startTime = teacher.coverageStartTime || selectedCreateLecture?.startTime || '';
    const endTime = teacher.coverageEndTime || selectedCreateLecture?.endTime || '';
    if (!startTime || !endTime) return;

    setSubstitutionForm((current) => {
      const nextSelection = {
        teacherId: teacher.teacherId,
        teacherName: teacher.teacherName,
        startTime,
        endTime,
        score: teacher.score,
        isPartialCoverage: Boolean(teacher.isPartialCoverage),
      };
      const withoutSameTeacher = current.selectedSubstitutes.filter(
        (item) => item.teacherId !== teacher.teacherId
      );

      return {
        ...current,
        selectedSubstitutes: [...withoutSameTeacher, nextSelection].sort((first, second) =>
          first.startTime.localeCompare(second.startTime)
        ),
        substituteTeacherId: teacher.teacherId,
        substituteTeacherName: teacher.teacherName,
        assignmentSource: 'AI Suggested',
      };
    });
  };

  const createFieldErrors = useMemo(
    () => ({
      date: (() => {
        if (!substitutionForm.date) return 'Date is required';
        const dateVal = substitutionForm.date;
        if (!dayjs(dateVal).isValid()) return 'Date must be a valid date';
        if (dayjs(dateVal).isBefore(dayjs(), 'day')) return 'Date cannot be in the past';
        if (
          currentYear?.startDate &&
          dayjs(dateVal).isBefore(dayjs(currentYear.startDate), 'day')
        ) {
          return `Date must be on or after ${dayjs(currentYear.startDate).format('DD/MM/YYYY')}`;
        }
        if (currentYear?.endDate && dayjs(dateVal).isAfter(dayjs(currentYear.endDate), 'day')) {
          return `Date must be on or before ${dayjs(currentYear.endDate).format('DD/MM/YYYY')}`;
        }
        return '';
      })(),
      class: !substitutionForm.standardId && !substitutionForm.className ? 'Class is required' : '',
      division:
        !substitutionForm.divisionId && !substitutionForm.divisionName
          ? 'Division is required'
          : '',
      slot:
        !substitutionForm.timetableSlotSubjectId && !substitutionForm.period
          ? 'Lecture slot is required'
          : '',
      subject:
        !substitutionForm.subjectId && !substitutionForm.subjectName ? 'Subject is required' : '',
      originalTeacher:
        !substitutionForm.originalTeacherId && !substitutionForm.originalTeacherName
          ? 'Original teacher is required'
          : '',
      originalRoom:
        !substitutionForm.originalRoomId && !substitutionForm.roomName
          ? 'Original room is required'
          : '',
      reason: !substitutionForm.reason.trim() ? 'Reason is required' : '',
      substituteTeacher:
        substitutionForm.selectedSubstitutes.length === 0 ? 'Substitute teacher is required' : '',
    }),
    [substitutionForm, currentYear]
  );

  const handleCreateSubstitution = useCallback(async () => {
    setCreateSubmitType('assign');
    setCreateSubmitted(true);

    const hasBasicError =
      !!createFieldErrors.date ||
      !!createFieldErrors.class ||
      !!createFieldErrors.division ||
      !!createFieldErrors.slot ||
      !!createFieldErrors.subject ||
      !!createFieldErrors.originalTeacher ||
      !!createFieldErrors.originalRoom ||
      !!createFieldErrors.reason;

    if (hasBasicError) {
      return;
    }

    if (createFieldErrors.substituteTeacher) {
      return;
    }

    if (!substitutionForm.date) {
      return;
    }

    const payloadDate = toDateTimeOffset(substitutionForm.date.startOf('day'));

    const selectedTeachers = substitutionForm.selectedSubstitutes
      .map((selection) =>
        suggestedTeacherRows.find((teacher) => teacher.teacherId === selection.teacherId)
      )
      .filter(Boolean) as AvailableTeacherRow[];

    if (selectedTeachers.some((teacher) => teacher.hasConflict)) {
      shikshaMitraToast.error({
        message: 'One selected teacher has a hard conflict. Remove that teacher first.',
      });
      return;
    }

    try {
      const assignmentSegments = substitutionForm.selectedSubstitutes;
      const createdRows = await createSubstitutionSegments({
        segments: assignmentSegments,
        resetMutation: resetCreateSubstitution,
        create: (segment) =>
          createSubstitution({
            academicYearId: currentYear?.id || null,
            academicMediumId: medium?.id || null,
            date: payloadDate,
            standardId: substitutionForm.standardId || null,
            className: substitutionForm.className,
            divisionId: substitutionForm.divisionId || null,
            divisionName: substitutionForm.divisionName,
            timetableId: substitutionForm.timetableId || null,
            timetableSlotId: substitutionForm.timetableSlotId || null,
            timetableSlotSubjectId: substitutionForm.timetableSlotSubjectId || null,
            subjectId: substitutionForm.subjectId || null,
            period: substitutionForm.period,
            startTime: segment.startTime || substitutionForm.startTime,
            endTime: segment.endTime || substitutionForm.endTime,
            subjectName: substitutionForm.subjectName,
            originalTeacherId: substitutionForm.originalTeacherId || null,
            originalTeacherName: substitutionForm.originalTeacherName,
            originalRoomId: substitutionForm.originalRoomId || null,
            roomName: substitutionForm.roomName,
            reason: substitutionForm.reason,
            priority: priorityValueMap[substitutionForm.priority],
            source: sourceValueMap[substitutionForm.assignmentSource],
            acknowledgementRequired: substitutionForm.acknowledgementRequired,
            sendNotification: substitutionForm.sendNotification,
            substituteTeacherId: segment.teacherId,
            substituteTeacherName: segment.teacherName,
            assignedRoomId:
              substitutionForm.assignedRoomId || substitutionForm.originalRoomId || null,
            assignedRoomName: substitutionForm.assignedRoomName || substitutionForm.roomName,
            remarks: segment.isPartialCoverage
              ? `${substitutionForm.remarks || ''} Partial coverage ${segment.startTime}-${segment.endTime}.`.trim()
              : substitutionForm.remarks,
          }).unwrap(),
      });
      setSubstitutions((current) => [...createdRows.map(mapApiSubstitution), ...current]);
      setCreateDialogOpen(false);
      if (cameFromAvailability) {
        setAvailabilityDialogOpen(true);
        setCameFromAvailability(false);
      }
      shikshaMitraToast.success({
        message: 'Substitution coverage assigned and notification queued.',
      });
    } catch (error) {
      const message = resolveDutyActionErrorMessage(error, 'Unable to create substitution.');
      shikshaMitraToast.error({ message });
    } finally {
      setCreateSubmitType(null);
    }
  }, [
    setAvailabilityDialogOpen,
    setCameFromAvailability,
    setCreateDialogOpen,
    setCreateSubmitType,
    setCreateSubmitted,
    setSubstitutions,
    createSubstitution,
    resetCreateSubstitution,
    createFieldErrors,
    substitutionForm,
    suggestedTeacherRows,
    currentYear,
    medium,
    cameFromAvailability,
  ]);

  const handleAssignTeacher = useCallback(async () => {
    const selectedTeacher = suggestedTeacherRows.find(
      (teacher) => teacher.teacherId === selectedTeacherId
    );
    if (!selectedTeacher) {
      shikshaMitraToast.error({ message: 'Select an available substitute teacher.' });
      return;
    }

    if (selectedTeacher.hasConflict) {
      shikshaMitraToast.error({
        message: selectedTeacher.conflictReason || 'Teacher has a conflict.',
      });
      return;
    }

    try {
      const updated = await assignSubstitute({
        id: selectedSubstitutionId,
        substituteTeacherId: selectedTeacher.teacherId || null,
        substituteTeacherName: selectedTeacher.teacherName,
        assignedRoomName: assignRoom,
        remarks: assignRemarks,
        sendNotification: true,
      }).unwrap();
      updateSubstitution(selectedSubstitutionId, () => mapApiSubstitution(updated));
      setAssignDialogOpen(false);
      shikshaMitraToast.success({
        message: 'Substitute teacher assigned and notification queued.',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to assign substitute teacher.';
      shikshaMitraToast.error({ message });
    }
  }, [
    setAssignDialogOpen,
    assignRemarks,
    assignRoom,
    assignSubstitute,
    selectedSubstitutionId,
    selectedTeacherId,
    suggestedTeacherRows,
    updateSubstitution,
  ]);

  const openSubstitutionForLecture = (
    lecture: AffectedLectureRow,
    context: {
      availabilityDate: Dayjs;
      teacherId?: string | null;
      teacherName: string;
      reason: string;
      remarks?: string;
      sourceType: string;
      departmentName?: string;
      shiftName?: string;
      shiftStartTime?: string;
      shiftEndTime?: string;
      isFullDay?: boolean;
      availabilityStartTime?: string;
      availabilityEndTime?: string;
      openAsDrawer?: boolean;
    }
  ) => {
    const unavailableTeacher = resolveAvailabilityTeacherSelection(
      { teacherId: context.teacherId, teacherName: context.teacherName },
      { teacherId: lecture.teacherId, teacherName: lecture.teacherName }
    );

    setFormError('');
    setCreateOriginMode('teacher');
    setCreateTeacherOrigin({
      teacherId: unavailableTeacher.originalTeacherId,
      teacherName: unavailableTeacher.originalTeacherName,
      departmentName: context.departmentName || '',
      shiftName: context.shiftName || '',
      shiftStartTime: context.shiftStartTime || context.availabilityStartTime || lecture.startTime,
      shiftEndTime: context.shiftEndTime || context.availabilityEndTime || lecture.endTime,
      date: context.availabilityDate,
      startTime: context.availabilityStartTime || lecture.startTime,
      endTime: context.availabilityEndTime || lecture.endTime,
      isFullDay: context.isFullDay ?? false,
      reason: context.reason || 'Teacher Unavailable',
      remarks: context.remarks || '',
      sourceType: context.sourceType,
    });
    setSubstitutionForm({
      ...defaultSubstitutionForm,
      date: context.availabilityDate,
      standardId: lecture.standardId || '',
      divisionId: lecture.divisionId || '',
      timetableId: lecture.timetableId || '',
      timetableSlotId: lecture.timetableSlotId || '',
      timetableSlotSubjectId: lecture.slotSubjectId || '',
      subjectId: lecture.subjectId || '',
      originalTeacherId: unavailableTeacher.originalTeacherId,
      originalRoomId: lecture.roomId || '',
      assignedRoomId: lecture.roomId || '',
      startTime: lecture.startTime,
      endTime: lecture.endTime,
      className: lecture.className,
      divisionName: lecture.divisionName,
      period: lecture.period,
      subjectName: lecture.subjectName,
      originalTeacherName: unavailableTeacher.originalTeacherName,
      roomName: lecture.roomName,
      assignedRoomName: lecture.roomName,
      reason: context.reason || 'Teacher Unavailable',
      priority: 'High',
      remarks: context.remarks || '',
      acknowledgementRequired: true,
      sendNotification: true,
      notificationMethod: defaultSubstitutionForm.notificationMethod,
      autoReminderRule: defaultSubstitutionForm.autoReminderRule,
      assignmentSource: toAssignmentSourceFromAvailability(context.sourceType),
      substituteTeacherId: '',
      substituteTeacherName: '',
      selectedSubstitutes: [],
    });
    if (context.openAsDrawer) {
      setCameFromAvailability(true);
    } else {
      setCameFromAvailability(false);
    }
    setCreateDialogOpen(true);
  };

  const handleCreateSubstitutionFromAvailability = (row: TeacherAvailabilityRow) => {
    if (row.affectedLectureCount <= 0) {
      shikshaMitraToast.error({
        message: 'No affected lecture is available for this teacher.',
      });
      return;
    }

    const origin = createTeacherOriginFromAvailability(row);
    setQuickSubstitution({
      teacherId: origin.teacherId,
      teacherName: origin.teacherName,
      departmentName: origin.departmentName,
      date: toDateTimeOffset(origin.date),
      startTime: origin.startTime,
      endTime: origin.endTime,
      isFullDay: origin.isFullDay,
      reason: origin.reason,
      remarks: origin.remarks,
      source: sourceValueMap[toAssignmentSourceFromAvailability(origin.sourceType)],
      academicYearId: currentYear?.id || undefined,
      academicMediumId: medium?.id || undefined,
    });
  };

  const handleCreateOriginModeChange = (mode: CreateSubstitutionOriginMode) => {
    setCreateOriginMode(mode);
    setCreateSubmitted(false);
    setEmployeeSearchTerm('');
    setSubstitutionForm({
      ...defaultSubstitutionForm,
      date: mode === 'teacher' ? createTeacherOrigin.date : defaultSubstitutionForm.date,
      originalTeacherId: mode === 'teacher' ? createTeacherOrigin.teacherId : '',
      originalTeacherName: mode === 'teacher' ? createTeacherOrigin.teacherName : '',
      reason: mode === 'teacher' ? createTeacherOrigin.reason : defaultSubstitutionForm.reason,
      startTime: mode === 'teacher' ? createOriginStartTime : '',
      endTime: mode === 'teacher' ? createOriginEndTime : '',
      remarks: mode === 'teacher' ? createTeacherOrigin.remarks : '',
      assignmentSource:
        mode === 'teacher'
          ? toAssignmentSourceFromAvailability(createTeacherOrigin.sourceType)
          : defaultSubstitutionForm.assignmentSource,
    });
  };

  const handleCreateTeacherOriginChange = (patch: Partial<CreateTeacherOrigin>) => {
    const nextOrigin = { ...createTeacherOrigin, ...patch };
    const lectureContextChanged = [
      'teacherId',
      'teacherName',
      'date',
      'startTime',
      'endTime',
      'isFullDay',
    ].some((key) => key in patch);

    setCreateTeacherOrigin(nextOrigin);
    setSubstitutionForm((current) => ({
      ...(lectureContextChanged ? defaultSubstitutionForm : current),
      date: nextOrigin.date,
      originalTeacherId: nextOrigin.teacherId,
      originalTeacherName: nextOrigin.teacherName,
      reason: nextOrigin.reason,
      startTime: nextOrigin.startTime,
      endTime: nextOrigin.endTime,
      remarks: nextOrigin.remarks,
      assignmentSource: toAssignmentSourceFromAvailability(nextOrigin.sourceType),
    }));
    if (lectureContextChanged) setEmployeeSearchTerm('');
  };

  const handleCreateAffectedLectureSelect = (lecture: AffectedLectureRow) => {
    openSubstitutionForLecture(lecture, {
      availabilityDate: createTeacherOrigin.date || dayjs(),
      teacherId: createTeacherOrigin.teacherId,
      teacherName: createTeacherOrigin.teacherName,
      departmentName: createTeacherOrigin.departmentName,
      shiftName: createTeacherOrigin.shiftName,
      shiftStartTime: createTeacherOrigin.shiftStartTime,
      shiftEndTime: createTeacherOrigin.shiftEndTime,
      reason: createTeacherOrigin.reason,
      remarks: createTeacherOrigin.remarks,
      sourceType: createTeacherOrigin.sourceType,
      isFullDay: createTeacherOrigin.isFullDay,
      availabilityStartTime: createTeacherOrigin.startTime,
      availabilityEndTime: createTeacherOrigin.endTime,
    });
  };

  const availabilityStartTime = availabilityStartTimeStr;
  const availabilityEndTime = availabilityEndTimeStr;

  const availabilityFieldErrors = useMemo(
    () => ({
      teacherName: !availabilityForm.teacherName ? 'Select a teacher.' : '',
      availabilityDate: (() => {
        if (!availabilityForm.availabilityDate) return 'Select a date.';
        const dateVal = availabilityForm.availabilityDate;
        if (!dayjs(dateVal).isValid()) return 'Date must be a valid date.';
        if (dayjs(dateVal).isBefore(dayjs(), 'day')) return 'Date cannot be in the past.';
        if (
          currentYear?.startDate &&
          dayjs(dateVal).isBefore(dayjs(currentYear.startDate), 'day')
        ) {
          return `Date must be on or after ${dayjs(currentYear.startDate).format('DD/MM/YYYY')}`;
        }
        if (currentYear?.endDate && dayjs(dateVal).isAfter(dayjs(currentYear.endDate), 'day')) {
          return `Date must be on or before ${dayjs(currentYear.endDate).format('DD/MM/YYYY')}`;
        }
        return '';
      })(),
      reason: !availabilityForm.reason.trim() ? 'Reason is required.' : '',
      time:
        !availabilityForm.isFullDay &&
        toMinutes(availabilityEndTime) <= toMinutes(availabilityStartTime)
          ? 'End time must be later than start time.'
          : '',
    }),
    [availabilityForm, availabilityEndTime, availabilityStartTime, currentYear]
  );

  const hasAvailabilityFieldErrors = Object.values(availabilityFieldErrors).some(Boolean);

  const handleMarkUnavailable = useCallback(async () => {
    setAvailabilitySubmitted(true);
    if (hasAvailabilityFieldErrors || !availabilityForm.availabilityDate) {
      setAvailabilityError('Please fix the highlighted fields before saving.');
      return;
    }

    const startTime = availabilityStartTime;
    const endTime = availabilityEndTime;

    const date = availabilityForm.availabilityDate.format('YYYY-MM-DD');
    const payloadDate = toDateTimeOffset(availabilityForm.availabilityDate.startOf('day'));
    const overlapsExisting = teacherAvailability.some(
      (item) =>
        (item.teacherId && availabilityForm.teacherId
          ? item.teacherId === availabilityForm.teacherId
          : item.teacherName === availabilityForm.teacherName) &&
        item.availabilityDate === date &&
        isOverlap(startTime, endTime, item.startTime, item.endTime)
    );

    if (overlapsExisting) {
      setAvailabilityError(
        'Teacher is already marked unavailable for the selected date and time. Please choose a different time slot.'
      );
      return;
    }

    try {
      const created = await createTeacherAvailability({
        academicYearId: currentYear?.id || undefined,
        teacherId: availabilityForm.teacherId || undefined,
        teacherName: availabilityForm.teacherName,
        departmentName: availabilityForm.departmentName || 'Academic',
        availabilityDate: payloadDate,
        startTime,
        endTime,
        availabilityStatus: availabilityStatusValueMap[availabilityForm.availabilityStatus] ?? 0,
        sourceType: sourceTypeValueMap[availabilityForm.sourceType] ?? 0,
        reason: availabilityForm.reason,
        isFullDay: availabilityForm.isFullDay,
        notifyLeadership: availabilityForm.notifyLeadership,
        attachmentName: availabilityForm.attachmentName,
        remarks: availabilityForm.remarks,
      }).unwrap();
      setTeacherAvailability((current) => [mapApiTeacherAvailability(created), ...current]);
      setAvailabilityDialogOpen(false);
      shikshaMitraToast.success({
        message: `Teacher unavailability saved. ${created.affectedLectureCount} affected lecture(s) detected.`,
      });
    } catch (error) {
      const message = resolveDutyActionErrorMessage(error, 'Unable to save teacher availability.');
      setAvailabilityError(message);
    }
  }, [
    setAvailabilityDialogOpen,
    setAvailabilityError,
    setAvailabilitySubmitted,
    setTeacherAvailability,
    availabilityForm,
    availabilityStartTime,
    availabilityEndTime,
    hasAvailabilityFieldErrors,
    createTeacherAvailability,
    teacherAvailability,
    currentYear?.id,
  ]);

  const handleCloseCreateDialog = useCallback(() => {
    if (createFormDirty) {
      setCreateUnsavedConfirmOpen(true);
    } else {
      setCreateDialogOpen(false);
      if (cameFromAvailability) {
        setAvailabilityDialogOpen(true);
        setCameFromAvailability(false);
      }
    }
  }, [
    setAvailabilityDialogOpen,
    setCameFromAvailability,
    setCreateDialogOpen,
    setCreateUnsavedConfirmOpen,
    createFormDirty,
    cameFromAvailability,
  ]);

  const handleDiscardCreateDialog = useCallback(() => {
    setCreateUnsavedConfirmOpen(false);
    setCreateDialogOpen(false);
    if (cameFromAvailability) {
      setAvailabilityDialogOpen(true);
      setCameFromAvailability(false);
    }
  }, [
    setAvailabilityDialogOpen,
    setCameFromAvailability,
    setCreateDialogOpen,
    setCreateUnsavedConfirmOpen,
    cameFromAvailability,
  ]);

  const handleCloseAvailabilityDialog = useCallback(() => {
    if (availabilityFormDirty) {
      setAvailabilityUnsavedConfirmOpen(true);
    } else {
      setAvailabilityDialogOpen(false);
    }
  }, [setAvailabilityDialogOpen, setAvailabilityUnsavedConfirmOpen, availabilityFormDirty]);

  const handleDiscardAvailabilityDialog = useCallback(() => {
    setAvailabilityUnsavedConfirmOpen(false);
    setAvailabilityDialogOpen(false);
  }, [setAvailabilityDialogOpen, setAvailabilityUnsavedConfirmOpen]);

  useEffect(() => {
    if (createDialogOpen) {
      createFormSnapshotRef.current = JSON.stringify(substitutionForm);
      setCreateFormDirty(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createDialogOpen]);

  useEffect(() => {
    if (!createDialogOpen) return;
    setCreateFormDirty(JSON.stringify(substitutionForm) !== createFormSnapshotRef.current);
  }, [createFormSnapshotRef, setCreateFormDirty, substitutionForm, createDialogOpen]);

  useEffect(() => {
    if (availabilityDialogOpen) {
      availabilityFormSnapshotRef.current = JSON.stringify(availabilityForm);
      setAvailabilityFormDirty(false);
      setAvailabilitySubmitted(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availabilityDialogOpen]);

  useEffect(() => {
    if (!availabilityDialogOpen) return;
    setAvailabilityFormDirty(
      JSON.stringify(availabilityForm) !== availabilityFormSnapshotRef.current
    );
  }, [
    availabilityFormSnapshotRef,
    setAvailabilityFormDirty,
    availabilityForm,
    availabilityDialogOpen,
  ]);
  return {
    ...substitutionData,
    selectedSubstitution,
    actionRow,
    clearFilters,
    updateSubstitution,
    updateSubstitutionStatus,
    openAssignDialog,
    addSubstituteCoverage,
    createFieldErrors,
    handleCreateSubstitution,
    handleAssignTeacher,
    openSubstitutionForLecture,
    handleCreateSubstitutionFromAvailability,
    handleCreateOriginModeChange,
    handleCreateTeacherOriginChange,
    handleCreateAffectedLectureSelect,
    availabilityFieldErrors,
    handleMarkUnavailable,
    handleCloseCreateDialog,
    handleDiscardCreateDialog,
    handleCloseAvailabilityDialog,
    handleDiscardAvailabilityDialog,
  };
}
