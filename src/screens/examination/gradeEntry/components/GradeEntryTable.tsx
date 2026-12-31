import type { LabelColor } from 'src/components/label';

import { Label } from 'src/components/label';
import { useResponsive } from 'src/hooks/use-responsive';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useGetExamMarksQuery } from 'src/redux/academicAPI/ExaminationApi/RecordMarksApi/recordMarksApi';
import {
  Box,
  Alert,
  Button,
  Select,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  FormControl,
} from '@mui/material';
import {
  ExamGradeStatusType,
  ExamGradeStatusColor,
  ExamGradeStatusOptions,
  AttendanceStatusOptions,
} from 'src/enums/grade-entry-status';

import { GradeEntryLateAdmission } from './GradeEntryLateAdmission';

import type { IExamMarkItem, IGradeEntryTableProps, IExamMarksWorkflowFlags } from '../type';

const GRADE_PLACEHOLDER = '-';

interface ExtendedGradeEntryTableProps extends IGradeEntryTableProps {
  onRowsChange?: (rows: IExamMarkItem[], editedRows: IExamMarkItem[]) => void;
  onClearSelection?: () => void;
  resetEdits?: boolean;
  rosterPending?: number;
  bulkEditRequest?: {
    id: number;
    studentIds: string[];
    action: 'attendance' | 'marks' | 'remark' | 'clear';
    value?: number | string;
  } | null;
}

const GradeEntryTable = ({
  selectedStudents,
  handleSelectStudent,
  actions,
  classId,
  divisionId,
  subjectId,
  examId,
  isLocked: workflowLocked = false,
  onAllAssignedChange,
  onDirtyChange,
  onStatsChange,
  onWorkflowFlagsChange,
  onRowsChange,
  onClearSelection,
  bulkEditRequest,
  resetEdits = false,
  rosterPending,
}: ExtendedGradeEntryTableProps) => {
  const allParamsReady = !!(examId && classId && divisionId && subjectId);
  const pinColumns = useResponsive('up', 'md');

  const [query, setQuery] = useState({ page: 1, pageSize: 100, search: '' });
  const [searchTerm, setSearchTerm] = useState('');
  const appliedBulkRequest = useRef<number>(undefined);

  const {
    currentData: gradingData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamMarksQuery,
    params: {
      ExamId: examId,
      SubjectId: subjectId,
      DivisionId: divisionId,
      StandardId: classId,
      Page: query.page,
      PageSize: query.pageSize,
      Search: query.search || undefined,
    },
    options: {
      skip: !allParamsReady,
    },
    popupConfig: { error: false },
  });

  const targetData = useMemo(() => {
    if (!gradingData) return null;
    return gradingData.data && 'items' in gradingData.data ? gradingData.data : gradingData;
  }, [gradingData]);

  const apiRows = useMemo<IExamMarkItem[]>(() => {
    const raw: IExamMarkItem[] = targetData?.items ?? [];
    return raw.map((item) => ({
      ...item,
      id: item.id ?? item.studentId ?? '',
      studentId: item.studentId ?? item.id ?? '',
      marks: item.obtainedMarks ?? item.marks ?? null,
      passingMarks: item.passingMarks ?? undefined,
    }));
  }, [targetData]);

  const savedRowsByStudentId = useMemo(() => {
    const rowsById = new Map<string, IExamMarkItem>();
    apiRows.forEach((row) => rowsById.set(row.studentId, row));
    return rowsById;
  }, [apiRows]);

  const [editedRows, setEditedRows] = useState<Record<string, IExamMarkItem>>({});
  const localRows = useMemo(
    () => apiRows.map((row) => (row.lateEnrollmentDate ? row : (editedRows[row.studentId] ?? row))),
    [apiRows, editedRows]
  );
  const markableRows = useMemo(
    () => localRows.filter((row) => !row.lateEnrollmentDate),
    [localRows]
  );
  const pendingRows = useMemo(
    () => markableRows.filter((row) => Boolean(editedRows[row.studentId])),
    [editedRows, markableRows]
  );
  const eligibleCount = targetData?.eligibleCount ?? targetData?.totalCount ?? markableRows.length;
  const selectedCount = markableRows.filter((row) =>
    selectedStudents.includes(row.studentId)
  ).length;
  const hasEdits = pendingRows.length > 0;
  const isSearchPending = searchTerm !== query.search;
  const isLocked = workflowLocked || isError || isSearchPending;

  useEffect(() => {
    if (resetEdits) setEditedRows({});
  }, [resetEdits]);

  const isRowModified = useCallback(
    (row: IExamMarkItem) => !!editedRows[row.studentId],
    [editedRows]
  );

  useEffect(() => {
    onRowsChange?.(isError ? [] : markableRows, pendingRows);
  }, [isError, markableRows, onRowsChange, pendingRows]);

  const storeEdits = useCallback(
    (edits: Record<string, IExamMarkItem>, row: IExamMarkItem) => {
      const saved = savedRowsByStudentId.get(row.studentId);
      if (
        saved &&
        (row.marks ?? null) === (saved.marks ?? null) &&
        (row.attendanceStatus ?? 0) === (saved.attendanceStatus ?? 0) &&
        (row.feedback ?? '') === (saved.feedback ?? '')
      ) {
        delete edits[row.studentId];
      } else {
        edits[row.studentId] = row;
      }
    },
    [savedRowsByStudentId]
  );

  useEffect(() => {
    if (!bulkEditRequest || appliedBulkRequest.current === bulkEditRequest.id) return;
    appliedBulkRequest.current = bulkEditRequest.id;
    const selectedIds = new Set(bulkEditRequest.studentIds);
    setEditedRows((previous) => {
      const edits = { ...previous };
      apiRows.forEach((apiRow) => {
        if (apiRow.lateEnrollmentDate || !selectedIds.has(apiRow.studentId)) return;
        const row = previous[apiRow.studentId] ?? apiRow;
        const next = { ...row };

        if (bulkEditRequest.action === 'attendance') {
          const attendanceStatus = Number(bulkEditRequest.value ?? 0);
          next.attendanceStatus = attendanceStatus;
          next.marks = attendanceStatus === 0 ? (row.marks !== null ? row.marks : null) : null;
          next.feedback = '';
          next.grade = attendanceStatus === 0 ? next.grade : '—';
          next.status = attendanceStatus !== 0 || next.marks !== null ? 1 : 0;
        }

        if (bulkEditRequest.action === 'marks') {
          const rawMarks = Number(bulkEditRequest.value ?? 0);
          const marks =
            row.totalMarks != null
              ? Math.min(Math.max(0, rawMarks), row.totalMarks)
              : Math.max(0, rawMarks);
          next.attendanceStatus = 0;
          next.marks = marks;
          next.status = 1;
          const total = row.totalMarks || 100;
          const pct = (marks / total) * 100;
          next.grade =
            pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : 'C';
        }

        if (bulkEditRequest.action === 'remark') {
          next.feedback = String(bulkEditRequest.value ?? '');
        }

        if (bulkEditRequest.action === 'clear') {
          next.attendanceStatus = 0;
          next.marks = null;
          next.feedback = '';
          next.grade = '—';
          next.status = 0;
        }

        storeEdits(edits, next);
      });
      return edits;
    });
  }, [apiRows, bulkEditRequest, storeEdits]);

  // Handle cell edit
  const handleCellEdit = (
    studentId: string,
    field: 'marks' | 'feedback' | 'attendanceStatus',
    value: string | number | null
  ) => {
    const row = markableRows.find((item) => item.studentId === studentId);
    if (!row || isLocked) return;
    const updatedRow = { ...row, [field]: value };

    // If marks are edited, automatically calculate grade and status preview
    if (field === 'marks' || field === 'attendanceStatus') {
      if (field === 'marks' && value !== null) {
        const rawVal = Number(value);
        updatedRow.marks =
          updatedRow.totalMarks != null
            ? Math.min(Math.max(0, rawVal), updatedRow.totalMarks)
            : Math.max(0, rawVal);
        if (updatedRow.attendanceStatus == null) {
          updatedRow.attendanceStatus = 0; // Default to Present when marks are entered
        }
      }
      const isPresent = updatedRow.attendanceStatus === 0;
      if (isPresent && updatedRow.marks !== null) {
        const pct = (updatedRow.marks / updatedRow.totalMarks) * 100;
        updatedRow.grade =
          pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : 'C';
        updatedRow.status = 1; // Assigned
      } else if (!isPresent) {
        updatedRow.marks = null;
        updatedRow.grade = '—';
        updatedRow.status = 1; // Attendance status saved counts as assigned
      } else {
        updatedRow.status = 0; // Pending
      }
    }

    setEditedRows((previous) => {
      const next = { ...previous };
      storeEdits(next, updatedRow);
      return next;
    });
  };

  // Keyboard navigation
  const handleKeyDown = (
    e: React.KeyboardEvent,
    studentId: string,
    colType: 'marks' | 'remarks'
  ) => {
    const studentIds = markableRows.map((r) => r.studentId);
    const currentIndex = studentIds.indexOf(studentId);

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = currentIndex + 1;
      if (nextIndex < studentIds.length) {
        const nextId = studentIds[nextIndex];
        const selector = `input[data-student-id="${nextId}"][data-col-type="${colType}"]`;
        const el = document.querySelector(selector) as HTMLInputElement;
        el?.focus();
        el?.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIndex = currentIndex - 1;
      if (prevIndex >= 0) {
        const prevId = studentIds[prevIndex];
        const selector = `input[data-student-id="${prevId}"][data-col-type="${colType}"]`;
        const el = document.querySelector(selector) as HTMLInputElement;
        el?.focus();
        el?.select();
      }
    } else if (e.key === 'ArrowRight' && colType === 'marks') {
      const el = document.querySelector(
        `input[data-student-id="${studentId}"][data-col-type="remarks"]`
      ) as HTMLInputElement;
      el?.focus();
    } else if (e.key === 'ArrowLeft' && colType === 'remarks') {
      const el = document.querySelector(
        `input[data-student-id="${studentId}"][data-col-type="marks"]`
      ) as HTMLInputElement;
      el?.focus();
    }
  };

  useEffect(() => {
    if (!onAllAssignedChange) return;
    const hasEntireRoster = !query.search && markableRows.length === eligibleCount;
    const newlyAssigned = pendingRows.filter(
      (row) => row.status === 1 && savedRowsByStudentId.get(row.studentId)?.status !== 1
    ).length;
    const allAssigned =
      !isError &&
      !isSearchPending &&
      markableRows.length > 0 &&
      markableRows.every((row) => row.status === 1) &&
      (hasEntireRoster || rosterPending === newlyAssigned);
    onAllAssignedChange(allAssigned);
  }, [
    markableRows,
    isError,
    isSearchPending,
    query.search,
    eligibleCount,
    pendingRows,
    savedRowsByStudentId,
    rosterPending,
    onAllAssignedChange,
  ]);

  // Notify parent whether any row has unsaved modifications
  useEffect(() => {
    if (!onDirtyChange) return;
    onDirtyChange(hasEdits);
  }, [hasEdits, onDirtyChange]);

  // Emit workflow flags to parent
  useEffect(() => {
    if (!onWorkflowFlagsChange) return;
    if (!targetData) {
      onWorkflowFlagsChange({
        workflowStatus: 0,
        isDraft: true,
        isSubmitted: false,
        isVerified: false,
        isPublished: false,
        isMarksPublish: false,
      });
      return;
    }
    const flags: IExamMarksWorkflowFlags = {
      workflowStatus: targetData.workflowStatus ?? 0,
      isDraft: targetData.isDraft ?? true,
      isSubmitted: targetData.isSubmitted ?? false,
      isVerified: targetData.isVerified ?? false,
      isPublished: targetData.isPublished ?? false,
      isMarksPublish: targetData.isMarksPublish ?? false,
    };
    onWorkflowFlagsChange(flags);
  }, [targetData, onWorkflowFlagsChange]);

  // Compute and emit analytics stats
  useEffect(() => {
    if (!onStatsChange) return;
    const assignedRows = markableRows.filter((item) => item.status === 1);
    const assigned = assignedRows.filter((item) => item.marks != null);
    const totalCount = eligibleCount;
    const pendingCount = totalCount - assignedRows.length;

    if (assigned.length === 0) {
      onStatsChange({
        highestMarks: 0,
        lowestMarks: 0,
        averageMarks: 0,
        passCount: 0,
        failCount: 0,
        passPercentage: 0,
        failPercentage: 0,
        pendingCount,
        totalCount,
      });
      return;
    }

    const markValues = assigned.map((item) => item.marks as number);
    const highest = Math.max(...markValues);
    const lowest = Math.min(...markValues);
    const average = markValues.reduce((a, b) => a + b, 0) / markValues.length;

    const passItems = assigned.filter((item) => {
      const total = item.totalMarks || 100;
      const threshold = item.passingMarks != null ? item.passingMarks : total * 0.33;
      return (item.marks as number) >= threshold;
    });
    const passCount = passItems.length;
    const failCount = assigned.length - passCount;

    onStatsChange({
      highestMarks: highest,
      lowestMarks: lowest,
      averageMarks: Math.round(average * 100) / 100,
      passCount,
      failCount,
      passPercentage: Math.round((passCount / assigned.length) * 100),
      failPercentage: Math.round((failCount / assigned.length) * 100),
      pendingCount,
      totalCount,
    });
  }, [markableRows, eligibleCount, onStatsChange]);

  const accessDenied = error?.status === 401 || error?.status === 403;

  return (
    <CustomizableTable
      tableId="grade-entry-table"
      tableTitle="Student Exam Grades"
      noDataText="No eligible students for this exam and division."
      totalCount={targetData?.totalCount}
      isLoading={isLoading || isSearchPending || (isFetching && !targetData)}
      isRefreshing={isFetching && Boolean(targetData) && !isError}
      errorContent={
        isError && (
          <Alert
            severity={accessDenied ? 'warning' : 'error'}
            action={
              !accessDenied && (
                <Button size="small" color="inherit" onClick={() => refetch()}>
                  Retry
                </Button>
              )
            }
          >
            {accessDenied
              ? 'You do not have access to this exam roster.'
              : 'The exam roster could not be loaded.'}
          </Alert>
        )
      }
      wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
      tableContainerProps={{ sx: { height: { xs: 'auto', md: 1 } } }}
      exportDisabled={localRows.length === 0}
      searchTerm={searchTerm}
      searchFieldProps={{
        placeholder: 'Search name, GR number or roll number',
        inputProps: { 'aria-label': 'Search exam roster' },
        disabled: hasEdits,
      }}
      columns={[
        {
          id: 'select',
          sticky: pinColumns,
          isSort: false,
          stickyPosition: 'left',
          label: (
            <Checkbox
              slotProps={{ input: { 'aria-label': 'Select all students on this page' } }}
              size="small"
              disabled={isLocked || markableRows.length === 0}
              checked={selectedCount === markableRows.length && markableRows.length > 0}
              indeterminate={selectedCount > 0 && selectedCount < markableRows.length}
              onChange={(e) => {
                if (isLocked) {
                  return;
                }
                markableRows.forEach((row) => {
                  const isSelected = selectedStudents.includes(row.studentId);
                  if (e.target.checked && !isSelected) {
                    handleSelectStudent(row.studentId);
                  } else if (!e.target.checked && isSelected) {
                    handleSelectStudent(row.studentId);
                  }
                });
              }}
              onClick={(e) => e.stopPropagation()}
            />
          ),
          minWidth: 50,
          render: (value, row) => (
            <Checkbox
              slotProps={{ input: { 'aria-label': `Select ${row.studentName} (${row.grNo})` } }}
              size="small"
              disabled={isLocked || Boolean(row.lateEnrollmentDate)}
              checked={!row.lateEnrollmentDate && selectedStudents.includes(row.studentId)}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                e.stopPropagation();
                if (!isLocked && !row.lateEnrollmentDate) {
                  handleSelectStudent(row.studentId);
                }
              }}
            />
          ),
        },
        {
          id: 'studentName',
          label: 'Student name / GR number',
          sticky: pinColumns,
          stickyPosition: 'left',
          minWidth: 180,
          align: 'left',
          render: (value, row) => (
            <Box>
              <Typography variant="body2" fontWeight={600}>
                {value}
              </Typography>
              {row.grNo && (
                <Typography variant="caption" color="text.secondary">
                  ({row.grNo})
                </Typography>
              )}
              {row.lateEnrollmentDate && (
                <GradeEntryLateAdmission
                  id={`grade-entry-late-${row.studentId}`}
                  enrollmentDate={row.lateEnrollmentDate}
                />
              )}
            </Box>
          ),
        },
        {
          id: 'rollNo',
          label: 'Roll number',
          minWidth: 90,
          align: 'left',
          cellSx: { textAlign: 'left' },
        },
        {
          id: 'attendanceStatus',
          label: 'Attendance',
          align: 'left',
          minWidth: 140,
          render: (value, row) => (
            <FormControl size="small" sx={{ minWidth: 110 }}>
              <Select
                inputProps={{ 'aria-label': `Attendance for ${row.studentName} (${row.grNo})` }}
                value={row.lateEnrollmentDate && row.status === 0 ? '' : (value ?? 0)}
                disabled={isLocked || Boolean(row.lateEnrollmentDate)}
                SelectDisplayProps={{
                  'aria-describedby': row.lateEnrollmentDate
                    ? `grade-entry-late-${row.studentId}`
                    : undefined,
                }}
                onChange={(e) =>
                  handleCellEdit(row.studentId, 'attendanceStatus', Number(e.target.value))
                }
                sx={{ height: 32, fontSize: '13px' }}
              >
                {AttendanceStatusOptions.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: '13px' }}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ),
        },
        {
          id: 'totalMarks',
          label: 'Total marks',
          align: 'left',
          cellSx: { textAlign: 'left' },
          minWidth: 100,
        },
        {
          id: 'marks',
          label: 'Obtained marks',
          align: 'left',
          cellSx: { textAlign: 'left' },
          minWidth: 130,
          render: (value, row) => {
            const isAbsent = (row.attendanceStatus ?? 0) !== 0;
            return (
              <TextField
                size="small"
                type="number"
                disabled={isLocked || isAbsent || Boolean(row.lateEnrollmentDate)}
                value={value === null ? '' : value}
                inputProps={{
                  'aria-label': `Obtained marks for ${row.studentName} (${row.grNo})`,
                  'aria-describedby': row.lateEnrollmentDate
                    ? `grade-entry-late-${row.studentId}`
                    : undefined,
                  min: 0,
                  max: row.totalMarks,
                  style: { padding: '4px 8px', fontSize: '13px', textAlign: 'left' },
                  'data-student-id': row.studentId,
                  'data-col-type': 'marks',
                }}
                onChange={(e) => {
                  const rawVal = e.target.value === '' ? null : Number(e.target.value);
                  const clampedVal =
                    rawVal !== null && row.totalMarks != null
                      ? Math.min(Math.max(0, rawVal), row.totalMarks)
                      : rawVal;
                  handleCellEdit(row.studentId, 'marks', clampedVal);
                }}
                onKeyDown={(e) => handleKeyDown(e, row.studentId, 'marks')}
                error={value !== null && (value < 0 || value > row.totalMarks)}
                sx={{
                  width: '90px',
                  '& .MuiInputBase-root': {
                    height: 32,
                  },
                }}
              />
            );
          },
        },
        {
          id: 'grade',
          label: 'Grade',
          minWidth: 80,
          render: (value, row) => {
            const gradeRow = row as IExamMarkItem;
            const shouldShowSavedGrade = !isRowModified(gradeRow) && value && value !== '—';
            return shouldShowSavedGrade ? (
              <Label color={value === 'F' ? 'error' : 'success'} variant="soft">
                {value}
              </Label>
            ) : (
              <Typography variant="body2" color="text.disabled" fontWeight={600}>
                {GRADE_PLACEHOLDER}
              </Typography>
            );
          },
        },
        {
          id: 'feedback',
          label: 'Remarks',
          minWidth: 220,
          render: (_value, row) => {
            const isAbsent = (row.attendanceStatus ?? 0) !== 0;
            return (
              <TextField
                size="small"
                disabled={isLocked || isAbsent || Boolean(row.lateEnrollmentDate)}
                value={row.feedback ?? ''}
                inputProps={{
                  style: { padding: '4px 8px', fontSize: '13px' },
                  'data-student-id': row.studentId,
                  'data-col-type': 'remarks',
                  'aria-label': `Feedback for ${row.studentName} (${row.grNo})`,
                  'aria-describedby': row.lateEnrollmentDate
                    ? `grade-entry-late-${row.studentId}`
                    : undefined,
                }}
                onChange={(e) => handleCellEdit(row.studentId, 'feedback', e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, row.studentId, 'remarks')}
                sx={{
                  width: '100%',
                  '& .MuiInputBase-root': {
                    height: 32,
                  },
                }}
              />
            );
          },
        },
        {
          id: 'status',
          label: 'Status',
          align: 'left',
          minWidth: 90,
          sticky: pinColumns,
          stickyPosition: 'right',
          filterType: 'enum',
          enumOptions: ExamGradeStatusOptions,
          render(value: ExamGradeStatusType, row) {
            if (row.lateEnrollmentDate) return <Label color="info">Late admission</Label>;
            if (isRowModified(row as IExamMarkItem)) {
              return (
                <Label color="warning" variant="soft">
                  Unsaved changes
                </Label>
              );
            }
            const color = ExamGradeStatusColor[value as ExamGradeStatusType] as LabelColor;
            return <Label color={color}>{ExamGradeStatusType[value]}</Label>;
          },
        },
        {
          id: 'actions',
          label: 'Actions',
          minWidth: 50,
          sticky: pinColumns,
          stickyPosition: 'right',
          align: 'left',
          isFilter: false,
          isSort: false,
          render(value, row) {
            return row.lateEnrollmentDate ? '—' : actions({ row: row as IExamMarkItem, isLocked });
          },
        },
      ]}
      data={localRows}
      rowProps={(row) =>
        row.lateEnrollmentDate
          ? {
              hover: false,
              sx: {
                bgcolor: (theme) =>
                  `color-mix(in srgb, ${theme.vars.palette.info.main} 10%, ${theme.vars.palette.background.paper})`,
                '& > .MuiTableCell-root': { bgcolor: 'inherit' },
              },
            }
          : {}
      }
      serverSidePagination
      serverSideSearch
      page={query.page - 1}
      rowsPerPage={query.pageSize}
      rowsPerPageOptions={[10, 25, 50, 100]}
      maxServerRowsPerPage={100}
      paginationDisabled={hasEdits || searchTerm !== query.search}
      onSearchInputChange={(value) => {
        if (hasEdits) return;
        onClearSelection?.();
        setSearchTerm(value);
      }}
      onServerSearch={(value) => {
        if (hasEdits || value === query.search) return;
        setQuery((previous) => ({ ...previous, page: 1, search: value }));
      }}
      onServerPagination={(page, rowPerPage) => {
        onClearSelection?.();
        setQuery((previous) => ({ ...previous, page, pageSize: rowPerPage }));
      }}
    />
  );
};

export default GradeEntryTable;
