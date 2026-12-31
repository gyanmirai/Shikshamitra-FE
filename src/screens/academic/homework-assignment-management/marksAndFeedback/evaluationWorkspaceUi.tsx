'use client';

import type { LabelColor } from 'src/components/label';

import { Label } from 'src/components/label';
import { Stack, Button, Typography } from '@mui/material';
import {
  type ITimetableSummaryCard,
  TimetableSettingsSummaryCards,
} from 'src/screens/academic/components/AcademicSummaryInsights';

export type EvaluationRow = {
  id?: string;
  studentId?: string;
  studentID?: string;
  student?: { id?: string };
  grNumber?: string | number;
  status?: string | number;
  isLateJoiner?: boolean;
  marks?: string | number | null;
  totalMarks?: string | number | null;
  submissionStatusLabel?: string;
  submissionType?: string | number;
  feedback?: string;
  evaluationStatus?: string;
  eligibilityReason?: string;
  homeworkType?: string;
};

type Summary = {
  totalStudents?: number;
  submitted?: number;
  notSubmitted?: number;
  reviewed?: number;
  needsReview?: number;
  late?: number;
  totalMarks?: number | null;
  averageMarks?: number | null;
};

export const EVALUATION_FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Needs Review', value: 'needsReview' },
  { label: 'Not Submitted', value: 'notSubmitted' },
  { label: 'Reviewed', value: 'reviewed' },
];

const getEvaluationRowKey = (row: EvaluationRow, index: number) =>
  row?.studentId ||
  row?.studentID ||
  row?.student?.id ||
  row?.grNumber ||
  row?.id ||
  `row-${index}`;

const STATUS_META: Record<number, { label: string; color: LabelColor }> = {
  0: { label: 'Not Submitted', color: 'warning' },
  1: { label: 'Submitted', color: 'info' },
  2: { label: 'Late', color: 'error' },
  3: { label: 'Excused', color: 'default' },
  4: { label: 'Reviewed', color: 'success' },
  5: { label: 'Draft', color: 'default' },
  6: { label: 'Needs Review', color: 'warning' },
};

export function dedupeEvaluationRows<T extends EvaluationRow>(rows: T[] = []) {
  const rowsByKey = new Map<string, T>();
  rows.forEach((row, index) => rowsByKey.set(String(getEvaluationRowKey(row, index)), row));
  return Array.from(rowsByKey.values());
}

export function getEvaluationSummary(
  rows: EvaluationRow[] = [],
  apiSummary?: Summary
): Required<Summary> {
  const fallback = rows.reduce<
    Omit<Required<Summary>, 'averageMarks'> & { markRows: number; markTotal: number }
  >(
    (acc, row) => {
      if (row?.isLateJoiner) return acc;
      const status = Number(row?.status);
      acc.totalStudents += 1;
      if ([1, 2, 4, 6].includes(status)) acc.submitted += 1;
      if (status === 0) acc.notSubmitted += 1;
      if (status === 4) acc.reviewed += 1;
      if ([1, 2, 6].includes(status)) acc.needsReview += 1;
      if (status === 2) acc.late += 1;
      if (
        row?.marks !== null &&
        row?.marks !== undefined &&
        row?.marks !== '' &&
        Number.isFinite(Number(row.marks))
      ) {
        acc.markRows += 1;
        acc.markTotal += Number(row.marks);
      }
      if (
        !acc.totalMarks &&
        row?.totalMarks !== null &&
        row?.totalMarks !== undefined &&
        row?.totalMarks !== '' &&
        Number.isFinite(Number(row.totalMarks))
      ) {
        acc.totalMarks = Number(row.totalMarks);
      }
      return acc;
    },
    {
      totalStudents: 0,
      submitted: 0,
      notSubmitted: 0,
      reviewed: 0,
      needsReview: 0,
      late: 0,
      totalMarks: null as number | null,
      markRows: 0,
      markTotal: 0,
    }
  );

  return {
    totalStudents: apiSummary?.totalStudents ?? fallback.totalStudents,
    submitted: apiSummary?.submitted ?? fallback.submitted,
    notSubmitted: apiSummary?.notSubmitted ?? fallback.notSubmitted,
    reviewed: apiSummary?.reviewed ?? fallback.reviewed,
    needsReview: apiSummary?.needsReview ?? fallback.needsReview,
    late: apiSummary?.late ?? fallback.late,
    totalMarks: apiSummary?.totalMarks ?? fallback.totalMarks,
    averageMarks:
      apiSummary?.averageMarks ??
      (fallback.markRows > 0 ? Number((fallback.markTotal / fallback.markRows).toFixed(2)) : null),
  };
}

export function filterEvaluationRows<T extends EvaluationRow>(rows: T[], filter: string) {
  if (filter !== 'all') rows = rows.filter((row) => !row.isLateJoiner);
  if (filter === 'submitted')
    return rows.filter((row) => [1, 2, 4, 6].includes(Number(row.status)));
  if (filter === 'needsReview') return rows.filter((row) => [1, 2, 6].includes(Number(row.status)));
  if (filter === 'notSubmitted') return rows.filter((row) => Number(row.status) === 0);
  if (filter === 'reviewed') return rows.filter((row) => Number(row.status) === 4);
  return rows;
}

export function EvaluationSummaryCards({
  summary,
  showMarks = true,
  activeFilter = 'all',
  onFilterChange,
}: {
  summary: Required<Summary>;
  showMarks?: boolean;
  activeFilter?: string;
  onFilterChange?: (filter: string) => void;
}) {
  const cards: ITimetableSummaryCard[] = [
    {
      label: 'Students',
      value: summary.totalStudents,
      icon: 'solar:users-group-rounded-bold',
      color: 'primary',
      onClick: () => onFilterChange?.('all'),
      isActive: activeFilter === 'all',
    },
    {
      label: 'Submitted',
      value: summary.submitted,
      icon: 'solar:inbox-in-bold',
      color: 'info',
      onClick: () => onFilterChange?.('submitted'),
      isActive: activeFilter === 'submitted',
    },
    {
      label: 'Needs Review',
      value: summary.needsReview,
      icon: 'solar:clipboard-check-bold',
      color: 'warning',
      onClick: () => onFilterChange?.('needsReview'),
      isActive: activeFilter === 'needsReview',
    },
    {
      label: 'Reviewed',
      value: summary.reviewed,
      icon: 'solar:check-circle-bold',
      color: 'success',
      onClick: () => onFilterChange?.('reviewed'),
      isActive: activeFilter === 'reviewed',
    },
    {
      label: 'Not Submitted',
      value: summary.notSubmitted,
      icon: 'solar:clock-circle-bold',
      color: 'error',
      onClick: () => onFilterChange?.('notSubmitted'),
      isActive: activeFilter === 'notSubmitted',
    },
    ...(showMarks
      ? [
          {
            label: 'Average Marks',
            value: summary.averageMarks ?? '-',
            icon: 'solar:chart-2-bold',
            color: 'info' as const,
          },
        ]
      : []),
  ];

  return <TimetableSettingsSummaryCards cards={cards} />;
}

export function EvaluationFilterBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {EVALUATION_FILTERS.map((item) => (
        <Button
          key={item.value}
          size="small"
          variant={value === item.value ? 'contained' : 'outlined'}
          color={value === item.value ? 'primary' : 'inherit'}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </Button>
      ))}
    </Stack>
  );
}

export function EvaluationStatusChip({ row }: { row: EvaluationRow }) {
  if (row?.isLateJoiner) return <Label color="info">Not Applicable</Label>;
  const status = STATUS_META[Number(row?.status)] ?? {
    label: row?.submissionStatusLabel ?? '-',
    color: 'default',
  };
  return (
    <Label
      color={status.color}
      sx={status.color === 'default' ? { color: 'text.primary' } : undefined}
    >
      {row?.submissionStatusLabel || status.label}
    </Label>
  );
}

export function getFeedbackStatusLabel(row: EvaluationRow): string {
  if (row?.isLateJoiner) return 'Not Applicable';
  const isReviewed = Number(row?.status) === 4;
  const isNeedsReview = Number(row?.status) === 6;
  const hasFeedback = Boolean(row?.feedback);
  const hasMarks = row?.marks !== undefined && row?.marks !== null && row?.marks !== '';
  const apiStatus = row?.evaluationStatus;
  return isReviewed || ((hasFeedback || hasMarks) && apiStatus === 'Draft')
    ? 'Reviewed'
    : apiStatus ||
        (isNeedsReview ? 'Needs Review' : hasFeedback || hasMarks ? 'Reviewed' : 'Not Started');
}

export function FeedbackStatusChip({ row }: { row: EvaluationRow }) {
  if (row?.isLateJoiner) {
    return (
      <Stack spacing={0.5} alignItems="flex-start">
        <Label color="info">Not Applicable</Label>
        <Typography variant="caption" color="text.secondary">
          {row.eligibilityReason || 'Joined after this task was assigned'}
        </Typography>
      </Stack>
    );
  }
  const statusLabel = getFeedbackStatusLabel(row);

  return (
    <Label
      sx={
        statusLabel !== 'Reviewed' && statusLabel !== 'Needs Review'
          ? { color: 'text.primary' }
          : undefined
      }
      color={
        statusLabel === 'Reviewed'
          ? 'success'
          : statusLabel === 'Needs Review'
            ? 'warning'
            : 'default'
      }
    >
      {statusLabel}
    </Label>
  );
}

export function isRowEvaluationDisabled(
  row: EvaluationRow,
  taskSubmissionType?: number | string | null
): boolean {
  if (row?.isLateJoiner) return true;
  const rowSubmissionType = row?.submissionType || taskSubmissionType;
  const normalizedSubmissionType = String(rowSubmissionType || '').toLowerCase();
  const isInPerson =
    Number(rowSubmissionType) === 2 ||
    normalizedSubmissionType.includes('inperson') ||
    normalizedSubmissionType.includes('in person') ||
    String(row?.homeworkType || '')
      .toLowerCase()
      .includes('in person');

  const status = Number(row?.status);
  return status === 0 && !isInPerson;
}
