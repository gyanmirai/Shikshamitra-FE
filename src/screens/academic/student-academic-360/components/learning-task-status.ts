import type { Academic360LearningTask } from '../types';

export type TaskStatusCategory =
  | 'ALL'
  | 'PENDING'
  | 'LATE'
  | 'SUBMITTED'
  | 'EVALUATION_PENDING'
  | 'EVALUATED'
  | 'RESUBMISSION_REQUIRED';

type TaskStatusInfo = {
  key: TaskStatusCategory;
  label: string;
  color: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  icon: string;
  priority: number;
};

export function normalizeStatus(task: Academic360LearningTask): TaskStatusInfo {
  const statusStr = (task.status || '').toLowerCase().trim();
  const titleStr = (task.title || '').toLowerCase();

  if (task.resubmissionRequired || statusStr.includes('resubmi') || titleStr.includes('resubmi')) {
    return {
      key: 'RESUBMISSION_REQUIRED',
      label: 'Resubmission Required',
      color: 'error',
      icon: 'mdi:keyboard-return',
      priority: 1,
    };
  }

  if (task.isOverdue || statusStr.includes('late') || statusStr.includes('overdue')) {
    return {
      key: 'LATE',
      label: 'Late',
      color: 'error',
      icon: 'mdi:alert-circle-outline',
      priority: 2,
    };
  }

  if (
    statusStr.includes('evaluation') ||
    statusStr.includes('review') ||
    (statusStr === 'submitted' && (task.marks === null || task.marks === undefined))
  ) {
    return {
      key: 'EVALUATION_PENDING',
      label: 'Evaluation Pending',
      color: 'info',
      icon: 'mdi:clock-outline',
      priority: 5,
    };
  }

  if (
    statusStr.includes('evaluated') ||
    statusStr.includes('graded') ||
    (typeof task.marks === 'number' && task.marks >= 0)
  ) {
    return {
      key: 'EVALUATED',
      label: 'Evaluated',
      color: 'success',
      icon: 'mdi:check-decagram-outline',
      priority: 6,
    };
  }

  if (statusStr.includes('submitted')) {
    return {
      key: 'SUBMITTED',
      label: 'Submitted',
      color: 'success',
      icon: 'mdi:check-circle-outline',
      priority: 4,
    };
  }

  return {
    key: 'PENDING',
    label: 'Pending',
    color: 'warning',
    icon: 'mdi:timer-sand',
    priority: 3,
  };
}

export function formatDueInfo(dueDateStr?: string): { text: string; isOverdue: boolean } {
  if (!dueDateStr) return { text: 'No due date', isOverdue: false };

  const parsed = new Date(dueDateStr);
  if (Number.isNaN(parsed.getTime())) {
    return { text: dueDateStr, isOverdue: false };
  }

  const now = new Date();
  const diffMs = parsed.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays);
    return {
      text: daysAgo === 1 ? '1 day overdue' : `${daysAgo} days overdue`,
      isOverdue: true,
    };
  }

  if (diffDays === 0) {
    return { text: 'Due today', isOverdue: false };
  }

  if (diffDays === 1) {
    return { text: 'Due tomorrow', isOverdue: false };
  }

  if (diffDays <= 7) {
    return { text: `Due in ${diffDays} days`, isOverdue: false };
  }

  const day = parsed.getDate();
  const month = parsed.toLocaleString('en-US', { month: 'short' });
  return { text: `Due: ${day} ${month}`, isOverdue: false };
}
