import type { Dayjs } from 'dayjs';
import type { LessonPlanRow } from 'src/screens/academic/course-management/lessonPlan/lessonPlanData';

import { Label } from 'src/components/label';
import { Box, Typography } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';

import type { PlanStatus, DiaryStatus } from './lessonPlanData';

export type ReviewTarget = { type: 'plan' | 'diary'; id: string };

export type HomeworkFromPlanForm = {
  homeworkTypeId: string;
  title: string;
  description: string;
  submissionType: number;
  publishAt: Dayjs | null;
  dueAt: Dayjs | null;
};

const planStatusColor: Record<
  PlanStatus,
  'default' | 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info'
> = {
  Draft: 'default',
  Submitted: 'warning',
  Approved: 'success',
  Rejected: 'error',
  NeedsChanges: 'warning',
  Missed: 'error',
  Rescheduled: 'info',
  Cancelled: 'default',
  AutoCreated: 'info',
  AiGenerated: 'secondary',
};

const diaryStatusColor: Record<
  DiaryStatus,
  'default' | 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info'
> = {
  NotSubmitted: 'default',
  Draft: 'default',
  Submitted: 'warning',
  Backdated: 'info',
  EvidenceMissing: 'error',
};

export const QUICK_FILTER_LABELS: Record<string, string> = {
  today: 'Today',
  this_week: 'This Week',
  pending_diary: 'Pending Diary',
  pending_approval: 'Pending Approval',
  missed_lessons: 'Missed Lessons',
  delayed_progress: 'Delayed Progress',
  no_evidence: 'No Evidence',
  backdated: 'Backdated',
  my_lessons: 'My Lessons',
  my_reviews: 'My Reviews',
};

const normalizeSlotTime = (value: unknown) => {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)?$/i);
  if (!match) return trimmed;

  const hour = Number(match[1]);
  const minute = match[2];
  const meridiem = match[3]?.toUpperCase();

  if (meridiem) {
    return `${hour.toString().padStart(2, '0')}:${minute} ${meridiem}`;
  }

  const displayHour = hour % 12 || 12;
  const displayMeridiem = hour >= 12 ? 'PM' : 'AM';
  return `${displayHour.toString().padStart(2, '0')}:${minute} ${displayMeridiem}`;
};

export const getPlannedSlotTime = (plan: LessonPlanRow) => {
  const start = normalizeSlotTime(
    plan.startTime ||
      plan.slotStartTime ||
      plan.timetableSlot?.startTime ||
      plan.timetableSlot?.slotStartTime
  );
  const end = normalizeSlotTime(
    plan.endTime ||
      plan.slotEndTime ||
      plan.timetableSlot?.endTime ||
      plan.timetableSlot?.slotEndTime
  );

  return start && end ? `${start} - ${end}` : '';
};

export const getCurrentEmployeeName = (employee: EmployeeInfo, user: UserInfo) =>
  employee?.employeeName ||
  employee?.fullName ||
  [employee?.firstName, employee?.lastName].filter(Boolean).join(' ').trim() ||
  [user?.given_name, user?.family_name].filter(Boolean).join(' ').trim() ||
  user?.name ||
  user?.preferred_username ||
  user?.unique_name ||
  user?.email ||
  '';

export const readRoleNames = (employee: EmployeeInfo, user: UserInfo): string[] => {
  const roleValues = [
    employee?.role?.name,
    employee?.roleName,
    employee?.designation,
    user?.role,
    user?.roles,
    user?.roleNames,
  ];

  return roleValues
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value): value is string => typeof value === 'string' && Boolean(value.trim()))
    .map((value) => value.trim().toLowerCase());
};

export const PlanStatusHeaderTooltip = (
  <Box sx={{ p: 1, minWidth: 250 }}>
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '90px 1fr',
        rowGap: 0.75,
        columnGap: 1,
        alignItems: 'center',
      }}
    >
      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.75rem' }}
      >
        Draft :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Saved internally & editable
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'info.main', fontSize: '0.75rem' }}
      >
        Submitted :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Awaiting reviewer approval
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'success.main', fontSize: '0.75rem' }}
      >
        Approved :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Locked and ready for class execution
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'error.main', fontSize: '0.75rem' }}
      >
        Rejected :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Locked; create a new plan
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'warning.main', fontSize: '0.75rem' }}
      >
        Cancelled :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Withdrawn or cancelled
      </Typography>
    </Box>
  </Box>
);

export const DiaryStatusHeaderTooltip = (
  <Box sx={{ p: 1, minWidth: 250 }}>
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '90px 1fr',
        rowGap: 0.75,
        columnGap: 1,
        alignItems: 'center',
      }}
    >
      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'warning.main', fontSize: '0.75rem' }}
      >
        Pending :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Entry not yet submitted
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.75rem' }}
      >
        Draft :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Saved internally & editable
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'info.main', fontSize: '0.75rem' }}
      >
        Submitted :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Completed for period
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'success.main', fontSize: '0.75rem' }}
      >
        Approved :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Reviewed and approved
      </Typography>

      <Typography
        variant="caption"
        sx={{ fontWeight: 700, color: 'error.main', fontSize: '0.75rem' }}
      >
        Rejected :
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.75rem' }}>
        Returned for corrections
      </Typography>
    </Box>
  </Box>
);

const PLAN_STATUS_DESCRIPTIONS: Record<string, string> = {
  Draft: 'Draft: Saved internally and editable before submission',
  Submitted: 'Submitted: Submitted and awaiting coordinator/HOD approval',
  Approved: 'Approved: Locked and ready for class execution',
  Rejected: 'Rejected: Locked; create a new lesson plan instead',
  Cancelled: 'Cancelled: Lesson plan is withdrawn or cancelled',
  Pending: 'Pending: Awaiting submission or approval action',
};

const DIARY_STATUS_DESCRIPTIONS: Record<string, string> = {
  Draft: 'Draft: Saved internally and editable',
  Submitted: 'Submitted: Completed teacher diary entry for the conducted period',
  NotSubmitted: 'Pending: Teacher diary entry has not been submitted yet',
  Pending: 'Pending: Teacher diary entry has not been submitted yet',
  Approved: 'Approved: Teacher diary entry reviewed and approved',
  Rejected: 'Rejected: Returned for corrections',
};

export const renderPlanStatus = (status: PlanStatus) => {
  const tooltipText = PLAN_STATUS_DESCRIPTIONS[status] || `${status} status`;
  return (
    <CustomTooltip title={tooltipText} placement="top" arrow>
      <Box component="span" sx={{ display: 'inline-flex', cursor: 'help' }}>
        <Label color={planStatusColor[status] ?? 'default'} variant="soft">
          {status}
        </Label>
      </Box>
    </CustomTooltip>
  );
};

export const renderDiaryStatus = (status: DiaryStatus) => {
  const displayLabel = status === 'NotSubmitted' ? 'Pending' : status;
  const tooltipText = DIARY_STATUS_DESCRIPTIONS[status] || `${displayLabel} status`;
  return (
    <CustomTooltip title={tooltipText} placement="top" arrow>
      <Box component="span" sx={{ display: 'inline-flex', cursor: 'help' }}>
        <Label color={diaryStatusColor[status] ?? 'default'} variant="soft">
          {displayLabel}
        </Label>
      </Box>
    </CustomTooltip>
  );
};

type EmployeeInfo =
  | {
      employeeName?: string;
      fullName?: string;
      firstName?: string;
      lastName?: string;
      role?: { name?: string };
      roleName?: string;
      designation?: string;
    }
  | null
  | undefined;

type UserInfo =
  | {
      given_name?: string;
      family_name?: string;
      name?: string;
      preferred_username?: string;
      unique_name?: string;
      email?: string | null;
      role?: string;
      roles?: string[];
      roleNames?: string[];
    }
  | null
  | undefined;
