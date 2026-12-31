'use client';

import type { Dayjs } from 'dayjs';
import type { LessonTimelineSlot } from 'src/screens/academic/course-management/lessonPlan/lessonPlanData';

import React from 'react';
import { Box } from '@mui/material';

import { TimelineLessonItem } from './TimelineLessonItem';

import type { LessonPlanRow } from '../../lessonPlanData';
import type { LessonFormState } from '../AddLessonPlanModal';

type Props = {
  slots: LessonTimelineSlot[];
  selectedDate: Dayjs;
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

export const TimelineTrack: React.FC<Props> = ({
  slots,
  selectedDate,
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
  canView,
  canManage,
}) => {
  if (slots.length === 0) {
    return null;
  }

  return (
    <Box sx={{ width: '100%' }}>
      {slots.map((slot, index) => (
        <TimelineLessonItem
          key={`${selectedDate.format('YYYY-MM-DD')}-${
            slot.timetableSlotId ?? `manual-${slot.lessonPlan?.id ?? slot.lessonPlan?.Id ?? index}`
          }`}
          slot={slot}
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
      ))}
    </Box>
  );
};

export default TimelineTrack;
