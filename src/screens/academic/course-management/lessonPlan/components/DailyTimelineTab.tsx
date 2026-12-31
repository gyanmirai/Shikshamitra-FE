'use client';

import type { Dayjs } from 'dayjs';
import type { LessonTimelineSlot } from 'src/screens/academic/course-management/lessonPlan/lessonPlanData';

import { Card, Alert, Stack, Button } from '@mui/material';
import { EmptyContent } from 'src/components/empty-content';

import { TimelineTrack } from './timeline/TimelineTrack';
import { TimelineSkeleton } from './timeline/TimelineSkeleton';
import { DayHeaderNavigator } from './timeline/DayHeaderNavigator';

import type { LessonPlanRow } from '../lessonPlanData';
import type { LessonFormState } from './AddLessonPlanModal';

type Props = {
  selectedDate: Dayjs;
  onChangeDate: (date: Dayjs) => void;
  slots: LessonTimelineSlot[];
  isLoading: boolean;
  hasError?: boolean;
  onRetry?: () => void;
  onAddLesson: (date: Dayjs, prefill?: unknown) => void;
  onEditLesson: (plan: LessonPlanRow) => void;
  onViewDetails: (plan: LessonPlanRow) => void;
  onSubmitDiary: (plan: LessonPlanRow) => void;
  onSubmitPlan: (planId: string) => void;
  onCreateLesson?: (form: LessonFormState, submitAfterSave: boolean) => void | Promise<void>;
  onCreateHomework?: (plan: LessonPlanRow) => void;
  academicYearId?: string;
  academicYearName?: string;
  teacherId?: string;
  teacherName?: string;
  lessonPlans?: LessonPlanRow[];
  canView?: boolean;
  canManage?: boolean;
};

const DailyTimelineTab = ({
  selectedDate,
  onChangeDate,
  slots = [],
  isLoading,
  hasError = false,
  onRetry,
  onAddLesson,
  onEditLesson,
  onViewDetails,
  onSubmitDiary,
  onSubmitPlan,
  onCreateLesson,
  onCreateHomework,
  academicYearId,
  academicYearName,
  teacherId,
  teacherName,
  lessonPlans,
  canView = true,
  canManage = true,
}: Props) => (
  <Card
    sx={{
      p: { xs: 1.25, sm: 2 },
      flex: '1 0 auto',
      display: 'flex',
      flexDirection: 'column',
      bgcolor: 'background.paper',
      borderRadius: 2,
      boxShadow: 'var(--shadows-2)',
    }}
  >
    {/* ── 1. Compact Date Navigation Toolbar ── */}
    <DayHeaderNavigator selectedDate={selectedDate} onChangeDate={onChangeDate} />

    {/* ── 3. Main Timeline Area (Cards with Direct Actions, No Attention Banner) ── */}
    {isLoading ? (
      <TimelineSkeleton />
    ) : hasError ? (
      <Alert
        severity="error"
        action={
          onRetry && (
            <Button size="small" color="inherit" onClick={onRetry}>
              Retry
            </Button>
          )
        }
      >
        Failed to load lesson details. Please try again.
      </Alert>
    ) : slots.length === 0 ? (
      <EmptyContent
        title="No Lessons Scheduled"
        description={`No teaching periods are assigned for ${selectedDate.format('dddd, DD MMMM YYYY')}. Choose another date to check its timetable.`}
      />
    ) : (
      /* Full-Width Timeline Layout */
      <Stack spacing={1.25} sx={{ flex: 1 }}>
        <TimelineTrack
          slots={slots}
          selectedDate={selectedDate}
          onAddLesson={onAddLesson}
          onEditLesson={onEditLesson}
          onViewDetails={onViewDetails}
          onSubmitDiary={onSubmitDiary}
          onSubmitPlan={onSubmitPlan}
          onCreateLesson={onCreateLesson}
          onCreateHomework={onCreateHomework}
          academicYearId={academicYearId}
          academicYearName={academicYearName}
          teacherId={teacherId}
          teacherName={teacherName}
          lessonPlans={lessonPlans}
          canView={canView}
          canManage={canManage}
        />
      </Stack>
    )}
  </Card>
);

export default DailyTimelineTab;
