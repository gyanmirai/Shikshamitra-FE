import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { academicErrorText } from 'src/utils/academic-error';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseDateOnly, formatDateOnly } from 'src/utils/date-only';
import { datePickerToDateTimeOffset } from 'src/utils/dateConvertor';
import { useId, useRef, useMemo, useState, useCallback } from 'react';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useGetMyEmployeesUnderManagerQuery } from 'src/redux/hr/employeeApi';
import { academicPaths, academicPermissions } from 'src/constants/academic-menu';
import { useGetHomeworkTypesQuery } from 'src/redux/academicAPI/HomeworkAssignmentApi/Settings/HomeworkTypesApi';
import { useUpdateHomeworkStatusMutation } from 'src/redux/academicAPI/HomeworkAssignmentApi/LearningTasksApi/homework-api';
import {
  useCreateLessonPlanMutation,
  useUpdateLessonPlanMutation,
  useSubmitLessonPlanMutation,
  useRejectLessonPlanMutation,
  useApproveLessonPlanMutation,
  useGetLessonPlanTimelineQuery,
  useCreateTeacherDiaryMutation,
  useUpdateTeacherDiaryMutation,
  useSubmitTeacherDiaryMutation,
  useRequestPlanChangesMutation,
  useCreateHomeworkFromLessonPlanMutation,
} from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-plan-api';

import { toPlanStatus } from './lessonPlanStatuses';
import { todayIso, weekStartIso } from './lessonPlanData';
import { reconcileTimelineSlots } from './reconcileTimelineSlots';
import { canRoleReviewLessonPlans } from './lessonPlanReviewAccess';
import { usePendingReviewCount } from './hooks/use-pending-review-count';
import { useLessonPlanWorkspace } from './hooks/use-lesson-plan-workspace';
import { initialReviewWorkspaceCriteria } from './hooks/use-review-queue-filters';
import { canEditLessonPlan, getLessonPlanEditLockMessage } from './lessonPlanEditability';
import {
  LESSON_PLAN_TABS,
  canShowLessonPlanTab,
  canViewLessonLogHeatmap,
} from './components/LessonPlanNavigationTabs';
import {
  readLessonPlanClassScope,
  readWeeklyLessonPlanScope,
  readOverdueLessonPlanScope,
} from './lesson-plan-class-links';
import {
  readRoleNames,
  type ReviewTarget,
  getCurrentEmployeeName,
  type HomeworkFromPlanForm,
} from './lesson-presentation';
import {
  getLessonPlanTabQueryState,
  getLessonPlanTabLoadingState,
  shouldSkipLessonPlanListQuery,
} from './lessonPlanTabQueries';

import type { LessonPlanRow } from './lessonPlanData';
import type { DiaryFormState } from './components/SubmitDiaryModal';
import type { LessonFormState } from './components/AddLessonPlanModal';
import type { ReviewStatusFilter } from './components/ReviewStatusTabs';
import type { LessonPlanTabValue as TabValue } from './components/LessonPlanNavigationTabs';

export function useLessonWorkspace() {
  const tabIds = useId();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentYear, currentMedium } = useSelector((state: RootState) => state.globalState);
  const { employee, user, permissions } = useSelector((state: RootState) => state.auth);
  const lessonPlanPermission = academicPermissions.curriculum.lessonPlan;
  const canView = hasGrantedPermission(permissions, `${lessonPlanPermission}.View`);
  const canAdd = hasGrantedPermission(permissions, `${lessonPlanPermission}.Add`);
  const { currentData: mySubordinates } = useGetMyEmployeesUnderManagerQuery(undefined, {
    skip: !(employee?.id || employee?.employeeId),
    refetchOnMountOrArgChange: true,
  });

  const hasSubordinates = Boolean(mySubordinates?.employees?.length);
  const canViewHeatmap = canViewLessonLogHeatmap(permissions, hasSubordinates);

  const canReviewSubmissions = useMemo(() => {
    const roleBasedCheck = readRoleNames(employee, user).some(canRoleReviewLessonPlans);
    return roleBasedCheck || hasSubordinates;
  }, [employee, user, hasSubordinates]);
  const pendingReviewCount = usePendingReviewCount({
    academicYearId: currentYear?.id,
    enabled: canReviewSubmissions,
  });
  const requestedTab = LESSON_PLAN_TABS.find(
    ({ value }) => value === searchParams.get('view')
  )?.value;
  const activeTab =
    requestedTab &&
    canShowLessonPlanTab(requestedTab, canView, canReviewSubmissions, canViewHeatmap)
      ? requestedTab
      : 'dailyTimeline';
  const wantsOverduePlans = activeTab === 'lessonList' && searchParams.get('overdue') === '1';
  const overdueScope = wantsOverduePlans ? readOverdueLessonPlanScope(searchParams) : undefined;
  const wantsWeeklyPlans = activeTab === 'lessonList' && searchParams.has('weekOf');
  const weeklyScope = wantsWeeklyPlans ? readWeeklyLessonPlanScope(searchParams) : undefined;
  const classPlanScope =
    wantsOverduePlans && wantsWeeklyPlans ? undefined : (overdueScope ?? weeklyScope);
  const hasClassPlanLink = wantsOverduePlans || wantsWeeklyPlans;
  const wantsClassLogs = activeTab === 'lessonLogHeatmap' && searchParams.has('standardId');
  const linkedLogScope = wantsClassLogs ? readLessonPlanClassScope(searchParams) : undefined;
  const classLogScope =
    linkedLogScope &&
    linkedLogScope.academicYearId === currentYear?.id &&
    linkedLogScope.academicMediumId === currentMedium?.id
      ? linkedLogScope
      : undefined;
  const planYearId = classPlanScope?.academicYearId ?? currentYear?.id;
  const isLessonLogTab = activeTab === 'lessonLogs' || activeTab === 'lessonLogHeatmap';
  const logDateParam = searchParams.get('logDate');
  const parsedLogDate = parseDateOnly(logDateParam);
  const logDate =
    parsedLogDate && parsedLogDate.format('YYYY-MM-DD') === logDateParam
      ? parsedLogDate
      : dayjs().startOf('day');

  const getWorkspaceHref = (tab: TabValue, nextLogDate?: Dayjs) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'dailyTimeline') params.delete('view');
    else params.set('view', tab);
    if (nextLogDate) params.set('logDate', nextLogDate.format('YYYY-MM-DD'));
    const query = params.toString();
    const path = academicPaths.curriculum.lessonPlan;
    return query ? `${path}?${query}` : path;
  };

  const setActiveTab = (tab: TabValue) => router.push(getWorkspaceHref(tab), { scroll: false });
  const clearClassPlanFilter = () =>
    router.push(`${academicPaths.curriculum.lessonPlan}?view=lessonList`, { scroll: false });
  const clearClassLogFilter = () =>
    router.push(
      `${academicPaths.curriculum.lessonPlan}?view=lessonLogHeatmap&logDate=${logDate.format('YYYY-MM-DD')}`,
      { scroll: false }
    );
  const activeTabQueries = getLessonPlanTabQueryState(activeTab);
  const [reviewStatusFilter, setReviewStatusFilter] = useState<ReviewStatusFilter>('pending');
  const [reviewCriteria, setReviewCriteria] = useState(initialReviewWorkspaceCriteria);

  /**
   * Memoization Justification:
   * - Keeps the employee identifier stable for timeline and lesson-plan queries.
   * - Prevents an authenticated user ID from being sent as a teacher/employee ID when
   *   the employee profile has not loaded or the IDs differ.
   */
  const currentTeacherId = useMemo(() => employee?.id || employee?.employeeId || '', [employee]);

  // ─── Queries & Mutations via useQueryAndMutation ─────────────────────────────
  const [selectedDate, setSelectedDate] = useState<Dayjs>(() => dayjs().startOf('day'));

  const timelineDateParam = useMemo(
    () => datePickerToDateTimeOffset(selectedDate) || '',
    [selectedDate]
  );

  const {
    data: timelineData,
    isLoading: isTimelineLoading,
    isFetching: isTimelineFetching,
    isUninitialized: isTimelineUninitialized,
    isError: isTimelineError,
    refetch: refetchTimeline,
  } = useGetLessonPlanTimelineQuery(
    {
      date: timelineDateParam,
      academicMediumId: currentMedium?.id,
      teacherId: !canReviewSubmissions && currentTeacherId ? currentTeacherId : undefined,
    },
    {
      skip: !timelineDateParam || !activeTabQueries.timeline,
      // Reuse a recently loaded day when returning to this screen. A new date
      // still has a distinct query key, and lesson-plan mutations invalidate it.
      refetchOnMountOrArgChange: 60,
    }
  );

  // Filter state
  const [academicYearFilter] = useState('2026-27');
  const [teacherFilter] = useState('all');
  const [classFilter] = useState('all');
  const [divisionFilter] = useState('all');
  const [subjectFilter] = useState('all');
  const [chapterFilter] = useState('all');
  const [planStatusFilter] = useState('all');
  const [diaryStatusFilter] = useState('all');
  const [approvalStatusFilter] = useState('all');
  const [fromDate] = useState<Dayjs | null>(null);
  const [toDate] = useState<Dayjs | null>(null);
  const [quickFilter, setQuickFilter] = useState<string | null>(null);

  const workspace = useLessonPlanWorkspace(
    classPlanScope
      ? {
          ...classPlanScope,
          view: 'lessonList',
          overdueOnly: wantsOverduePlans || undefined,
          uiCriteria: JSON.stringify({ todayIso, weekStartIso }),
        }
      : {
          academicYearId: currentYear?.id,
          academicMediumId: currentMedium?.id,
          teacherId: !canReviewSubmissions && currentTeacherId ? currentTeacherId : undefined,
          view: activeTab,
          status:
            activeTab === 'reviewQueue' && reviewStatusFilter !== 'all'
              ? ({ pending: 1, approved: 2, rejected: 3, changes: 4 } as const)[reviewStatusFilter]
              : undefined,
          uiCriteria: JSON.stringify(
            activeTab === 'reviewQueue'
              ? { ...reviewCriteria, todayIso, weekStartIso }
              : {
                  academicYearFilter,
                  teacherFilter,
                  classFilter,
                  divisionFilter,
                  subjectFilter,
                  chapterFilter,
                  planStatusFilter,
                  diaryStatusFilter,
                  approvalStatusFilter,
                  fromDate: fromDate?.format('YYYY-MM-DD'),
                  toDate: toDate?.format('YYYY-MM-DD'),
                  quickFilter,
                  todayIso,
                  weekStartIso,
                }
          ),
        },
    hasClassPlanLink
      ? Boolean(classPlanScope)
      : !shouldSkipLessonPlanListQuery(activeTab, {
          academicYearId: currentYear?.id,
          academicMediumId: currentMedium?.id,
        })
  );
  const isPlansLoading = workspace.isLoading;
  const isPlansFetching = workspace.isFetching;
  const linkedClassName = classPlanScope ? workspace.summary?.options?.classes?.[0] : undefined;
  const classPlanLabel = weeklyScope
    ? `Week of ${formatDateOnly(weeklyScope.weekOf, 'D MMM YYYY')}`
    : 'Overdue lesson plans';
  const tabLoadingState = getLessonPlanTabLoadingState({
    timeline: { isLoading: isTimelineLoading, isFetching: isTimelineFetching },
    lessonPlans: { isLoading: isPlansLoading, isFetching: isPlansFetching },
    teacherDiaries: { isLoading: false, isFetching: false },
    reviewQueue: { isLoading: false, isFetching: false },
  });
  const [homeworkPlan, setHomeworkPlan] = useState<LessonPlanRow | null>(null);
  const { data: homeworkTypeData, isLoading: isHomeworkTypesLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetHomeworkTypesQuery,
    params: { academicMediumId: currentMedium?.id },
    options: { skip: !currentMedium?.id || !homeworkPlan, refetchOnMountOrArgChange: 60 },
  });

  const [createLessonPlan, { isLoading: isCreatingLesson }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateLessonPlanMutation,
    popupConfig: { error: false },
  });
  const [updateLessonPlan, { isLoading: isUpdatingLesson }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateLessonPlanMutation,
    popupConfig: { error: false },
  });
  const [submitLessonPlan, { isLoading: isSubmittingLesson }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSubmitLessonPlanMutation,
    popupConfig: { error: false },
  });
  const isSavingLesson = isCreatingLesson || isUpdatingLesson || isSubmittingLesson;
  const [approveLessonPlan, { isLoading: isApproving }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useApproveLessonPlanMutation,
  });
  const [rejectLessonPlan, { isLoading: isRejecting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRejectLessonPlanMutation,
  });
  const [requestChanges, { isLoading: isRequestingPlanChanges }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRequestPlanChangesMutation,
  });
  const [createHomeworkFromLessonPlan, { isLoading: isCreatingHomeworkFromPlan }] =
    useQueryAndMutation({
      type: 'mutation',
      currentQueryAndMutation: useCreateHomeworkFromLessonPlanMutation,
    });
  const [updateHomeworkStatus, { isLoading: isPublishingHomeworkFromPlan }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateHomeworkStatusMutation,
  });
  const [createTeacherDiary, { isLoading: isCreatingDiary }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateTeacherDiaryMutation,
    popupConfig: { error: false },
  });
  const [updateTeacherDiary, { isLoading: isUpdatingDiary }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateTeacherDiaryMutation,
    popupConfig: { error: false },
  });
  const [submitTeacherDiary, { isLoading: isSubmittingDiary }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSubmitTeacherDiaryMutation,
    popupConfig: { error: false },
  });
  const isSavingDiary = isCreatingDiary || isUpdatingDiary || isSubmittingDiary;

  const lessonPlans = workspace.items;
  const reviewQueuePlans = lessonPlans;

  /**
   * Memoization Justification:
   * - Reconciles two API datasets and prevents repeated O(slots × plans) work during screen renders.
   * - Keeps the timeline slot objects stable until their source data or selected date changes.
   */
  const reconciledTimelineSlots = useMemo(
    () =>
      reconcileTimelineSlots(
        timelineData?.slots || [],
        lessonPlans,
        selectedDate.format('YYYY-MM-DD'),
        timelineData?.teacherId
      ),
    [lessonPlans, selectedDate, timelineData]
  );

  const isReconciledTimelineBusy = tabLoadingState.dailyTimeline;

  const diaryEntries = workspace.diaries;
  const refreshWorkspace = workspace.refresh;
  /** Memoization Justification: submission and review callbacks depend on this active query refresh. */
  const refetchVisitedTabQueries = useCallback(
    () =>
      Promise.all([
        ...(!isTimelineUninitialized ? [refetchTimeline()] : []),
        Promise.resolve(refreshWorkspace()),
      ]),
    [isTimelineUninitialized, refetchTimeline, refreshWorkspace]
  );

  // Dialog / drawer state
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [diaryModalOpen, setDiaryModalOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [editPlan, setEditPlan] = useState<LessonPlanRow | null>(null);
  const [prefillDate, setPrefillDate] = useState<Dayjs | null>(null);
  const [timelinePrefill, setTimelinePrefill] = useState<Partial<LessonFormState> | null>(null);
  const [activePlanForDiary, setActivePlanForDiary] = useState<LessonPlanRow | null>(null);
  const [detailPlan, setDetailPlan] = useState<LessonPlanRow | null>(null);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [homeworkForm, setHomeworkForm] = useState<HomeworkFromPlanForm>({
    homeworkTypeId: '',
    title: '',
    description: '',
    submissionType: 0,
    publishAt: dayjs(),
    dueAt: dayjs().add(1, 'day'),
  });
  const [homeworkInitial, setHomeworkInitial] = useState<HomeworkFromPlanForm | null>(null);
  const [homeworkError, setHomeworkError] = useState('');
  const [homeworkSaveMode, setHomeworkSaveMode] = useState<'draft' | 'publish' | 'schedule' | null>(
    null
  );
  const homeworkSaveLock = useRef(false);
  const [homeworkTouched, setHomeworkTouched] = useState(false);

  const mediumMinDate = useMemo(() => {
    const startStr = currentMedium?.startDate || currentYear?.startDate;
    return startStr ? dayjs(startStr) : undefined;
  }, [currentMedium, currentYear]);

  const mediumMaxDate = useMemo(() => {
    const endStr = currentMedium?.endDate || currentYear?.endDate;
    return endStr ? dayjs(endStr) : undefined;
  }, [currentMedium, currentYear]);

  const homeworkFieldErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    if (!homeworkForm.homeworkTypeId) {
      errors.homeworkTypeId = 'Homework Type is required.';
    }
    if (!homeworkForm.title.trim()) {
      errors.title = 'Homework Title is required.';
    }
    if (!homeworkForm.description.trim()) {
      errors.description = 'Description is required.';
    }

    if (!homeworkForm.publishAt || !homeworkForm.publishAt.isValid()) {
      errors.publishAt = 'Publish Date is required.';
    } else if (mediumMinDate && homeworkForm.publishAt.isBefore(mediumMinDate, 'day')) {
      errors.publishAt = `Publish Date must be on or after ${mediumMinDate.format('DD/MM/YYYY')}`;
    } else if (mediumMaxDate && homeworkForm.publishAt.isAfter(mediumMaxDate, 'day')) {
      errors.publishAt = `Publish Date must be on or before ${mediumMaxDate.format('DD/MM/YYYY')}`;
    }

    if (!homeworkForm.dueAt || !homeworkForm.dueAt.isValid()) {
      errors.dueAt = 'Due Date is required.';
    } else if (mediumMinDate && homeworkForm.dueAt.isBefore(mediumMinDate, 'day')) {
      errors.dueAt = `Due Date must be on or after ${mediumMinDate.format('DD/MM/YYYY')}`;
    } else if (mediumMaxDate && homeworkForm.dueAt.isAfter(mediumMaxDate, 'day')) {
      errors.dueAt = `Due Date must be on or before ${mediumMaxDate.format('DD/MM/YYYY')}`;
    } else if (
      homeworkForm.publishAt &&
      homeworkForm.publishAt.isValid() &&
      (homeworkForm.dueAt.isBefore(homeworkForm.publishAt) ||
        homeworkForm.dueAt.isSame(homeworkForm.publishAt))
    ) {
      errors.dueAt = 'Due date/time must be after publish date/time.';
    }

    return errors;
  }, [homeworkForm, mediumMinDate, mediumMaxDate]);

  /**
   * Memoization Justification:
   * - Keeps the current teacher option stable while the modal is open.
   * - Prevents the modal effect from resetting form fields during topic/objective typing.
   * - The value depends on Redux auth objects that change independently of local form edits.
   */
  const currentTeacherOption = useMemo(() => {
    const teacherId = employee?.id || employee?.employeeId || '';
    const teacherName = getCurrentEmployeeName(employee, user);

    if (!teacherId || !teacherName) {
      return null;
    }

    return {
      value: String(teacherId),
      label: teacherName,
    };
  }, [employee, user]);

  /**
   * Memoization Justification:
   * - Homework type options are passed into a controlled select inside the homework dialog.
   * - Keeping the options stable prevents select reprocessing while teachers edit title/description/date fields.
   * - The list only changes when the homework type API response changes.
   */
  const homeworkTypeOptions = useMemo(
    () =>
      (homeworkTypeData?.data || []).map(
        (item: { id: string; name: string; homeworkTypeName?: string }) => ({
          value: item.id,
          label: item.homeworkTypeName || item.name,
        })
      ),
    [homeworkTypeData]
  );

  const getDiaryForLesson = useCallback(
    (lessonPlanId: string) => diaryEntries.find((e) => e.lessonPlanId === lessonPlanId) ?? null,
    [diaryEntries]
  );

  // ─── Filtered Plans ──────────────────────────────────────────────────────────

  const filteredPlans = lessonPlans;
  // ─── Lesson Plan Handlers ────────────────────────────────────────────────────

  /**
   * Memoization Justification:
   * - This handler is passed to timeline and planner children.
   * - Its dependencies are stable module functions and React state setters.
   */
  const openEditLesson = useCallback((plan: LessonPlanRow) => {
    if (!canEditLessonPlan(plan)) {
      setDetailPlan(plan);
      setDetailDrawerOpen(true);
      shikshaMitraToast.info({ message: getLessonPlanEditLockMessage(plan) });
      return;
    }
    setEditPlan(plan);
    setTimelinePrefill(null);
    setPrefillDate(null);
    setLessonModalOpen(true);
  }, []);

  /**
   * Memoization Justification:
   * - This handler is passed to timeline/weekly/table action renderers.
   * - Keeping it stable avoids unnecessary child action re-renders when filter state changes.
   * - It only mutates drawer state and does not depend on changing row data.
   */
  const openDetails = useCallback((plan: LessonPlanRow) => {
    setDetailPlan(plan);
    setDetailDrawerOpen(true);
  }, []);

  /**
   * Memoization Justification:
   * - This handler is passed to timeline, weekly, and table action renderers.
   * - Keeping it stable avoids rebuilding action menus while unrelated filters change.
   * - It only initializes local dialog state from the selected approved plan.
   */
  const openHomeworkFromPlan = useCallback((plan: LessonPlanRow) => {
    const planStatus = toPlanStatus(plan.planStatus ?? plan.status);
    if (planStatus !== 'Approved') {
      shikshaMitraToast.warning({ message: 'Homework can be created only from an approved plan.' });
      return;
    }

    const normalizedPlan = {
      ...plan,
      planStatus,
      status: planStatus,
      className: plan.className || plan.standardName || '',
      divisionName: plan.divisionName || '',
      subjectName: plan.subjectName || '',
    };

    setHomeworkPlan(normalizedPlan);
    const initialForm: HomeworkFromPlanForm = {
      homeworkTypeId: '',
      title: normalizedPlan.topic || `${normalizedPlan.subjectName} Homework`,
      description: [
        normalizedPlan.learningObjective
          ? `Learning objective: ${normalizedPlan.learningObjective}`
          : '',
        normalizedPlan.resourcesRequired
          ? `Reference resources: ${normalizedPlan.resourcesRequired}`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      submissionType: 0,
      publishAt: dayjs(),
      dueAt: dayjs().add(1, 'day'),
    };
    setHomeworkInitial(initialForm);
    setHomeworkForm(initialForm);
    setHomeworkError('');
    setHomeworkTouched(false);
  }, []);

  const closeHomeworkFromPlan = () => {
    setHomeworkPlan(null);
    setHomeworkError('');
    setHomeworkTouched(false);
  };

  const saveHomeworkFromPlan = async (mode: 'draft' | 'publish' | 'schedule') => {
    if (!homeworkPlan || homeworkSaveLock.current) return;
    setHomeworkTouched(true);
    setHomeworkError('');

    if (!currentMedium?.id) {
      shikshaMitraToast.error({ message: 'Academic medium is required before creating homework.' });
      return;
    }

    if (Object.keys(homeworkFieldErrors).length > 0) {
      return;
    }

    homeworkSaveLock.current = true;
    setHomeworkSaveMode(mode);
    try {
      const response = await createHomeworkFromLessonPlan({
        id: homeworkPlan.id,
        body: {
          academicMediumId: currentMedium.id,
          homeworkTypeId: homeworkForm.homeworkTypeId,
          title: homeworkForm.title.trim(),
          description: homeworkForm.description.trim(),
          submissionType: homeworkForm.submissionType,
          publishAt: homeworkForm.publishAt!.toISOString(),
          dueAt: homeworkForm.dueAt!.toISOString(),
        },
      }).unwrap();

      const createdHomeworkId = response?.data?.id || response?.id;
      if (mode === 'publish') {
        if (!createdHomeworkId) {
          throw new Error('The created homework ID was not returned.');
        }
        await updateHomeworkStatus({ homeworkId: createdHomeworkId, status: 1 }).unwrap();
      }

      closeHomeworkFromPlan();
      shikshaMitraToast.success({
        message:
          mode === 'publish'
            ? 'Homework created and published successfully.'
            : mode === 'schedule'
              ? 'Homework created and scheduled successfully.'
              : 'Homework saved as draft successfully.',
      });
    } catch (err: unknown) {
      setHomeworkError(
        academicErrorText(err, 'data', 'error', 'message') ||
          academicErrorText(err, 'message') ||
          'Unable to save homework.'
      );
    } finally {
      homeworkSaveLock.current = false;
      setHomeworkSaveMode(null);
    }
  };

  const shouldScheduleHomework = Boolean(
    homeworkForm.publishAt && homeworkForm.publishAt.isAfter(dayjs())
  );
  const isSavingHomeworkFromPlan =
    homeworkSaveMode !== null || isCreatingHomeworkFromPlan || isPublishingHomeworkFromPlan;
  const { requestNavigation: requestHomeworkNavigation, confirmation: homeworkConfirmation } =
    useUnsavedNavigation(
      Boolean(homeworkPlan && JSON.stringify(homeworkForm) !== JSON.stringify(homeworkInitial)),
      {
        guardContextChanges: true,
        blockNavigation: Boolean(homeworkPlan) && isSavingHomeworkFromPlan,
        onNavigationApproved: closeHomeworkFromPlan,
      }
    );
  const requestHomeworkClose = () => requestHomeworkNavigation(() => {});

  const handleSaveLesson = useCallback(
    async (form: LessonFormState, submitAfterSave: boolean) => {
      const missingFields = [
        !planYearId && 'academic year',
        !form.teacherId && 'teacher',
        !form.standardId && 'class',
        !form.divisionId && 'division',
        !form.subjectId && 'subject',
        !form.chapterId && 'chapter',
      ].filter(Boolean);

      if (missingFields.length > 0) {
        shikshaMitraToast.warning({
          message: `Please select a valid ${missingFields.join(', ')} before saving.`,
        });
        return;
      }

      const plannedDate = datePickerToDateTimeOffset(form.plannedDate || dayjs(todayIso));

      const planDetailsPayload = {
        chapterId: form.chapterId,
        topic: form.topic.trim(),
        learningObjective: form.learningObjective.trim(),
        teachingMethod: form.teachingMethod,
        resourcesRequired: form.resourcesRequired.trim(),
        plannedCompletionPercentage: form.plannedCompletionPercentage,
      };

      const createPayload = {
        academicYearId: planYearId,
        // Teachers must submit their HR employee ID, never the identity-user ID
        // or a stale value retained by the modal form.
        teacherId: !canReviewSubmissions && currentTeacherId ? currentTeacherId : form.teacherId,
        standardId: form.standardId,
        divisionId: form.divisionId,
        subjectId: form.subjectId,
        plannedDate,
        timetableSlotId: form.timetableSlotId || null,
        isAiGenerated: form.source === 'AiGenerated',
        // LessonPlanStatus: Draft = 0, Submitted = 1. The create endpoint
        // applies this transition atomically for the modal's primary action.
        status: submitAfterSave ? 1 : 0,
        ...planDetailsPayload,
      };

      let result;
      if (form.id) {
        result = await updateLessonPlan({ id: form.id, body: planDetailsPayload }).unwrap();
      } else {
        result = await createLessonPlan(createPayload).unwrap();
      }

      const resultId =
        result?.id || result?.result?.id || result?.result?.Id || result?.Id || form.id;
      // New plans are submitted by the create payload. Existing plans still
      // use the guarded submit endpoint after their editable fields update.
      if (submitAfterSave && form.id && resultId) {
        await submitLessonPlan({ id: resultId }).unwrap();
      }

      setLessonModalOpen(false);
      shikshaMitraToast.success({
        message: submitAfterSave
          ? 'Lesson plan submitted for review.'
          : 'Lesson plan saved as draft.',
      });
      // The mutations invalidate the lesson-plan tag, so active timeline/list queries refresh
      // in the background without keeping this completed form open.
    },
    [
      createLessonPlan,
      canReviewSubmissions,
      planYearId,
      currentTeacherId,
      updateLessonPlan,
      submitLessonPlan,
    ]
  );

  const submitPlan = useCallback(
    async (planId: string) => {
      try {
        await submitLessonPlan({ id: planId }).unwrap();
        refetchVisitedTabQueries();
        shikshaMitraToast.success({ message: 'Lesson plan submitted for review.' });
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message:
            academicErrorText(err, 'data', 'error', 'message') || 'Failed to submit lesson plan.',
        });
      }
    },
    [submitLessonPlan, refetchVisitedTabQueries]
  );

  // ─── Diary Handlers ──────────────────────────────────────────────────────────

  const savedDiaryId = useRef<string | undefined>(undefined);
  const openDiary = useCallback((plan: LessonPlanRow) => {
    savedDiaryId.current = plan.teacherDiaryId;
    setActivePlanForDiary(plan);
    setDiaryModalOpen(true);
  }, []);

  const handleSaveDiary = useCallback(
    async (
      form: DiaryFormState,
      submit: boolean,
      saveEvidence?: (diaryId: string) => Promise<void>
    ) => {
      try {
        const existingDiary = getDiaryForLesson(form.lessonPlanId);
        const body = {
          lessonPlanId: form.lessonPlanId,
          actualDate: datePickerToDateTimeOffset(form.actualDate || dayjs(todayIso)),
          classConducted: form.classConducted,
          actualTopicCovered: form.classConducted ? form.actualTopicCovered : '',
          actualContentSummary: form.actualContentSummary,
          actualCompletionPercentage: form.classConducted ? form.actualCompletionPercentage : 0,
          teachingMethodUsed: form.teachingMethodUsed,
          studentResponse: form.studentResponse,
          classUnderstandingLevel: form.classUnderstandingLevel,
          studentEngagementLevel: form.studentEngagementLevel,
          needRevision: form.needRevision,
          reflection: form.reflection,
          whatWentWell: form.whatWentWell,
          whatWasDifficult: form.whatWasDifficult,
          studentsNeedingSupport: form.studentsNeedingSupport,
          nextClassFollowUp: form.nextClassFollowUp,
          remedialActionRequired: form.remedialActionRequired,
          homeworkAssigned: form.homeworkAssigned,
          missedReason: form.missedReason || null,
          rescheduledToDate: datePickerToDateTimeOffset(form.rescheduledToDate),
          isBackdated: form.isBackdated,
          backdatedReason: form.backdatedReason,
          teacherRemarks: form.teacherRemarks,
        };

        let diaryId = savedDiaryId.current ?? existingDiary?.id;
        if (diaryId) {
          await updateTeacherDiary({ id: diaryId, body }).unwrap();
        } else {
          const createdDiary = await createTeacherDiary(body).unwrap();
          diaryId = createdDiary.id;
        }

        if (!diaryId) throw new Error('Teacher diary could not be identified after saving.');
        savedDiaryId.current = diaryId;
        await saveEvidence?.(diaryId);

        if (submit) {
          await submitTeacherDiary({ id: diaryId }).unwrap();
        }

        setDiaryModalOpen(false);
        await refetchVisitedTabQueries();
        shikshaMitraToast.success({
          message: submit ? 'Teacher diary submitted successfully.' : 'Teacher diary notes saved.',
        });
      } catch (err: unknown) {
        const errorMsg =
          academicErrorText(err, 'data', 'detail') ||
          academicErrorText(err, 'data', 'title') ||
          academicErrorText(err, 'data', 'error', 'message') ||
          academicErrorText(err, 'detail') ||
          academicErrorText(err, 'message') ||
          'Could not save the diary. Try again.';
        throw new Error(errorMsg);
      }
    },
    [
      createTeacherDiary,
      getDiaryForLesson,
      refetchVisitedTabQueries,
      submitTeacherDiary,
      updateTeacherDiary,
    ]
  );

  // ─── Review Handlers ─────────────────────────────────────────────────────────

  const handleApprove = useCallback(
    async (target: ReviewTarget, comment: string, updateProgress = true) => {
      if (!canAdd || !canReviewSubmissions) return false;
      try {
        if (target.type === 'diary') {
          shikshaMitraToast.info({
            message: updateProgress
              ? 'Diary approval with progress update is not wired yet.'
              : 'Diary approval is not wired yet.',
          });
          return false;
        }
        await approveLessonPlan({ id: target.id, body: { comment } }).unwrap();
        refetchVisitedTabQueries();
        shikshaMitraToast.success({ message: 'Approved successfully.' });
        return true;
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message: academicErrorText(err, 'data', 'error', 'message') || 'Failed to approve.',
        });
        return false;
      }
    },
    [approveLessonPlan, canAdd, canReviewSubmissions, refetchVisitedTabQueries]
  );

  const handleReject = useCallback(
    async (target: ReviewTarget, comment: string) => {
      if (!canAdd || !canReviewSubmissions) return false;
      try {
        if (target.type === 'diary') {
          shikshaMitraToast.info({ message: 'Diary rejection is not wired yet.' });
          return false;
        }
        if (!comment) {
          shikshaMitraToast.warning({ message: 'Please provide a reason.' });
          return false;
        }
        await rejectLessonPlan({ id: target.id, body: { comment } }).unwrap();
        refetchVisitedTabQueries();
        shikshaMitraToast.success({ message: 'Rejected and returned for correction.' });
        return true;
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message: academicErrorText(err, 'data', 'error', 'message') || 'Failed to reject.',
        });
        return false;
      }
    },
    [rejectLessonPlan, canAdd, canReviewSubmissions, refetchVisitedTabQueries]
  );

  const handleRequestChanges = useCallback(
    async (target: ReviewTarget, comment: string) => {
      if (!canAdd || !canReviewSubmissions) return false;
      try {
        if (target.type === 'diary') {
          shikshaMitraToast.info({ message: 'Diary change request is not wired yet.' });
          return false;
        }
        if (!comment) {
          shikshaMitraToast.warning({ message: 'Please provide comments.' });
          return false;
        }
        await requestChanges({ id: target.id, body: { comment } }).unwrap();
        refetchVisitedTabQueries();
        shikshaMitraToast.success({ message: 'Changes requested successfully.' });
        return true;
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message:
            academicErrorText(err, 'data', 'error', 'message') || 'Failed to request changes.',
        });
        return false;
      }
    },
    [requestChanges, canAdd, canReviewSubmissions, refetchVisitedTabQueries]
  );
  return {
    tabIds,
    router,
    currentYear,
    currentMedium,
    canView,
    canAdd,
    canViewHeatmap,
    canReviewSubmissions,
    pendingReviewCount,
    activeTab,
    wantsOverduePlans,
    classPlanScope,
    hasClassPlanLink,
    wantsClassLogs,
    linkedLogScope,
    classLogScope,
    planYearId,
    isLessonLogTab,
    logDate,
    getWorkspaceHref,
    setActiveTab,
    clearClassPlanFilter,
    clearClassLogFilter,
    reviewStatusFilter,
    setReviewStatusFilter,
    reviewCriteria,
    setReviewCriteria,
    currentTeacherId,
    selectedDate,
    setSelectedDate,
    timelineData,
    isTimelineError,
    refetchTimeline,
    quickFilter,
    setQuickFilter,
    workspace,
    isPlansFetching,
    linkedClassName,
    classPlanLabel,
    tabLoadingState,
    homeworkPlan,
    isHomeworkTypesLoading,
    isSavingLesson,
    isApproving,
    isRejecting,
    isRequestingPlanChanges,
    isSavingDiary,
    lessonPlans,
    reviewQueuePlans,
    reconciledTimelineSlots,
    isReconciledTimelineBusy,
    diaryEntries,
    lessonModalOpen,
    setLessonModalOpen,
    diaryModalOpen,
    setDiaryModalOpen,
    aiDrawerOpen,
    setAiDrawerOpen,
    editPlan,
    setEditPlan,
    prefillDate,
    setPrefillDate,
    timelinePrefill,
    setTimelinePrefill,
    activePlanForDiary,
    detailPlan,
    detailDrawerOpen,
    setDetailDrawerOpen,
    homeworkForm,
    setHomeworkForm,
    homeworkError,
    homeworkSaveMode,
    homeworkTouched,
    mediumMinDate,
    mediumMaxDate,
    homeworkFieldErrors,
    currentTeacherOption,
    homeworkTypeOptions,
    getDiaryForLesson,
    filteredPlans,
    openEditLesson,
    openDetails,
    openHomeworkFromPlan,
    saveHomeworkFromPlan,
    shouldScheduleHomework,
    isSavingHomeworkFromPlan,
    homeworkConfirmation,
    requestHomeworkClose,
    handleSaveLesson,
    submitPlan,
    openDiary,
    handleSaveDiary,
    handleApprove,
    handleReject,
    handleRequestChanges,
  };
}
