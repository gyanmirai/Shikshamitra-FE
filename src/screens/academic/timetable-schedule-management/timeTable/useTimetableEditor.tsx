import type { TimeSlot, DayOfWeek } from 'src/components/timetable/types';
import type { TimetableValidationIssue } from 'src/components/timetable/timetableValidationIssues';

import { useFormik } from 'formik';
import { useMemo, useState, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { extractTimetableApiIssues } from 'src/components/timetable/timetableValidationIssues';
import {
  useCreateTimetableMutation,
  useValidateTimetableMutation,
  useGetTimetableByStandardDivisionQuery,
} from 'src/redux/academicAPI/timetableApi/timetableManagementApi';

import { createValidationIssue, getTimetableApiErrorMessage } from './timetable-validation';

export function useTimetableEditor({
  selectedClass,
  classId,
  selectedDivision,
  standardId,
  divisionId,
  onClose,
  setIsDirty,
  timetableStatus,
}: {
  selectedClass: string;
  classId: string;
  selectedDivision: string;
  standardId: string;
  divisionId: string;
  onClose: () => void;
  setIsDirty: (dirty: boolean) => void;
  timetableStatus: number | null;
}) {
  const {
    data: slotConfigData,
    isLoading: isSlotConfigLoading,
    isFetching: isSlotConfigFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetTimetableByStandardDivisionQuery,
    params: { standardId: classId, divisionId, includeDraft: true },
    options: {
      skip: !classId || !divisionId,
    },
  });
  const [createTimetable, { isLoading: isSubmitting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateTimetableMutation,
  });
  const [validateTimetable, { isLoading: isValidating }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useValidateTimetableMutation,
  });

  const transformSlotsToPayload = useCallback(
    (slots: Record<DayOfWeek, TimeSlot[]>, status: number) => {
      const dayNameMap: Record<DayOfWeek, string> = {
        MONDAY: 'Monday',
        TUESDAY: 'Tuesday',
        WEDNESDAY: 'Wednesday',
        THURSDAY: 'Thursday',
        FRIDAY: 'Friday',
        SATURDAY: 'Saturday',
      };

      const timetable: Record<string, unknown[]> = {};

      (Object.keys(slots) as DayOfWeek[]).forEach((day) => {
        const apiDay = dayNameMap[day];
        timetable[apiDay] = slots[day].map((slot, index) => ({
          sequence: slot.sequence ?? index,
          startTime: slot.startTime,
          endTime: slot.endTime,
          type: slot.type === 'LECTURE' ? 0 : 1,
          breakType: slot.breakType === 'SHORT' ? 0 : slot.breakType === 'LUNCH' ? 1 : 0,
          subjectType: slot.subjectType ?? 0,
          electiveGroupId: slot.electiveGroupId ?? null,
          subjects: (slot.subjects ?? []).map((s) => ({
            subjectId: s.subjectId,
            teacherId: s.teacherId ?? '',
            roomId: s.roomId ?? '',
          })),
        }));
      });

      return { status, timetable };
    },
    []
  );

  const handleSubmit = useCallback(
    async (slots: Record<DayOfWeek, TimeSlot[]>, status: number) => {
      try {
        const body = transformSlotsToPayload(slots, status);
        await createTimetable({ standardId, divisionId, body }).unwrap();
        const draftMessage =
          timetableStatus === 2
            ? 'Draft saved. The published timetable remains active.'
            : 'Timetable saved as draft.';
        shikshaMitraToast.success({
          message: status === 1 ? draftMessage : 'Timetable published successfully.',
        });
        setIsDirty(false);
        onClose();
        return true;
      } catch (error) {
        shikshaMitraToast.error({
          message: getTimetableApiErrorMessage(error),
        });
        return false;
      }
    },
    [
      createTimetable,
      divisionId,
      onClose,
      setIsDirty,
      standardId,
      timetableStatus,
      transformSlotsToPayload,
    ]
  );

  // API returns type as integers (1 = LECTURE, 0 = BREAK). Transform to string
  // values the rest of the frontend (DayColumn counts, slotSummary, etc.) expects.
  const initialSlots = useMemo(() => {
    const empty = {
      MONDAY: [],
      TUESDAY: [],
      WEDNESDAY: [],
      THURSDAY: [],
      FRIDAY: [],
      SATURDAY: [],
    } as Record<DayOfWeek, TimeSlot[]>;
    if (!slotConfigData?.days) return empty;
    return Object.fromEntries(
      Object.entries(slotConfigData.days).map(([day, daySlots]) => [
        day,
        (daySlots as { type: number; breakType?: number }[]).map((slot) => ({
          ...slot,
          type: slot.type === 0 ? 'LECTURE' : 'BREAK',
          breakType: slot.breakType === 0 ? 'SHORT' : slot.breakType === 1 ? 'LUNCH' : 'SHORT',
        })),
      ])
    ) as Record<DayOfWeek, TimeSlot[]>;
  }, [slotConfigData?.days]);

  const formik = useFormik<{ slots: Record<DayOfWeek, TimeSlot[]> }>({
    initialValues: {
      slots: initialSlots,
    },
    enableReinitialize: true,
    onSubmit: (values) => {
      // eslint-disable-next-line no-console
    },
  });

  const subjects = useMemo(
    () =>
      (
        slotConfigData?.subjectSummary as
          | {
              subjectAssignmentId: string;
              electiveGroupId?: string;
              electiveGroupName?: string;
              color: string;
              totalSlots: number;
              subjects: { subjectId: string; subjectName: string }[];
            }[]
          | undefined
      )?.map((subject) => {
        const resolvedId = subject?.electiveGroupId
          ? subject?.electiveGroupId
          : subject?.subjects?.[0]?.subjectId;
        return {
          ...subject,
          id: resolvedId,
          subjectId: resolvedId,
          name:
            (subject?.electiveGroupId
              ? subject?.subjects?.length === 1
                ? subject?.subjects?.[0]?.subjectName
                : subject?.electiveGroupName
              : subject?.subjects?.[0]?.subjectName) || '',
          color: subject?.color,
          defaultDuration: 60,
          totalLectures: subject?.totalSlots,
        };
      }) || [],
    [slotConfigData]
  );

  // Real-time slot summary
  const slotSummary = useMemo(() => {
    let filled = 0;
    let total = 0;
    Object.values(formik.values.slots).forEach((daySlots) => {
      (daySlots as TimeSlot[]).forEach((slot) => {
        if (slot.type === 'LECTURE') {
          total += 1;
          if ((slot.subjects && slot.subjects.length > 0) || slot.subjectId) filled += 1;
        }
      });
    });
    return { filled, total, remaining: total - filled };
  }, [formik.values.slots]);

  const subjectProgress = useMemo(() => {
    let completed = 0;
    const total = subjects.length;

    subjects.forEach((subject) => {
      const subjectKey = subject.electiveGroupId || subject.subjectId;
      let count = 0;
      Object.values(formik.values.slots).forEach((daySlots) => {
        (daySlots as TimeSlot[]).forEach((slot) => {
          const key = slot.electiveGroupId || slot.subjectId || slot.subjects?.[0]?.subjectId;
          if (key === subjectKey) count += 1;
        });
      });
      if (count === subject.totalLectures) completed += 1;
    });

    return { completed, total };
  }, [subjects, formik.values.slots]);

  const assignmentProgress = useMemo(() => {
    let totalFilledSubjects = 0;
    let teacherAssigned = 0;
    let roomAssigned = 0;

    Object.values(formik.values.slots).forEach((daySlots) => {
      (daySlots as TimeSlot[]).forEach((slot) => {
        if (slot.type === 'LECTURE') {
          const slotSubs = slot.subjects || [];
          totalFilledSubjects += slotSubs.length;
          slotSubs.forEach((sub) => {
            if (sub.teacherId) teacherAssigned += 1;
            if (sub.roomId) roomAssigned += 1;
          });
        }
      });
    });

    return {
      totalFilledSubjects,
      teacherAssigned,
      roomAssigned,
    };
  }, [formik.values.slots]);

  const { slots: timetableSlots } = formik.values;

  /**
   * Memoization Justification:
   * Conflict detection traverses every subject, teacher and room in the weekly grid.
   * Recompute only when the editable slot collection changes.
   */
  const conflicts = useMemo(() => {
    const warnings: string[] = [];
    (Object.keys(timetableSlots) as DayOfWeek[]).forEach((day) => {
      (timetableSlots[day] || []).forEach((slot) => {
        if (!slot.subjects || slot.subjects.length < 2) return;

        const teacherIds = slot.subjects.map((s) => s.teacherId).filter(Boolean);
        const seenTeachers = new Set<string>();
        teacherIds.forEach((id) => {
          if (id && seenTeachers.has(id)) {
            warnings.push(
              `${day.charAt(0) + day.slice(1).toLowerCase()}: Same teacher double-booked at ${slot.startTime}–${slot.endTime}`
            );
          } else if (id) {
            seenTeachers.add(id);
          }
        });

        const roomIds = slot.subjects.map((s) => s.roomId).filter(Boolean);
        const seenRooms = new Set<string>();
        roomIds.forEach((id) => {
          if (id && seenRooms.has(id)) {
            warnings.push(
              `${day.charAt(0) + day.slice(1).toLowerCase()}: Same room double-booked at ${slot.startTime}–${slot.endTime}`
            );
          } else if (id) {
            seenRooms.add(id);
          }
        });
      });
    });
    return [...new Set(warnings)];
  }, [timetableSlots]);

  const editorDisplayStatus = useMemo(() => {
    if (conflicts.length > 0) return 'Conflict Found';
    const teacherPending =
      assignmentProgress.totalFilledSubjects - assignmentProgress.teacherAssigned;
    const roomPending = assignmentProgress.totalFilledSubjects - assignmentProgress.roomAssigned;
    if (slotSummary.filled === slotSummary.total && teacherPending === 0 && roomPending === 0) {
      return 'Ready to Publish';
    }
    if (slotSummary.filled > 0) return 'In Progress';
    return 'Draft';
  }, [conflicts, assignmentProgress, slotSummary]);

  const [validationResult, setValidationResult] = useState<{
    passed: boolean;
    conflicts: TimetableValidationIssue[];
    emptySlots: number;
    incompleteSubjects: TimetableValidationIssue[];
  } | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);

  const handleValidate = useCallback(async () => {
    const errors: TimetableValidationIssue[] = conflicts.map((conflict) =>
      createValidationIssue('Timetable conflict', conflict)
    );
    let emptySlots = 0;

    Object.values(formik.values.slots).forEach((daySlots) => {
      (daySlots as TimeSlot[]).forEach((slot) => {
        if (slot.type === 'LECTURE') {
          if (!slot.subjectId && (!slot.subjects || slot.subjects.length === 0)) {
            emptySlots += 1;
          }
        }
      });
    });

    if (emptySlots > 0) {
      errors.push(
        createValidationIssue(
          'Empty period slots found',
          `${emptySlots} lecture slot${emptySlots > 1 ? 's are' : ' is'} still empty.`,
          { Slots: String(emptySlots) }
        )
      );
    }

    const incompleteSubjects: TimetableValidationIssue[] = [];
    subjects.forEach((subject) => {
      const subjectKey = subject.electiveGroupId || subject.subjectId;
      let count = 0;
      Object.values(formik.values.slots).forEach((daySlots) => {
        (daySlots as TimeSlot[]).forEach((slot) => {
          const key = slot.electiveGroupId || slot.subjectId || slot.subjects?.[0]?.subjectId;
          if (key === subjectKey) count += 1;
        });
      });
      if (count < subject.totalLectures) {
        incompleteSubjects.push(
          createValidationIssue(
            'Subject lectures missing',
            `${subject.name} requires ${subject.totalLectures} lectures, but only ${count} are assigned.`,
            {
              Subject: subject.name,
              Required: String(subject.totalLectures),
              Assigned: String(count),
              Missing: String(subject.totalLectures - count),
            }
          )
        );
      } else if (count > subject.totalLectures) {
        incompleteSubjects.push(
          createValidationIssue(
            'Subject lectures over-assigned',
            `${subject.name} requires ${subject.totalLectures} lectures, but ${count} are assigned.`,
            {
              Subject: subject.name,
              Required: String(subject.totalLectures),
              Assigned: String(count),
              Extra: String(count - subject.totalLectures),
            }
          )
        );
      }
    });

    try {
      const body = transformSlotsToPayload(formik.values.slots, 1);
      await validateTimetable({ standardId, divisionId, body }).unwrap();
    } catch (error) {
      errors.push(...extractTimetableApiIssues(error, 'Timetable conflict found'));
    }

    setValidationResult({
      passed: errors.length === 0 && incompleteSubjects.length === 0,
      conflicts: errors,
      emptySlots,
      incompleteSubjects,
    });
  }, [
    conflicts,
    divisionId,
    formik.values.slots,
    standardId,
    subjects,
    transformSlotsToPayload,
    validateTimetable,
  ]);

  const validateProspectiveSlots = useCallback(
    async (
      nextSlots: Record<DayOfWeek, TimeSlot[]>,
      source: 'teacher' | 'room'
    ): Promise<TimetableValidationIssue[]> => {
      try {
        const body = transformSlotsToPayload(nextSlots, 1);
        await validateTimetable({ standardId, divisionId, body }).unwrap();
        return [];
      } catch (error) {
        return extractTimetableApiIssues(
          error,
          source === 'teacher' ? 'Teacher conflict found' : 'Room conflict found'
        );
      }
    },
    [divisionId, standardId, transformSlotsToPayload, validateTimetable]
  );

  const handlePublishClick = () => {
    let emptySlots = 0;
    Object.values(formik.values.slots).forEach((daySlots) => {
      (daySlots as TimeSlot[]).forEach((slot) => {
        if (slot.type === 'LECTURE') {
          if (!slot.subjectId && (!slot.subjects || slot.subjects.length === 0)) {
            emptySlots += 1;
          }
        }
      });
    });

    const incompleteCount = subjects.filter((subject) => {
      const subjectKey = subject.electiveGroupId || subject.subjectId;
      let count = 0;
      Object.values(formik.values.slots).forEach((daySlots) => {
        (daySlots as TimeSlot[]).forEach((slot) => {
          const key = slot.electiveGroupId || slot.subjectId || slot.subjects?.[0]?.subjectId;
          if (key === subjectKey) count += 1;
        });
      });
      return count !== subject.totalLectures;
    }).length;

    const teacherPending =
      assignmentProgress.totalFilledSubjects - assignmentProgress.teacherAssigned;
    const roomPending = assignmentProgress.totalFilledSubjects - assignmentProgress.roomAssigned;

    if (
      conflicts.length > 0 ||
      emptySlots > 0 ||
      incompleteCount > 0 ||
      teacherPending > 0 ||
      roomPending > 0
    ) {
      handleValidate();
      return;
    }

    setValidationResult(null);
    setPublishConfirmOpen(true);
  };

  const handlePublishFromValidation = () => {
    setValidationResult(null);
    setPublishConfirmOpen(true);
  };
  return {
    selectedClass,
    selectedDivision,
    standardId,
    divisionId,
    onClose,
    setIsDirty,
    timetableStatus,
    isSlotConfigLoading,
    isSlotConfigFetching,
    isSubmitting,
    isValidating,
    handleSubmit,
    formik,
    subjects,
    slotSummary,
    subjectProgress,
    assignmentProgress,
    conflicts,
    editorDisplayStatus,
    validationResult,
    setValidationResult,
    previewOpen,
    setPreviewOpen,
    publishConfirmOpen,
    setPublishConfirmOpen,
    handleValidate,
    validateProspectiveSlots,
    handlePublishClick,
    handlePublishFromValidation,
  };
}
