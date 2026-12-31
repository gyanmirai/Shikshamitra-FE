import type { IColumn } from 'src/components/customizabaleTable/types';

import { Typography } from '@mui/material';
import { formatLearningTaskDateTime } from 'src/utils/learning-task-date-time';

import {
  getSubmissionProgress,
  getEvaluationProgress,
  LearningTaskStatusChip,
} from './homeworkCreation/component/learningTaskUi';

export const learningTaskColumns: IColumn[] = [
  {
    id: 'publishDate',
    label: 'Publish date (IST)',
    align: 'left',
    filterType: 'date' as const,
    render: (value) => (
      <Typography component="time" dateTime={value} variant="caption" fontSize="13px">
        {formatLearningTaskDateTime(value)}
      </Typography>
    ),
  },
  {
    id: 'dueDate',
    label: 'Due date (IST)',
    align: 'left',
    filterType: 'date' as const,
    render: (value) => (
      <Typography component="time" dateTime={value} variant="caption" fontSize="13px">
        {formatLearningTaskDateTime(value)}
      </Typography>
    ),
  },
  {
    id: 'submittedCount',
    label: 'Submission Progress',
    align: 'left',
    filterType: 'number' as const,
    render: (_value, row) => (
      <Typography variant="caption">{getSubmissionProgress(row)}</Typography>
    ),
  },
  {
    id: 'evaluationPendingCount',
    label: 'Evaluation Progress',
    align: 'left',
    filterType: 'number' as const,
    render: (_value, row) => (
      <Typography variant="caption">{getEvaluationProgress(row)}</Typography>
    ),
  },
  {
    id: 'status',
    label: 'Status',
    filterType: 'string' as const,
    align: 'left',
    isFilter: true,
    sticky: true,
    stickyPosition: 'right',
    isSort: false,
    render: (_value, row) => <LearningTaskStatusChip task={row} />,
  },
];
