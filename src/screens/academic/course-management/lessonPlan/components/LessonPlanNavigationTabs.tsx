'use client';

import Tab from '@mui/material/Tab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { CustomTabs } from 'src/components/custom-tabs';

import { ReviewQueueTabLabel } from './ReviewQueueTabLabel';

export const LESSON_PLAN_TABS = [
  { value: 'dailyTimeline', label: 'Daily Timeline', icon: 'mdi:clock-outline' },
  { value: 'lessonList', label: 'Lesson Plans', icon: 'mdi:book-open-outline' },
  { value: 'teacherDiary', label: 'Teacher Diary', icon: GlobalIcons.notebook },
  { value: 'reviewQueue', label: 'Review Queue', icon: GlobalIcons.prerequisites },
] as const;

export type LessonPlanTabValue = (typeof LESSON_PLAN_TABS)[number]['value'];

interface LessonPlanNavigationTabsProps {
  value: LessonPlanTabValue;
  idPrefix: string;
  canReviewSubmissions: boolean;
  pendingReviewCount: number;
  onChange: (value: LessonPlanTabValue) => void;
}

export function LessonPlanNavigationTabs({
  value,
  idPrefix,
  canReviewSubmissions,
  pendingReviewCount,
  onChange,
}: LessonPlanNavigationTabsProps) {
  const visibleTabs = LESSON_PLAN_TABS.filter(
    (tab) => tab.value !== 'reviewQueue' || canReviewSubmissions
  );

  return (
    <CustomTabs
      value={value}
      onChange={(_, nextValue) => onChange(nextValue as LessonPlanTabValue)}
      variant="scrollable"
      scrollButtons="auto"
      sx={{
        flex: 1,
        minWidth: 0,
        '& .MuiTabs-flexContainer': { gap: 1 },
        '& .MuiTabs-indicator': { display: 'none' },
        '& .MuiTab-root': {
          gap: 0.75,
          px: 1.5,
          minWidth: 'auto',
          minHeight: 44,
          borderRadius: 1,
          color: 'text.secondary',
          '&.Mui-selected': {
            color: 'text.primary',
            bgcolor: 'action.selected',
          },
        },
      }}
      aria-label="Lesson plan workspace"
      guardUnsavedChanges={false}
    >
      {visibleTabs.map((tab) => (
        <Tab
          key={tab.value}
          id={`${idPrefix}-${tab.value}-tab`}
          aria-controls={`${idPrefix}-${tab.value}-panel`}
          value={tab.value}
          iconPosition="start"
          label={
            tab.value === 'reviewQueue' ? (
              <ReviewQueueTabLabel pendingCount={pendingReviewCount} />
            ) : (
              tab.label
            )
          }
          icon={<Iconify icon={tab.icon} width={20} />}
        />
      ))}
    </CustomTabs>
  );
}
