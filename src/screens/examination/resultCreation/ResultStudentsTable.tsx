'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';

import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CustomizableTable from 'src/components/customizabaleTable';
import { Alert, Button, Tooltip, IconButton } from '@mui/material';
import { useGetStudentResultsQuery } from 'src/redux/academicAPI/ExaminationApi/ResultApi/resultApi';

import { getResultStatus } from './result-status';
import StudentDetailsDialog from './StudentDetailsDialog';

const statusOptions = ['Pass', 'Fail', 'Absent', 'Compartment', 'Withheld'];

export default function ResultStudentsTable({
  examId,
  divisionId,
  examName,
  schoolName,
  canViewReportCard,
  canPublishReportCard,
}: {
  examId: string;
  divisionId: string;
  examName?: string;
  schoolName?: string;
  canViewReportCard: boolean;
  canPublishReportCard: boolean;
}) {
  const [studentId, setStudentId] = useState<string | null>(null);
  const hasSelection = Boolean(examId && divisionId);
  const { currentData, isFetching, isError, refetch } = useGetStudentResultsQuery(
    { examId, divisionId },
    { skip: !hasSelection, refetchOnMountOrArgChange: true }
  );
  // Keep the shared table's column and filter configuration stable during query updates.
  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'rollNo',
        label: 'Roll number',
        minWidth: 90,
        sticky: true,
        stickyPosition: 'left',
        stickyOnMobile: false,
        filterType: 'number',
      },
      {
        id: 'studentName',
        label: 'Student name',
        minWidth: 180,
        sticky: true,
        stickyPosition: 'left',
        stickyOnMobile: false,
        rowHeader: true,
      },
      {
        id: 'obtainedMarks',
        label: 'Marks',
        minWidth: 110,
        filterType: 'number',
        render: (value: number, row) => `${value.toFixed(2)} / ${row.totalMarks.toFixed(2)}`,
        exportValue: (_, row) => `${row.obtainedMarks.toFixed(2)} / ${row.totalMarks.toFixed(2)}`,
      },
      { id: 'grade', label: 'Grade', minWidth: 80 },
      {
        id: 'percentage',
        label: 'Percentage',
        minWidth: 120,
        filterType: 'number',
        render: (value: number) => `${value}%`,
      },
      {
        id: 'status',
        label: 'Status',
        minWidth: 110,
        filterType: 'enum',
        enumOptions: statusOptions.map((value) => ({ value, label: getResultStatus(value).label })),
        render: (value: string) => {
          const status = getResultStatus(value);
          return (
            <Label variant="soft" color={status.color}>
              {status.label}
            </Label>
          );
        },
      },
      {
        id: '_action',
        label: 'Details',
        minWidth: 80,
        align: 'center',
        sticky: true,
        stickyPosition: 'right',
        isFilter: false,
        isSort: false,
        excludeFromExport: true,
        render: (_, row) => (
          <Tooltip title="View full result">
            <IconButton
              size="small"
              aria-label={`View result for ${row.studentName}`}
              onClick={() => setStudentId(row.studentId)}
            >
              <Iconify icon="carbon:view-filled" width={17} />
            </IconButton>
          </Tooltip>
        ),
      },
    ],
    []
  );

  return (
    <>
      <CustomizableTable
        tableTitle="Results"
        tableId="result-creation-table"
        noDataText={
          hasSelection
            ? 'No results have been generated for this exam and division.'
            : 'Select a class, division and exam to view results.'
        }
        isLoading={isFetching && !currentData}
        isRefreshing={isFetching && Boolean(currentData)}
        errorContent={
          isError && (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={refetch}>
                  Retry
                </Button>
              }
            >
              Unable to load student results.
            </Alert>
          )
        }
        columns={columns}
        data={isError ? [] : (currentData ?? [])}
        getRowKey={(row) => row.studentId}
      />
      {studentId && (
        <StudentDetailsDialog
          onClose={() => setStudentId(null)}
          studentId={studentId}
          examId={examId}
          divisionId={divisionId}
          examName={examName}
          schoolName={schoolName}
          reportCardAccess={canViewReportCard ? { canPublish: canPublishReportCard } : undefined}
        />
      )}
    </>
  );
}
