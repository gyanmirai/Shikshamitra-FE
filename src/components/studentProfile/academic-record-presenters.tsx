import type { LabelColor } from 'src/components/label/types';

import { Label } from 'src/components/label';
import { fNumber } from 'src/utils/format-number';

import { examStatuses, taskStatuses } from './academic-panel-model';

const outcomes: Record<string, string> = {
  pending: 'Pending',
  unavailable: 'Unavailable',
  published: 'Published',
};

const statusColors: Record<string, LabelColor> = {
  upcoming: 'info',
  ongoing: 'info',
  checked: 'success',
  completed: 'success',
  submitted: 'success',
  submittedEditable: 'success',
  published: 'success',
  pending: 'warning',
  late: 'warning',
};

export function AcademicStatusLabel({
  status,
  type,
}: {
  status: string;
  type: 'task' | 'exam' | 'result';
}) {
  const label =
    type === 'result'
      ? outcomes[status]
      : (type === 'task' ? taskStatuses : examStatuses).find((option) => option.value === status)
          ?.label;
  return <Label color={statusColors[status] ?? 'default'}>{label ?? 'Unavailable'}</Label>;
}

export function academicMarks(earned?: number | null, total?: number | null) {
  if (earned == null) return '—';
  return total == null ? fNumber(earned) : `${fNumber(earned)} / ${fNumber(total)}`;
}
