import type { RootState } from 'src/redux/store';
import type { Standards } from 'src/types/school';

import dayjs from 'dayjs';
import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Alert, Stack, Button, Drawer, Skeleton } from '@mui/material';
import { useGetExaminationTypesQuery } from 'src/redux/academicAPI/ExaminationApi/examSetting/exam-type-api';
import { useGetGradeScalingsQuery } from 'src/redux/academicAPI/ExaminationApi/examSetting/grade-scalling-api';
import { useGetSeatingPlanWorkspaceQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/guided-seat-allocationApi';
import {
  useGetExamScheduleQuery,
  useGetExamSubjectsQuery,
  useGetExamBasicDetailsQuery,
  useGetExamRoomAssignmentsQuery,
} from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';

import { mapBackendToFormik } from './initialValues';
import { getExamStatusMeta } from '../scheduleExamStatus';
import { formatExamDateRange } from '../schedule-exam-date-range';
import { ScheduleExamPreviewHeader } from './ScheduleExamPreviewHeader';
import { ScheduleExamPreviewAlerts } from './ScheduleExamPreviewAlerts';
import { ScheduleExamPreviewActions } from './ScheduleExamPreviewActions';
import { ScheduleExamSeatingSection } from './ScheduleExamSeatingSection';
import { getReadinessSummary, buildExamPlanningIssues } from './scheduleExamPlanningUtils';
import {
  ScheduleExamStatusSummary,
  ScheduleExamPreviewOverview,
} from './ScheduleExamPreviewOverview';
import {
  type DateGroup,
  type SubjectRowItem,
  ScheduleExamScheduleSection,
} from './ScheduleExamScheduleSection';

import type { ExamPreview, IExamSubject } from '../type';

type ScheduleExamPreviewDrawerProps = {
  open: boolean;
  exam: ExamPreview | null;
  canEdit?: boolean;
  onClose: () => void;
  onEdit?: (exam: ExamPreview) => void;
  onViewTimetable?: (exam: ExamPreview) => void;
  onPublish?: (exam: ExamPreview) => void;
};

const getSubjectRows = (subjects: IExamSubject[] = []): SubjectRowItem[] =>
  subjects.flatMap<SubjectRowItem>((subject) => {
    if (subject.electiveGroupId && Array.isArray(subject.subjects)) {
      return subject.subjects.map((item) => ({
        ...item,
        subjectName: item.subjectName || item.name || '',
        subjectId: item.subjectId || item.id || '',
        groupName: subject.electiveGroupName || item.electiveGroupName || subject.subjectName,
      }));
    }
    return [subject];
  });

const ScheduleExamPreviewDrawer = ({
  open,
  exam,
  canEdit,
  onClose,
  onEdit,
  onViewTimetable,
  onPublish,
}: ScheduleExamPreviewDrawerProps) => {
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);
  const { permissions } = useSelector((state: RootState) => state.auth);
  const examId = exam?.examId || exam?.id || '';
  const canViewSeating = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.seatAllocation}.View`
  );
  const seatingQuery = useGetSeatingPlanWorkspaceQuery(
    { examId },
    { skip: !open || !examId || !canViewSeating, refetchOnMountOrArgChange: true }
  );

  const { data: examTypeData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExaminationTypesQuery,
    params: { academicMediumId: medium?.id },
    options: { skip: !open || !medium?.id },
  });
  const { data: gradeScalingsData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGradeScalingsQuery,
    params: { academicMediumId: medium?.id },
    options: { skip: !open || !medium?.id },
  });
  const {
    currentData: basicDetails,
    isLoading: basicLoading,
    isFetching: basicFetching,
    isError: basicError,
    refetch: retryBasic,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamBasicDetailsQuery,
    params: { examId },
    options: { skip: !open || !examId },
  });
  const {
    currentData: scheduleDetails,
    isLoading: scheduleLoading,
    isFetching: scheduleFetching,
    isError: scheduleError,
    refetch: retrySchedule,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamScheduleQuery,
    params: { examId },
    options: { skip: !open || !examId },
  });
  const {
    currentData: roomAssignmentData,
    isLoading: roomLoading,
    isFetching: roomFetching,
    isError: roomError,
    refetch: retryRooms,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamRoomAssignmentsQuery,
    params: { examId },
    options: { skip: !open || !examId },
  });
  const {
    currentData: examSubjectsData,
    isLoading: subjectsLoading,
    isFetching: subjectsFetching,
    isError: subjectsError,
    refetch: retrySubjects,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamSubjectsQuery,
    params: { examId },
    options: { skip: !open || !examId },
  });

  const isDetailsLoading =
    basicLoading ||
    scheduleLoading ||
    roomLoading ||
    subjectsLoading ||
    basicFetching ||
    scheduleFetching ||
    roomFetching ||
    subjectsFetching;
  const detailsError =
    basicError ||
    scheduleError ||
    subjectsError ||
    !basicDetails ||
    !scheduleDetails ||
    !examSubjectsData;

  const hydratedExam = basicDetails
    ? mapBackendToFormik(
        basicDetails,
        scheduleDetails ?? null,
        roomError ? null : (roomAssignmentData ?? null),
        examSubjectsData ?? null,
        examTypeData?.items ?? []
      )
    : null;

  const rawSubjectRows = getSubjectRows(hydratedExam?.subjects ?? []);

  // Strict chronological sorting: Date ascending, then start time ascending
  const sortedSubjectRows = useMemo(
    () =>
      [...rawSubjectRows].sort((a, b) => {
        if (!a.examDate && !b.examDate) {
          return (a.subjectName || '').localeCompare(b.subjectName || '');
        }
        if (!a.examDate) return 1;
        if (!b.examDate) return -1;

        const dateA = dayjs(a.examDate);
        const dateB = dayjs(b.examDate);
        if (!dateA.isSame(dateB, 'day')) {
          return dateA.isBefore(dateB) ? -1 : 1;
        }

        if (a.startTime && b.startTime) {
          const timeA = dayjs(a.startTime);
          const timeB = dayjs(b.startTime);
          if (!timeA.isSame(timeB, 'minute')) {
            return timeA.isBefore(timeB) ? -1 : 1;
          }
        }

        return (a.subjectName || '').localeCompare(b.subjectName || '');
      }),
    [rawSubjectRows]
  );

  // Clean date grouping
  const dateGroups: DateGroup[] = useMemo(() => {
    const groups: DateGroup[] = [];
    const map = new Map<string, SubjectRowItem[]>();
    const unscheduled: SubjectRowItem[] = [];

    sortedSubjectRows.forEach((subject) => {
      if (!subject.examDate || !dayjs(subject.examDate).isValid()) {
        unscheduled.push(subject);
        return;
      }
      const key = dayjs(subject.examDate).format('YYYY-MM-DD');
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(subject);
    });

    map.forEach((subjects, key) => {
      const d = dayjs(key);
      groups.push({
        dateKey: key,
        formattedDate: d.format('DD-MM-YYYY'),
        dayOfWeek: d.format('dddd'),
        subjects,
      });
    });

    if (unscheduled.length > 0) {
      groups.push({
        dateKey: 'unscheduled',
        formattedDate: 'Date Not Set',
        dayOfWeek: '',
        subjects: unscheduled,
      });
    }

    return groups;
  }, [sortedSubjectRows]);

  const readiness = hydratedExam
    ? getReadinessSummary(buildExamPlanningIssues(hydratedExam))
    : null;
  const issueCount = readiness ? readiness.blocking.length : (exam?.issueCount ?? 0);
  const hasListWarningCount =
    exam?.warningCount !== null &&
    exam?.warningCount !== undefined &&
    Number.isFinite(Number(exam.warningCount));
  const warningCount = hasListWarningCount
    ? Number(exam.warningCount)
    : readiness
      ? readiness.warnings.length
      : 0;

  const previewExam = hydratedExam
    ? {
        ...exam,
        ...hydratedExam,
        examId,
        examTypeName: hydratedExam.examTypeName || exam?.examTypeName,
        standardName: exam?.standardName,
        divisions: exam?.divisions,
        subjectCount: sortedSubjectRows.length,
        issueCount,
        warningCount,
      }
    : exam;

  const meta = getExamStatusMeta(previewExam || exam || {});

  const dateRange = formatExamDateRange(previewExam?.startDate, previewExam?.endDate);

  const allStandards = useMemo<Standards[]>(
    () =>
      medium?.educationMediumStages?.flatMap(
        (stage: { standards: Standards[] }) => stage.standards || []
      ) || [],
    [medium]
  );

  const allDivisionsInMedium = useMemo(() => {
    const map = new Map<string, string>();
    allStandards.forEach((std) => {
      (std.divisions || []).forEach((div) => {
        if (div.id && div.name) {
          map.set(div.id, div.name);
        }
      });
    });
    return map;
  }, [allStandards]);

  const targetStandardId =
    previewExam?.standardId ||
    previewExam?.className ||
    basicDetails?.standardId ||
    exam?.standardId ||
    exam?.className;

  const matchedStandard = useMemo(
    () => allStandards.find((s) => s.id === targetStandardId),
    [allStandards, targetStandardId]
  );

  const resolvedStandardName =
    previewExam?.standardName ||
    exam?.standardName ||
    previewExam?.standard ||
    exam?.standard ||
    matchedStandard?.name ||
    '-';

  const resolvedDivisions: string[] = useMemo(() => {
    const rawDivisions =
      previewExam?.divisions ||
      basicDetails?.divisionIds ||
      exam?.divisions ||
      exam?.divisionIds ||
      [];
    const list: (string | { name: string })[] = Array.isArray(rawDivisions)
      ? rawDivisions
      : rawDivisions
        ? [rawDivisions]
        : [];
    return list
      .map((item): string => {
        if (!item) return '';
        if (typeof item === 'object' && item.name) return item.name;
        const str = String(item);
        if (allDivisionsInMedium.has(str)) {
          return allDivisionsInMedium.get(str)!;
        }
        return str;
      })
      .filter((d: string) => Boolean(d) && d !== 'all')
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [
    allDivisionsInMedium,
    basicDetails?.divisionIds,
    exam?.divisionIds,
    exam?.divisions,
    previewExam?.divisions,
  ]);

  const seatingDivisions = (hydratedExam?.divisions ?? [])
    .filter((id) => id !== 'all')
    .map((id) => ({
      id,
      name: allDivisionsInMedium.get(id) ?? 'Division name unavailable',
    }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  const resolvedCreatedBy =
    previewExam?.creatorName ||
    previewExam?.createdByName ||
    basicDetails?.creatorName ||
    basicDetails?.createdByName ||
    basicDetails?.createdBy ||
    basicDetails?.createdByUser ||
    exam?.creatorName ||
    exam?.createdByName ||
    exam?.createdBy ||
    '-';

  const gradingScaleId = previewExam?.gradingScaleId || exam?.gradingScaleId;
  const gradeScalingsList = gradeScalingsData?.items ?? gradeScalingsData?.data ?? [];
  const gradingScaleName = gradingScaleId
    ? gradeScalingsList.find((item: { id: string; name: string }) => item.id === gradingScaleId)
        ?.name || '-'
    : '-';

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-label': 'Exam Preview',
        sx: {
          width: { xs: '100%', sm: 620, lg: 680 },
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          overflow: 'hidden',
          bgcolor: 'background.neutral',
        },
      }}
    >
      <ScheduleExamPreviewHeader
        dateRange={dateRange}
        examName={previewExam?.examName || 'Exam preview'}
        onClose={onClose}
        statusColor={meta.color}
        statusLabel={meta.label}
      />

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        <Box sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
          {isDetailsLoading ? (
            <Stack spacing={2} aria-label="Loading exam details" aria-busy="true">
              <Skeleton variant="rounded" height={148} />
              <Skeleton variant="rounded" height={220} />
              <Skeleton variant="rounded" height={140} />
            </Stack>
          ) : detailsError ? (
            <Alert
              severity="error"
              action={
                <Button
                  size="small"
                  onClick={() => {
                    if (basicError || !basicDetails) retryBasic();
                    if (scheduleError || !scheduleDetails) retrySchedule();
                    if (subjectsError || !examSubjectsData) retrySubjects();
                  }}
                >
                  Try again
                </Button>
              }
            >
              Exam details could not be loaded.
            </Alert>
          ) : (
            <Stack spacing={2}>
              <ScheduleExamSeatingSection
                subjects={sortedSubjectRows}
                divisions={seatingDivisions}
                roomDetails={hydratedExam?.roomDetails ?? {}}
                roomNames={roomAssignmentData?.roomNames ?? {}}
                roomError={roomError || !roomAssignmentData}
                retryRooms={retryRooms}
                seating={seatingQuery.currentData?.readiness}
                seatingLoading={seatingQuery.isFetching}
                seatingError={seatingQuery.isError}
                canViewSeating={canViewSeating}
                retrySeating={seatingQuery.refetch}
              />
              <ScheduleExamPreviewOverview
                className={resolvedStandardName}
                createdBy={resolvedCreatedBy}
                divisions={resolvedDivisions}
                examType={previewExam?.examTypeName || '-'}
                gradingScale={gradingScaleName}
              />
              <ScheduleExamStatusSummary
                issueCount={issueCount}
                subjectCount={sortedSubjectRows.length}
                warningCount={warningCount}
              />
              <ScheduleExamPreviewAlerts readiness={readiness} warningCount={warningCount} />
              <ScheduleExamScheduleSection
                dateGroups={dateGroups}
                subjectCount={sortedSubjectRows.length}
              />
            </Stack>
          )}
        </Box>
      </Box>

      {!isDetailsLoading && !detailsError && previewExam && (
        <ScheduleExamPreviewActions
          canEdit={canEdit}
          exam={previewExam}
          onEdit={onEdit}
          onPublish={onPublish}
          onViewTimetable={onViewTimetable}
        />
      )}
    </Drawer>
  );
};

export default ScheduleExamPreviewDrawer;
