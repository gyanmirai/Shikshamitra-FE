import type { IData } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useMemo } from 'react';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { Stack, Typography, LinearProgress } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { useLessonWorkspace } from './useLessonWorkspace';
import { getLessonPlanTableActions } from './lessonPlanTableActions';
import {
  renderPlanStatus,
  renderDiaryStatus,
  PlanStatusHeaderTooltip,
  DiaryStatusHeaderTooltip,
} from './lesson-presentation';

import type { PlanStatus, DiaryStatus, LessonPlanRow } from './lessonPlanData';

export function useLessonColumns() {
  const lessonWorkspace = useLessonWorkspace();
  const {
    getDiaryForLesson,
    currentTeacherId,
    canAdd,
    canView,
    openDiary,
    openDetails,
    canReviewSubmissions,
  } = lessonWorkspace;

  // ─── Status Descriptions & Rich Tooltips ───────────────────────────────────

  const actionColumn = useMemo(
    () => ({
      id: 'actions',
      label: 'Actions',
      minWidth: 120,
      align: 'left' as const,
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right' as const,
      render: (_v: unknown, row: unknown) => {
        const plan = row as LessonPlanRow;
        const diary = getDiaryForLesson(plan.id);
        const isApproved = plan.planStatus === 'Approved';
        const isCancelled = plan.planStatus === 'Cancelled';
        const isDiaryDisabled = !isApproved || isCancelled;
        const isOwner = plan.teacherId === currentTeacherId;

        const diaryTooltipTitle = isCancelled
          ? 'Lesson plan is cancelled.'
          : !isApproved
            ? 'Lesson plan must be approved to add or edit diary notes.'
            : diary
              ? 'Edit diary notes'
              : 'Add diary notes';
        const actions = getLessonPlanTableActions(plan, {
          canManageDiary: canAdd && isOwner,
          canView,
          hasDiary: Boolean(diary),
          diaryDisabled: isDiaryDisabled,
          diaryTooltip: diaryTooltipTitle,
          onOpenDiary: openDiary,
          onViewDetails: openDetails,
        });

        return (
          <AdaptiveThreeDotsActions
            actions={actions}
            placement="right-top"
            moreLabel="More lesson plan actions"
          />
        );
      },
    }),
    [openDiary, openDetails, getDiaryForLesson, currentTeacherId, canAdd, canView]
  );

  const lessonColumns = useMemo(
    () => [
      {
        id: 'plannedDate',
        label: 'Date',
        align: 'left' as const,
        filterType: 'date' as const,
        minWidth: 120,
        sticky: true,
        render: (v: string) => (v ? dayjs(v).format('DD-MM-YYYY') : '—'),
      },
      {
        id: 'period',
        label: 'Period',
        align: 'left' as const,
        minWidth: 110,
        filterType: 'string' as const,
      },
      {
        id: 'plannedTime',
        label: 'Time',
        align: 'left' as const,
        minWidth: 120,
        render: (v: string) => v || '—',
      },
      {
        id: 'className',
        label: 'Class / Div',
        align: 'left' as const,
        minWidth: 120,
        filterType: 'enum' as const,
        render: (_v: unknown, row: IData) => `${row.className}-${row.divisionName}`,
      },
      {
        id: 'subjectName',
        label: 'Subject',
        align: 'left' as const,
        minWidth: 130,
        filterType: 'enum' as const,
      },
      {
        id: 'chapterName',
        label: 'Chapter',
        align: 'left' as const,
        minWidth: 150,
        filterType: 'string' as const,
      },
      {
        id: 'topic',
        label: 'Topic',
        align: 'left' as const,
        minWidth: 200,
        filterType: 'string' as const,
      },
      {
        id: 'teacherName',
        label: 'Teacher',
        align: 'left' as const,
        minWidth: 160,
        filterType: 'enum' as const,
      },
      {
        id: 'insightMessage',
        label: 'Insight',
        filterType: 'string' as const,
        align: 'left' as const,
        minWidth: 220,
        isFilter: true,
        render: (v: string, row: IData) =>
          v ? (
            <CustomTooltip title={v} placement="top" arrow>
              <Stack direction="row" spacing={0.75} alignItems="flex-start">
                <Iconify
                  icon="mdi:information-outline"
                  width={16}
                  sx={{
                    mt: 0.25,
                    flexShrink: 0,
                    color: row.insightSeverity === 'error' ? 'error.main' : 'warning.main',
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    lineHeight: 1.3,
                    cursor: 'pointer',
                  }}
                >
                  {v}
                </Typography>
              </Stack>
            </CustomTooltip>
          ) : (
            '-'
          ),
      },
      {
        id: 'plannedCompletionPercentage',
        label: 'Planned %',
        align: 'left' as const,
        filterType: 'number' as const,
        minWidth: 110,
        render: (v: number) => (
          <Stack spacing={1}>
            <Typography variant="body2">{v}%</Typography>
            <LinearProgress variant="determinate" value={v} sx={{ height: 4, borderRadius: 1 }} />
          </Stack>
        ),
      },
      {
        id: 'actualCompletionPercentage',
        label: 'Actual %',
        align: 'left' as const,
        filterType: 'number' as const,
        minWidth: 110,
        render: (v: number) => (
          <Stack spacing={1}>
            <Typography variant="body2">{v}%</Typography>
            <LinearProgress
              variant="determinate"
              value={v}
              color="success"
              sx={{ height: 4, borderRadius: 1 }}
            />
          </Stack>
        ),
      },
      {
        id: 'planStatus',
        label: (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Typography variant="subtitle2" fontWeight={700} fontSize="0.9rem">
              Plan Status
            </Typography>
            <CustomTooltip title={PlanStatusHeaderTooltip} placement="top" arrow>
              <Iconify
                icon="lucide:info"
                width={14}
                height={14}
                sx={{ color: 'text.secondary', cursor: 'pointer' }}
              />
            </CustomTooltip>
          </Stack>
        ),
        align: 'left' as const,
        sticky: true,
        stickyPosition: 'right' as const,
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Draft', value: 'Draft' },
          { label: 'Submitted', value: 'Submitted' },
          { label: 'Approved', value: 'Approved' },
          { label: 'Rejected', value: 'Rejected' },
          { label: 'Cancelled', value: 'Cancelled' },
        ],
        minWidth: 70,
        maxWidth: 180,
        render: (v: PlanStatus) => renderPlanStatus(v),
      },
      {
        id: 'diaryStatus',
        label: (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Typography variant="subtitle2" fontWeight={700} fontSize="0.9rem">
              Diary Status
            </Typography>
            <CustomTooltip title={DiaryStatusHeaderTooltip} placement="top" arrow>
              <Iconify
                icon="lucide:info"
                width={14}
                height={14}
                sx={{ color: 'text.secondary', cursor: 'pointer' }}
              />
            </CustomTooltip>
          </Stack>
        ),
        align: 'left' as const,
        sticky: true,
        stickyPosition: 'right' as const,
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Pending', value: 'NotSubmitted' },
          { label: 'Draft', value: 'Draft' },
          { label: 'Submitted', value: 'Submitted' },
          { label: 'Approved', value: 'Approved' },
          { label: 'Rejected', value: 'Rejected' },
        ],
        minWidth: 80,
        render: (v: DiaryStatus) => renderDiaryStatus(v),
      },
      actionColumn,
    ],
    [actionColumn]
  );

  const diaryColumns = useMemo(
    () => [
      {
        id: 'plannedDate',
        label: 'Date',
        align: 'left' as const,
        filterType: 'date' as const,
        minWidth: 120,
        sticky: true,
        render: (v: string) => (v ? dayjs(v).format('DD-MM-YYYY') : '—'),
      },
      {
        id: 'period',
        label: 'Period',
        align: 'left' as const,
        minWidth: 110,
        filterType: 'string' as const,
      },
      {
        id: 'className',
        label: 'Class/Div',
        align: 'left' as const,
        minWidth: 120,
        filterType: 'enum' as const,
        render: (_v: unknown, r: IData) => `${r.className}-${r.divisionName}`,
      },
      {
        id: 'subjectName',
        label: 'Subject',
        align: 'left' as const,
        minWidth: 130,
        filterType: 'enum' as const,
      },
      {
        id: 'chapterName',
        label: 'Chapter',
        align: 'left' as const,
        minWidth: 150,
        filterType: 'string' as const,
      },
      {
        id: 'topic',
        label: 'Topic',
        align: 'left' as const,
        minWidth: 200,
        filterType: 'string' as const,
      },
      {
        id: 'teacherName',
        label: 'Teacher',
        align: 'left' as const,
        minWidth: 160,
        filterType: 'enum' as const,
      },
      {
        id: 'actualCompletionPercentage',
        label: 'Actual %',
        align: 'left' as const,
        filterType: 'number' as const,
        minWidth: 110,
        render: (v: number) => `${v}%`,
      },
      {
        id: 'diaryStatus',
        label: (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Typography variant="subtitle2" fontWeight={700} fontSize="0.8125rem">
              Diary Status
            </Typography>
            <CustomTooltip title={DiaryStatusHeaderTooltip} placement="top" arrow>
              <Iconify
                icon="lucide:info"
                width={14}
                height={14}
                sx={{ color: 'text.secondary', cursor: 'pointer' }}
              />
            </CustomTooltip>
          </Stack>
        ),
        align: 'left' as const,
        sticky: true,
        stickyPosition: 'right' as const,
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Pending', value: 'NotSubmitted' },
          { label: 'Draft', value: 'Draft' },
          { label: 'Submitted', value: 'Submitted' },
          { label: 'Approved', value: 'Approved' },
          { label: 'Rejected', value: 'Rejected' },
        ],
        minWidth: 140,
        render: (v: DiaryStatus) => renderDiaryStatus(v),
      },
      actionColumn,
    ],
    [actionColumn]
  );

  const visibleLessonColumns = useMemo(
    () => lessonColumns.filter((col) => col.id !== 'teacherName' || canReviewSubmissions),
    [canReviewSubmissions, lessonColumns]
  );

  const visibleDiaryColumns = useMemo(
    () => diaryColumns.filter((col) => col.id !== 'teacherName' || canReviewSubmissions),
    [canReviewSubmissions, diaryColumns]
  );
  return { ...lessonWorkspace, visibleLessonColumns, visibleDiaryColumns };
}
