'use client';

import type { GrantedPermission } from 'src/utils/permissions';

import Tab from '@mui/material/Tab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { CustomTabs } from 'src/components/custom-tabs';
import { academicPermissions } from 'src/constants/academic-menu';
import { hasGrantedPermission, hasBuiltInAdminPermission } from 'src/utils/permissions';

import { ReviewQueueTabLabel } from './ReviewQueueTabLabel';

export const LESSON_PLAN_TABS = [
  { value: 'dailyTimeline', label: 'Daily Timeline', icon: 'mdi:clock-outline' },
  { value: 'lessonList', label: 'Lesson Plans', icon: 'mdi:book-open-outline' },
  { value: 'teacherDiary', label: 'Teacher Diary', icon: GlobalIcons.notebook },
  { value: 'lessonLogs', label: 'Lesson Logs', icon: 'mdi:notebook-check-outline' },
  { value: 'lessonLogHeatmap', label: 'Lesson Log Heatmap', icon: 'mdi:view-grid-outline' },
  { value: 'reviewQueue', label: 'Review Queue', icon: GlobalIcons.prerequisites },
] as const;

export type LessonPlanTabValue = (typeof LESSON_PLAN_TABS)[number]['value'];

interface LessonPlanNavigationTabsProps {
  value: LessonPlanTabValue;
  idPrefix: string;
  canView: boolean;
  canViewHeatmap: boolean;
  canReviewSubmissions: boolean;
  pendingReviewCount: number;
  getHref: (value: LessonPlanTabValue) => string;
}

export function LessonPlanNavigationTabs({
  value,
  idPrefix,
  canView,
  canViewHeatmap,
  canReviewSubmissions,
  pendingReviewCount,
  getHref,
}: LessonPlanNavigationTabsProps) {
  const visibleTabs = LESSON_PLAN_TABS.filter(
    (tab) => canShowLessonPlanTab(tab.value, canView, canReviewSubmissions, canViewHeatmap)
  );

  return (
    <CustomTabs
      value={value}
      density="compact"
      variant="scrollable"
      scrollButtons="auto"
      sx={{
        flex: 1,
        minWidth: 0,
        '& .MuiTabs-indicator': { display: 'none' },
      }}
      slotProps={{
        flexContainer: { gap: 1 },
        tab: {
          gap: 0.75,
          px: 1,
          minWidth: 'auto',
          borderRadius: 1,
          color: 'text.secondary',
        },
        selected: {
          color: 'text.primary',
          bgcolor: 'action.selected',
        },
      }}
      aria-label="Lesson plan workspace"
      guardUnsavedChanges={false}
    >
      {visibleTabs.map((tab) => (
        <Tab
          key={tab.value}
          component={RouterLink}
          href={getHref(tab.value)}
          scroll={false}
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

export function canShowLessonPlanTab(
  value: LessonPlanTabValue, canView: boolean, canReviewSubmissions: boolean, canViewHeatmap: boolean
) {
  if (value === 'reviewQueue') return canReviewSubmissions;
  if (value === 'lessonLogs') return canView;
  if (value === 'lessonLogHeatmap') return canView && canViewHeatmap;
  return true;
}

export function canViewLessonLogHeatmap(permissions: GrantedPermission[], hasSubordinates: boolean) {
  const view = `${academicPermissions.curriculum.lessonPlan}.View`;
  return hasGrantedPermission(permissions, view) &&
    (hasBuiltInAdminPermission(permissions, view) || hasSubordinates);
}
