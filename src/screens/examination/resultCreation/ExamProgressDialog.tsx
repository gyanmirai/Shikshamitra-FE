import type { LabelProps } from 'src/components/label';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { ResultSubjectProgress } from 'src/redux/academicAPI/ExaminationApi/ResultApi/resultApi';

import { useMemo } from 'react';
import { Label } from 'src/components/label';
import { RouterLink } from 'src/routes/components';
import CustomizableTable from 'src/components/customizabaleTable';
import { Alert, Stack, Button, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  GradeEntryWorkflowStatus,
  GradeEntryWorkflowStatusColor,
  GradeEntryWorkflowStatusLabel,
} from 'src/enums/grade-entry-status';

import { getGradeEntryProgressHref } from '../gradeEntry/grade-entry-progress-link';

import type { GradeEntryProgressScope } from '../gradeEntry/grade-entry-progress-link';

const countColumns = [
  { id: 'requiredEntries', label: 'Required', minWidth: 90 },
  { id: 'marksEntered', label: 'Entered', minWidth: 80 },
  { id: 'recordedAbsences', label: 'Absent', minWidth: 80 },
  { id: 'otherAttendance', label: 'Medical / exempt', minWidth: 130 },
  { id: 'missingEntries', label: 'Missing', minWidth: 80 },
  { id: 'awaitingReview', label: 'Awaiting review', minWidth: 125 },
] as const;

const progressColumns: IColumn[] = [
  { id: 'subjectName', label: 'Subject', rowHeader: true, minWidth: 155, isSort: false, isFilter: false },
  ...countColumns.map((column): IColumn => ({ ...column, align: 'right', isSort: false, isFilter: false })),
  {
    id: 'workflowStatus',
    label: 'Workflow status',
    minWidth: 150,
    isSort: false,
    isFilter: false,
    render: (status: GradeEntryWorkflowStatus) => (
      <Label color={(GradeEntryWorkflowStatusColor[status] ?? 'default') as LabelProps['color']}>
        {GradeEntryWorkflowStatusLabel[status] ?? 'Unknown'}
      </Label>
    ),
  },
];

type Props = {
  open: boolean;
  onClose: () => void;
  progress?: ResultSubjectProgress[] | null;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  canViewMarks: boolean;
  selection: Omit<GradeEntryProgressScope, 'subjectId'>;
  contextLabel: string;
};

export function ExamProgressDialog({
  open, onClose, progress, isLoading, error, onRetry, canViewMarks, selection, contextLabel,
}: Props) {
  /** Memoization Justification: keeps the table columns stable until the Marks Entry destination changes. */
  const columns = useMemo<IColumn[]>(() => {
    if (!canViewMarks || !selection.academicYearId) return progressColumns;
    return [...progressColumns, {
      id: 'marksEntry',
      label: 'Marks Entry',
      minWidth: 120,
      isSort: false,
      isFilter: false,
      render: (_, row) => (
        <Button
          component={RouterLink}
          href={getGradeEntryProgressHref({ ...selection, subjectId: row.subjectId })}
          color="inherit"
          variant="outlined"
          size="small"
          aria-label={`Open Marks Entry for ${row.subjectName}`}
        >
          Open
        </Button>
      ),
    }];
  }, [canViewMarks, selection]);
  const summaryRow = progress?.length ? {
    label: 'Total',
    values: Object.fromEntries(countColumns.map(({ id }) => [
      id, progress.reduce((total, row) => total + row[id], 0),
    ])),
  } : undefined;

  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      title="Exam Progress"
      titleInfo="Review marks coverage and workflow status for each subject before generating results."
      maxWidth="xl"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        {open && (
          <Stack spacing={1.5}>
            <Typography variant="subtitle2">{contextLabel}</Typography>
            <CustomizableTable
              tableId="exam-progress"
              variant="embedded"
              columns={columns}
              data={progress ?? []}
              summaryRow={summaryRow}
              getRowKey={(row) => row.subjectId}
              isLoading={isLoading && !error}
              error={error}
              errorContent={error ? (
                <Alert
                  severity="error"
                  action={onRetry && <Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}
                >
                  Could not load Exam Progress.
                </Alert>
              ) : undefined}
              noDataText={progress
                ? 'No subjects require marks for the selected exam and division.'
                : 'Subject progress is unavailable for this selection.'}
              showToolbar={false}
              isPagination={false}
              isFilter={false}
              isSearch={false}
              isShowedDense={false}
              tableContainerProps={{ sx: { maxHeight: 'min(55vh, 520px)' } }}
            />
          </Stack>
        )}
      </DialogScrollContent>
      <DialogActions>
        <Button color="inherit" variant="outlined" onClick={onClose}>Close</Button>
      </DialogActions>
    </CustomDialog>
  );
}
