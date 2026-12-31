import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';
import type { ApiLookupOption ,
  ApiSubstitutionLecture,
  ApiSubstitutionCreateMetadata,
} from 'src/redux/academicAPI/timetableApi/substitutionManagementApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetEmployeeQuery } from 'src/redux/hr/employeeApi';
import { academicPermissions } from 'src/constants/academic-menu';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { type ITimetableSummaryCard } from 'src/screens/academic/components/AcademicSummaryInsights';

import { buildLectureSelectOptions } from './services/lecture-options';
import { useTeacherDutyActions } from './hooks/use-teacher-duty-actions';
import { DEFAULT_SUBSTITUTION_FILTERS } from './components/SubstitutionFilters';
import {
  todayIso,
  roomOptions,
  periodTimeMap,
  teacherOptions,
  subjectOptions,
  affectedLectureTemplates,
} from './substitutionData';
import {
  resolveTeacherShift,
  createDefaultTeacherOrigin,
  hasValidTeacherOriginRange,
  type CreateSubstitutionOriginMode,
} from './services/create-substitution-origin';
import { isOverlap, toDateTimeOffset ,
  type SelectOption,
  mapApiSubstitution,
  type EmployeeOption,
  uniqueLookupOptions,
  mapApiAffectedLecture,
  mapApiSuggestedTeacher,
  getTeacherCoverageLabel,
  defaultSubstitutionForm,
  defaultAvailabilityForm,
  mapApiTeacherAvailability,
  type EmployeeShiftSearchRow,
} from './substitution-model';
import {
  useAssignSubstituteAction,
  useSubstitutionsDataQuery,
  useCancelSubstitutionAction,
  useCreateSubstitutionAction,
  useEmployeeOptionsLazyQuery,
  useAffectedLecturesDataQuery,
  useCompleteSubstitutionAction,
  useSuggestedTeachersDataQuery,
  type SubstitutionManagementTab,
  getSubstitutionTabQueryOptions,
  useTeacherAvailabilityDataQuery,
  useAcknowledgeSubstitutionAction,
  useMySubstitutionDutiesDataQuery,
  useSubstitutionLecturesDataQuery,
  useSendSubstitutionReminderAction,
  useSubstitutionDashboardDataQuery,
  useCreateTeacherAvailabilityAction,
  useSubstitutionCreateMetadataDataQuery,
  useSuggestedTeachersByContextDataQuery,
} from './substitutionManagement.hooks';

import type { QuickSubstitutionContext } from './quick-substitution/types';
import type {
  SubstitutionRow,
  AffectedLectureRow,
  AvailableTeacherRow,
  SubstitutionViewType,
  TeacherAvailabilityRow,
} from './substitutionData';

export function useSubstitutionData() {
  const [activeTab, setActiveTab] = useState<SubstitutionManagementTab>('board');
  const [boardView] = useState<SubstitutionViewType>('table');
  const [filters, setFilters] = useState(DEFAULT_SUBSTITUTION_FILTERS);
  const [availabilityDate, setAvailabilityDate] = useState(() => dayjs(todayIso));
  const [substitutions, setSubstitutions] = useState<SubstitutionRow[]>([]);
  const [teacherAvailability, setTeacherAvailability] = useState<TeacherAvailabilityRow[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [quickSubstitution, setQuickSubstitution] = useState<QuickSubstitutionContext | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [availabilityDialogOpen, setAvailabilityDialogOpen] = useState(false);
  const [auditDialogOpen, setAuditDialogOpen] = useState(false);
  const [cameFromAvailability, setCameFromAvailability] = useState(false);
  const [selectedSubstitutionId, setSelectedSubstitutionId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [assignRoom, setAssignRoom] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');
  const [, setFormError] = useState('');
  const [, setAvailabilityError] = useState('');
  const [createSubmitType, setCreateSubmitType] = useState<'assign' | null>(null);
  const [substitutionForm, setSubstitutionForm] = useState(defaultSubstitutionForm);
  const [createOriginMode, setCreateOriginMode] = useState<CreateSubstitutionOriginMode>('teacher');
  const [createTeacherOrigin, setCreateTeacherOrigin] = useState(createDefaultTeacherOrigin);
  const [availabilityForm, setAvailabilityForm] = useState(defaultAvailabilityForm);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');

  const hasAvailabilityTeacherShift = Boolean(
    availabilityForm.shiftStartTime && availabilityForm.shiftEndTime
  );
  // Full-day records use the assigned shift; teachers without one cover the calendar day.
  const availabilityStartTimeStr = availabilityForm.isFullDay
    ? availabilityForm.teacherId
      ? availabilityForm.shiftStartTime || '00:00'
      : ''
    : availabilityForm.startTime;
  const availabilityEndTimeStr = availabilityForm.isFullDay
    ? availabilityForm.teacherId
      ? availabilityForm.shiftEndTime || '23:59'
      : ''
    : availabilityForm.endTime;

  const getTeacherAvailabilityConflict = (option: EmployeeOption) => {
    if (
      !availabilityForm.availabilityDate ||
      !availabilityStartTimeStr ||
      !availabilityEndTimeStr
    ) {
      return undefined;
    }

    const date = availabilityForm.availabilityDate.format('YYYY-MM-DD');
    return teacherAvailability.find(
      (item) =>
        item.availabilityDate === date &&
        ((item.teacherId && item.teacherId === option.id) ||
          (!item.teacherId && item.teacherName === option.label)) &&
        isOverlap(availabilityStartTimeStr, availabilityEndTimeStr, item.startTime, item.endTime)
    );
  };

  const unavailableTeacherCount = teacherAvailability.filter((item) => {
    if (
      !availabilityForm.availabilityDate ||
      !availabilityStartTimeStr ||
      !availabilityEndTimeStr
    ) {
      return false;
    }

    return (
      item.availabilityDate === availabilityForm.availabilityDate.format('YYYY-MM-DD') &&
      isOverlap(availabilityStartTimeStr, availabilityEndTimeStr, item.startTime, item.endTime)
    );
  }).length;

  const [actionAnchor, setActionAnchor] = useState<HTMLElement | null>(null);
  const [actionRowId] = useState('');
  const [createFormDirty, setCreateFormDirty] = useState(false);
  const [createUnsavedConfirmOpen, setCreateUnsavedConfirmOpen] = useState(false);
  const [availabilityFormDirty, setAvailabilityFormDirty] = useState(false);
  const [availabilityUnsavedConfirmOpen, setAvailabilityUnsavedConfirmOpen] = useState(false);
  const [availabilitySubmitted, setAvailabilitySubmitted] = useState(false);
  const [createSubmitted, setCreateSubmitted] = useState(false);
  const createFormSnapshotRef = useRef<string>(JSON.stringify(defaultSubstitutionForm));
  const availabilityFormSnapshotRef = useRef<string>(JSON.stringify(defaultAvailabilityForm));
  const { employee: currentEmployee, permissions } = useSelector((state: RootState) => state.auth);
  const canManageSubstitutions = hasGrantedPermission(
    permissions,
    `${academicPermissions.timetable.substitutionManagement}.Add`
  );

  const { currentMedium: medium, currentYear } = useSelector(
    (state: RootState) => state.globalState
  );
  const academicContextParams = {
    academicYearId: currentYear?.id || undefined,
    academicMediumId: medium?.id || undefined,
  };
  const { data: selectedTeacherSearchResult, isFetching: isCreateTeacherShiftFetching } =
    useGetEmployeeQuery(
      {
        page: 1,
        pageSize: 25,
        search: createTeacherOrigin.teacherName,
        isTeaching: true,
      },
      {
        skip:
          !createDialogOpen ||
          createOriginMode !== 'teacher' ||
          !createTeacherOrigin.teacherId ||
          !createTeacherOrigin.teacherName,
      }
    );
  const selectedTeacherShift = useMemo(() => {
    const employee = (
      selectedTeacherSearchResult?.items as EmployeeShiftSearchRow[] | undefined
    )?.find((item) => item.id === createTeacherOrigin.teacherId);
    return resolveTeacherShift(employee?.shift);
  }, [createTeacherOrigin.teacherId, selectedTeacherSearchResult?.items]);
  const selectedFilterDate = filters.filterDate || dayjs(todayIso);
  const tabQueryOptions = getSubstitutionTabQueryOptions(activeTab, availabilityDialogOpen);
  const {
    data: substitutionResult,
    isLoading: isSubstitutionsLoading,
    isFetching: isSubstitutionsFetching,
  } = useSubstitutionsDataQuery(
    {
      ...academicContextParams,
      fromDate: toDateTimeOffset(selectedFilterDate.startOf('day')),
      toDate: toDateTimeOffset(selectedFilterDate.endOf('day')),
      maxResultCount: 200,
    },
    tabQueryOptions.board
  );
  const { data: dashboardResult } = useSubstitutionDashboardDataQuery({
    ...academicContextParams,
    date: toDateTimeOffset(selectedFilterDate.startOf('day')),
  });
  const {
    data: myDutiesResult,
    isLoading: isMyDutiesLoading,
    isFetching: isMyDutiesFetching,
  } = useMySubstitutionDutiesDataQuery(
    {
      ...academicContextParams,
      fromDate: toDateTimeOffset(dayjs().subtract(30, 'day').startOf('day')),
      toDate: toDateTimeOffset(dayjs().add(30, 'day').endOf('day')),
      maxResultCount: 200,
    },
    tabQueryOptions.myDuties
  );
  const {
    data: availabilityResult,
    isLoading: isAvailabilityLoading,
    isFetching: isAvailabilityFetching,
  } = useTeacherAvailabilityDataQuery(
    {
      ...academicContextParams,
      fromDate: toDateTimeOffset(availabilityDate.startOf('day')),
      toDate: toDateTimeOffset(availabilityDate.endOf('day')),
      maxResultCount: 200,
    },
    tabQueryOptions.availability
  );
  const {
    data: rawCreateMetadata,
    isLoading: isCreateMetadataLoading,
    isFetching: isFetchingCreateMetadata,
  } = useSubstitutionCreateMetadataDataQuery(academicContextParams, {
    skip: !medium?.id || (!createDialogOpen && !assignDialogOpen && !availabilityDialogOpen),
  });
  const createMetadata = rawCreateMetadata as ApiSubstitutionCreateMetadata | undefined;
  const {
    data: rawCreateLectureResult,
    isLoading: isLecturesLoading,
    isFetching: isFetchingLectures,
  } = useSubstitutionLecturesDataQuery(
    {
      ...academicContextParams,
      date: toDateTimeOffset(substitutionForm.date?.startOf('day')),
      standardId: substitutionForm.standardId,
      divisionId: substitutionForm.divisionId,
    },
    {
      skip:
        !createDialogOpen ||
        !substitutionForm.date ||
        !substitutionForm.standardId ||
        !substitutionForm.divisionId,
    }
  );
  const createLectureResult = useMemo(
    () => (rawCreateLectureResult ?? []) as ApiSubstitutionLecture[],
    [rawCreateLectureResult]
  );
  const { data: suggestedTeacherResult } = useSuggestedTeachersDataQuery(selectedSubstitutionId, {
    skip: !selectedSubstitutionId || !assignDialogOpen,
  });
  const {
    data: affectedLectureResult,
    isLoading: isAffectedLecturesLoading,
    isFetching: isAffectedLecturesFetching,
  } = useAffectedLecturesDataQuery(
    {
      ...academicContextParams,
      teacherId: availabilityForm.teacherId || undefined,
      teacherName: availabilityForm.teacherName || undefined,
      availabilityDate: toDateTimeOffset(availabilityForm.availabilityDate?.startOf('day')),
      startTime: availabilityStartTimeStr,
      endTime: availabilityEndTimeStr,
      isFullDay: availabilityForm.isFullDay,
      maxResultCount: 100,
    },
    {
      skip:
        !availabilityDialogOpen || (!availabilityForm.teacherId && !availabilityForm.teacherName),
    }
  );
  const createOriginStartTime = createTeacherOrigin.startTime;
  const createOriginEndTime = createTeacherOrigin.endTime;
  const isCreateOriginRangeValid = hasValidTeacherOriginRange(createTeacherOrigin);
  const {
    data: createAffectedLectureResult,
    isLoading: isCreateAffectedLecturesLoading,
    isFetching: isCreateAffectedLecturesFetching,
    isError: isCreateAffectedLecturesError,
  } = useAffectedLecturesDataQuery(
    {
      ...academicContextParams,
      teacherId: createTeacherOrigin.teacherId || undefined,
      teacherName: createTeacherOrigin.teacherName || undefined,
      availabilityDate: toDateTimeOffset(createTeacherOrigin.date?.startOf('day')),
      startTime: createOriginStartTime,
      endTime: createOriginEndTime,
      isFullDay: createTeacherOrigin.isFullDay,
      reason: createTeacherOrigin.reason,
      maxResultCount: 100,
    },
    {
      skip:
        !createDialogOpen ||
        createOriginMode !== 'teacher' ||
        !medium?.id ||
        (!createTeacherOrigin.teacherId && !createTeacherOrigin.teacherName) ||
        !createTeacherOrigin.date ||
        !isCreateOriginRangeValid,
    }
  );
  const createAffectedLectures = useMemo(
    () => createAffectedLectureResult?.items.map(mapApiAffectedLecture) ?? [],
    [createAffectedLectureResult]
  );
  const selectedCreateLecture = createLectureResult.find(
    (lecture) => lecture.slotSubjectId === substitutionForm.timetableSlotSubjectId
  );
  const hasCreateLectureSelection = Boolean(
    substitutionForm.timetableSlotSubjectId &&
    substitutionForm.startTime &&
    substitutionForm.endTime &&
    substitutionForm.className &&
    substitutionForm.divisionName
  );
  const {
    data: createSuggestedTeacherResult,
    isLoading: isCreateSuggestedTeachersLoading,
    isFetching: isFetchingSuggestedTeachers,
  } = useSuggestedTeachersByContextDataQuery(
    {
      ...academicContextParams,
      date: toDateTimeOffset(substitutionForm.date?.startOf('day')),
      originalTeacherId: substitutionForm.originalTeacherId,
      originalTeacherName: substitutionForm.originalTeacherName,
      standardId: substitutionForm.standardId,
      subjectId: substitutionForm.subjectId,
      subjectName: substitutionForm.subjectName,
      startTime: selectedCreateLecture?.startTime || substitutionForm.startTime,
      endTime: selectedCreateLecture?.endTime || substitutionForm.endTime,
    },
    {
      skip:
        !createDialogOpen ||
        !substitutionForm.date ||
        !hasCreateLectureSelection ||
        (!substitutionForm.originalTeacherId && !substitutionForm.originalTeacherName),
    }
  );

  const [
    createSubstitution,
    { isLoading: isCreatingSubstitution, reset: resetCreateSubstitution },
  ] = useCreateSubstitutionAction();
  const [assignSubstitute, { isLoading: isAssigning }] = useAssignSubstituteAction();
  const [sendSubstitutionReminder, { isLoading: isSendingReminder }] =
    useSendSubstitutionReminderAction();
  const [completeSubstitution] = useCompleteSubstitutionAction();
  const [cancelSubstitution] = useCancelSubstitutionAction();
  const [
    acknowledgeSubstitution,
    { isLoading: isAcknowledging, originalArgs: acknowledgementArgs },
  ] = useAcknowledgeSubstitutionAction();
  const dutyActions = useTeacherDutyActions(
    isAcknowledging && acknowledgementArgs ? { id: acknowledgementArgs.id, action: 'accept' } : null
  );
  const [createTeacherAvailability, { isLoading: isCreatingAvailability }] =
    useCreateTeacherAvailabilityAction();

  const [getEmployeeOptions, { isLoading: isFetchingEmployeeOptions }] =
    useEmployeeOptionsLazyQuery();
  const seenAvailabilityTeacherIdsRef = useRef<Set<string>>(new Set());

  const isCreateDialogLoading =
    isCreateMetadataLoading ||
    isFetchingCreateMetadata ||
    isLecturesLoading ||
    isFetchingLectures ||
    isCreateAffectedLecturesLoading ||
    isCreateAffectedLecturesFetching ||
    isCreateSuggestedTeachersLoading ||
    isFetchingSuggestedTeachers;

  const fetchAvailabilityTeacherOptions = useCallback(
    async (query: string, page: number = 1) => {
      if (page === 1) seenAvailabilityTeacherIdsRef.current = new Set();
      const res = await getEmployeeOptions({
        search: query,
        page,
        isTeaching: true,
        academicYearId: currentYear?.id || undefined,
        academicMediumId: medium?.id || undefined,
      }).unwrap();
      const hasMore = res.currentPage < res.totalPages;
      const data = ((res?.items ?? []) as EmployeeShiftSearchRow[])
        .map((item) => {
          const shift = resolveTeacherShift(item.shift);
          return {
            id: item.id,
            label: item.fullName || item.employeeName || '',
            departmentName: item.departmentName || item.department || '',
            shiftName: shift.name,
            shiftStartTime: shift.isValid ? shift.startTime : '',
            shiftEndTime: shift.isValid ? shift.endTime : '',
          };
        })
        .filter((item: EmployeeOption) => {
          if (!item.id || !item.label || seenAvailabilityTeacherIdsRef.current.has(item.id)) {
            return false;
          }
          seenAvailabilityTeacherIdsRef.current.add(item.id);
          return true;
        });

      return { data, hasMore };
    },
    [currentYear?.id, getEmployeeOptions, medium?.id]
  );

  useEffect(() => {
    if (substitutionResult?.items) {
      setSubstitutions(substitutionResult.items.map(mapApiSubstitution));
    }
  }, [substitutionResult]);

  useEffect(() => {
    if (availabilityResult?.items) {
      setTeacherAvailability(availabilityResult.items.map(mapApiTeacherAvailability));
    }
  }, [availabilityResult]);

  useEffect(() => {
    if (!selectedTeacherShift.isValid || !createTeacherOrigin.teacherId) return;

    setCreateTeacherOrigin((current) => {
      if (current.teacherId !== createTeacherOrigin.teacherId) return current;

      const startTime = current.isFullDay ? selectedTeacherShift.startTime : current.startTime;
      const endTime = current.isFullDay ? selectedTeacherShift.endTime : current.endTime;
      if (
        current.shiftName === selectedTeacherShift.name &&
        current.shiftStartTime === selectedTeacherShift.startTime &&
        current.shiftEndTime === selectedTeacherShift.endTime &&
        current.startTime === startTime &&
        current.endTime === endTime
      ) {
        return current;
      }

      return {
        ...current,
        shiftName: selectedTeacherShift.name,
        shiftStartTime: selectedTeacherShift.startTime,
        shiftEndTime: selectedTeacherShift.endTime,
        startTime,
        endTime,
      };
    });

    if (createTeacherOrigin.isFullDay && !hasCreateLectureSelection) {
      setSubstitutionForm((current) => ({
        ...current,
        startTime: selectedTeacherShift.startTime,
        endTime: selectedTeacherShift.endTime,
      }));
    }
  }, [
    createTeacherOrigin.isFullDay,
    createTeacherOrigin.teacherId,
    hasCreateLectureSelection,
    selectedTeacherShift.endTime,
    selectedTeacherShift.isValid,
    selectedTeacherShift.name,
    selectedTeacherShift.startTime,
  ]);

  const metadataStandards = useMemo(() => createMetadata?.standards ?? [], [createMetadata]);
  const metadataDivisions = useMemo(() => createMetadata?.divisions ?? [], [createMetadata]);
  const metadataSubjects = useMemo(() => createMetadata?.subjects ?? [], [createMetadata]);
  const metadataTeachers = useMemo(() => createMetadata?.teachers ?? [], [createMetadata]);
  const metadataRooms = useMemo(() => createMetadata?.rooms ?? [], [createMetadata]);
  const academicStandards: Standards[] = useMemo(
    () =>
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage?.standards || []) || [],
    [medium?.educationMediumStages]
  );
  const selectedAcademicStandard = academicStandards.find(
    (item: Standards) => item.id === substitutionForm.standardId
  );
  const classSelectOptions: SelectOption[] = useMemo(() => {
    const options = academicStandards.length
      ? academicStandards.map((item: Standards) => ({ value: item.id, label: item.name }))
      : uniqueLookupOptions(metadataStandards).map((item) => ({
          value: item.id,
          label: item.name,
        }));
    const currentVal = substitutionForm.standardId || substitutionForm.className;
    if (currentVal && !options.some((o) => o.value === currentVal)) {
      options.unshift({
        value: currentVal,
        label: substitutionForm.className || currentVal,
      });
    }
    return options;
  }, [
    academicStandards,
    metadataStandards,
    substitutionForm.standardId,
    substitutionForm.className,
  ]);

  const divisionSelectOptions: SelectOption[] = useMemo(() => {
    const options = selectedAcademicStandard?.divisions?.length
      ? selectedAcademicStandard.divisions.map((item: Standards['divisions'][number]) => ({
          value: item.id,
          label: item.name,
        }))
      : metadataDivisions.length > 0
        ? uniqueLookupOptions(metadataDivisions)
            .filter(
              (item) =>
                !substitutionForm.standardId || item.standardId === substitutionForm.standardId
            )
            .map((item) => ({ value: item.id, label: item.name }))
        : [];
    const currentVal = substitutionForm.divisionId || substitutionForm.divisionName;
    if (currentVal && !options.some((o) => o.value === currentVal)) {
      options.unshift({
        value: currentVal,
        label: substitutionForm.divisionName || currentVal,
      });
    }
    return options;
  }, [
    selectedAcademicStandard,
    metadataDivisions,
    substitutionForm.standardId,
    substitutionForm.divisionId,
    substitutionForm.divisionName,
  ]);

  const subjectSelectOptions: SelectOption[] = useMemo(() => {
    const options =
      metadataSubjects.length > 0
        ? metadataSubjects
            .filter(
              (item) =>
                !substitutionForm.standardId || item.standardId === substitutionForm.standardId
            )
            .map((item) => ({ value: item.id, label: item.name }))
        : subjectOptions;
    const currentVal = substitutionForm.subjectId || substitutionForm.subjectName;
    if (currentVal && !options.some((o) => o.value === currentVal)) {
      options.unshift({
        value: currentVal,
        label: substitutionForm.subjectName || currentVal,
      });
    }
    return options;
  }, [
    metadataSubjects,
    substitutionForm.standardId,
    substitutionForm.subjectId,
    substitutionForm.subjectName,
  ]);

  const teacherSelectOptions: SelectOption[] = useMemo(() => {
    const options =
      metadataTeachers.length > 0
        ? metadataTeachers.map((item: ApiLookupOption) => ({ value: item.id, label: item.name }))
        : teacherOptions;
    const currentVal = substitutionForm.originalTeacherId || substitutionForm.originalTeacherName;
    if (currentVal && !options.some((o) => o.value === currentVal)) {
      options.unshift({
        value: currentVal,
        label: substitutionForm.originalTeacherName || currentVal,
      });
    }
    return options;
  }, [metadataTeachers, substitutionForm.originalTeacherId, substitutionForm.originalTeacherName]);

  const roomSelectOptions: SelectOption[] = useMemo(() => {
    const options =
      metadataRooms.length > 0
        ? metadataRooms.map((item: ApiLookupOption) => ({ value: item.id, label: item.name }))
        : roomOptions;
    const currentVal = substitutionForm.originalRoomId || substitutionForm.roomName;
    if (currentVal && !options.some((o) => o.value === currentVal)) {
      options.unshift({
        value: currentVal,
        label: substitutionForm.roomName || currentVal,
      });
    }
    return options;
  }, [metadataRooms, substitutionForm.originalRoomId, substitutionForm.roomName]);

  const lectureSelectOptions: SelectOption[] = buildLectureSelectOptions(createLectureResult);

  const filteredSubstitutions = useMemo(() => {
    const dateValue = filters.filterDate?.format('YYYY-MM-DD');
    return substitutions.filter((item) => {
      const matchesDate = !dateValue || item.date === dateValue;
      const matchesTeacher =
        filters.teacherFilter === 'all' ||
        item.originalTeacherName === filters.teacherFilter ||
        item.substituteTeacherName === filters.teacherFilter;
      const matchesClass = filters.classFilter === 'all' || item.className === filters.classFilter;
      const matchesDivision =
        filters.divisionFilter === 'all' || item.divisionName === filters.divisionFilter;
      const matchesSubject =
        filters.subjectFilter === 'all' || item.subjectName === filters.subjectFilter;
      const matchesStatus = filters.statusFilter === 'all' || item.status === filters.statusFilter;
      const matchesReason = filters.reasonFilter === 'all' || item.reason === filters.reasonFilter;
      const matchesPeriod = filters.periodFilter === 'all' || item.period === filters.periodFilter;
      const matchesPriority =
        filters.priorityFilter === 'all' || item.priority === filters.priorityFilter;
      const matchesAck =
        filters.ackFilter === 'all' || item.acknowledgementStatus === filters.ackFilter;
      const matchesSource = filters.sourceFilter === 'all' || item.source === filters.sourceFilter;
      const matchesConflict =
        filters.conflictFilter === 'all' || item.conflictStatus === filters.conflictFilter;
      const matchesDepartment =
        filters.departmentFilter === 'all' || item.departmentName === filters.departmentFilter;
      const matchesRoom =
        filters.roomFilter === 'all' ||
        item.roomName === filters.roomFilter ||
        item.assignedRoomName === filters.roomFilter;

      return (
        matchesDate &&
        matchesTeacher &&
        matchesClass &&
        matchesDivision &&
        matchesSubject &&
        matchesStatus &&
        matchesReason &&
        matchesPeriod &&
        matchesPriority &&
        matchesAck &&
        matchesSource &&
        matchesConflict &&
        matchesDepartment &&
        matchesRoom
      );
    });
  }, [filters, substitutions]);

  const selectedDateIso = useMemo(
    () => (filters.filterDate ? filters.filterDate.format('YYYY-MM-DD') : todayIso),
    [filters.filterDate]
  );

  const todayRows = useMemo(
    () => substitutions.filter((item) => item.date === selectedDateIso),
    [selectedDateIso, substitutions]
  );

  const myDutyRows = useMemo<SubstitutionRow[]>(
    () => myDutiesResult?.items.map(mapApiSubstitution) ?? [],
    [myDutiesResult]
  );

  const suggestedTeacherRows = useMemo<AvailableTeacherRow[]>(
    () =>
      createDialogOpen
        ? hasCreateLectureSelection
          ? (createSuggestedTeacherResult?.map(mapApiSuggestedTeacher) ?? [])
          : []
        : (suggestedTeacherResult?.map(mapApiSuggestedTeacher) ?? []),
    [
      createDialogOpen,
      createSuggestedTeacherResult,
      hasCreateLectureSelection,
      suggestedTeacherResult,
    ]
  );
  const availableTeacherSelectOptions =
    suggestedTeacherRows.length > 0
      ? suggestedTeacherRows
          .filter((teacher) => teacher.conflictSeverity !== 'Hard Block')
          .map((teacher) => ({
            value: teacher.teacherId,
            label: `${teacher.teacherName} (${getTeacherCoverageLabel(teacher)})`,
          }))
      : [];

  const affectedLectures = useMemo<AffectedLectureRow[]>(() => {
    if (!availabilityForm.teacherId && !availabilityForm.teacherName) {
      return [];
    }
    if (affectedLectureResult?.items) return affectedLectureResult.items.map(mapApiAffectedLecture);

    return affectedLectureTemplates.filter((lecture) => {
      const period = periodTimeMap[lecture.period];
      const matchesTeacher = lecture.teacherName === availabilityForm.teacherName;
      const matchesTime =
        availabilityForm.isFullDay ||
        isOverlap(
          availabilityStartTimeStr,
          availabilityEndTimeStr,
          period.startTime,
          period.endTime
        );
      return matchesTeacher && matchesTime;
    });
  }, [
    availabilityEndTimeStr,
    availabilityForm.isFullDay,
    availabilityForm.teacherId,
    availabilityForm.teacherName,
    availabilityStartTimeStr,
    affectedLectureResult,
  ]);

  const summaryCards = useMemo<ITimetableSummaryCard[]>(() => {
    const pending =
      dashboardResult?.pending ?? todayRows.filter((item) => item.status === 'Pending').length;
    const assigned =
      dashboardResult?.assigned ??
      todayRows.filter((item) =>
        ['Assigned', 'Waiting Ack', 'Acknowledged', 'Completed'].includes(item.status)
      ).length;
    const acknowledged =
      dashboardResult?.acknowledged ??
      todayRows.filter((item) => item.acknowledgementStatus === 'Accepted').length;
    const uncovered =
      dashboardResult?.uncovered ?? todayRows.filter((item) => item.status === 'Pending').length;
    const unavailable =
      dashboardResult?.teacherUnavailable ??
      teacherAvailability.filter((item) => item.availabilityDate === todayIso).length;
    const changeRequested =
      dashboardResult?.changeRequested ??
      todayRows.filter((item) => item.acknowledgementStatus === 'Change Requested').length;
    const nextRisk =
      (dashboardResult?.nextRisk ? mapApiSubstitution(dashboardResult.nextRisk) : undefined) ??
      todayRows.find((item) => ['Pending', 'Conflict'].includes(item.status));

    return [
      {
        label: 'Pending Substitutions',
        value: pending,
        icon: 'mdi:clock-alert-outline',
        color: pending ? 'warning' : 'success',
      },
      {
        label: 'Assigned Today',
        value: `${assigned}/${todayRows.length || 0}`,
        icon: 'mdi:account-check-outline',
        color: 'info',
      },
      {
        label: 'Acknowledged',
        value: `${acknowledged}/${todayRows.length || 0}`,
        icon: 'mdi:checkbox-marked-circle-outline',
        color: acknowledged === todayRows.length && todayRows.length > 0 ? 'success' : 'warning',
      },
      {
        label: 'Change Requested',
        value: changeRequested,
        icon: 'mdi:swap-horizontal-bold',
        color: changeRequested ? 'error' : 'success',
      },
      {
        label: 'Teachers Unavailable',
        value: unavailable,
        icon: 'mdi:account-off-outline',
        color: unavailable ? 'error' : 'success',
      },
      {
        label: 'Uncovered Classes',
        value: uncovered,
        icon: 'mdi:shield-alert-outline',
        color: uncovered ? 'warning' : 'success',
      },
      {
        label: 'Next Risk',
        value: nextRisk?.period || 'None',
        icon: 'mdi:alert-decagram-outline',
        color: nextRisk ? 'warning' : 'success',
      },
    ];
  }, [dashboardResult, teacherAvailability, todayRows]);
  return {
    activeTab,
    setActiveTab,
    boardView,
    filters,
    setFilters,
    availabilityDate,
    setAvailabilityDate,
    substitutions,
    setSubstitutions,
    teacherAvailability,
    setTeacherAvailability,
    createDialogOpen,
    setCreateDialogOpen,
    quickSubstitution,
    setQuickSubstitution,
    assignDialogOpen,
    setAssignDialogOpen,
    availabilityDialogOpen,
    setAvailabilityDialogOpen,
    auditDialogOpen,
    setAuditDialogOpen,
    cameFromAvailability,
    setCameFromAvailability,
    selectedSubstitutionId,
    setSelectedSubstitutionId,
    selectedTeacherId,
    setSelectedTeacherId,
    assignRoom,
    setAssignRoom,
    assignRemarks,
    setAssignRemarks,
    setFormError,
    setAvailabilityError,
    createSubmitType,
    setCreateSubmitType,
    substitutionForm,
    setSubstitutionForm,
    createOriginMode,
    setCreateOriginMode,
    createTeacherOrigin,
    setCreateTeacherOrigin,
    availabilityForm,
    setAvailabilityForm,
    employeeSearchTerm,
    setEmployeeSearchTerm,
    hasAvailabilityTeacherShift,
    availabilityStartTimeStr,
    availabilityEndTimeStr,
    getTeacherAvailabilityConflict,
    unavailableTeacherCount,
    actionAnchor,
    setActionAnchor,
    actionRowId,
    createFormDirty,
    setCreateFormDirty,
    createUnsavedConfirmOpen,
    setCreateUnsavedConfirmOpen,
    availabilityFormDirty,
    setAvailabilityFormDirty,
    availabilityUnsavedConfirmOpen,
    setAvailabilityUnsavedConfirmOpen,
    availabilitySubmitted,
    setAvailabilitySubmitted,
    createSubmitted,
    setCreateSubmitted,
    createFormSnapshotRef,
    availabilityFormSnapshotRef,
    currentEmployee,
    canManageSubstitutions,
    medium,
    currentYear,
    isCreateTeacherShiftFetching,
    isSubstitutionsLoading,
    isSubstitutionsFetching,
    isMyDutiesLoading,
    isMyDutiesFetching,
    isAvailabilityLoading,
    isAvailabilityFetching,
    createMetadata,
    isLecturesLoading,
    isFetchingLectures,
    createLectureResult,
    isAffectedLecturesLoading,
    isAffectedLecturesFetching,
    createOriginStartTime,
    createOriginEndTime,
    isCreateOriginRangeValid,
    isCreateAffectedLecturesLoading,
    isCreateAffectedLecturesFetching,
    isCreateAffectedLecturesError,
    createAffectedLectures,
    selectedCreateLecture,
    hasCreateLectureSelection,
    isCreateSuggestedTeachersLoading,
    isFetchingSuggestedTeachers,
    createSubstitution,
    isCreatingSubstitution,
    resetCreateSubstitution,
    assignSubstitute,
    isAssigning,
    sendSubstitutionReminder,
    isSendingReminder,
    completeSubstitution,
    cancelSubstitution,
    acknowledgeSubstitution,
    dutyActions,
    createTeacherAvailability,
    isCreatingAvailability,
    isFetchingEmployeeOptions,
    isCreateDialogLoading,
    fetchAvailabilityTeacherOptions,
    academicStandards,
    selectedAcademicStandard,
    classSelectOptions,
    divisionSelectOptions,
    subjectSelectOptions,
    teacherSelectOptions,
    roomSelectOptions,
    lectureSelectOptions,
    filteredSubstitutions,
    todayRows,
    myDutyRows,
    suggestedTeacherRows,
    availableTeacherSelectOptions,
    affectedLectures,
    summaryCards,
  };
}
