'use client';

import type { Medium } from 'src/types/school';
import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import React, { useMemo, useState, useCallback } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { Box, Grid, Typography, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useGetHomeworksQuery } from 'src/redux/academicAPI/HomeworkAssignmentApi/LearningTasksApi/homework-api';
import { useGetAssignmentsQuery } from 'src/redux/academicAPI/HomeworkAssignmentApi/LearningTasksApi/assignment-api';

interface HomeworkAssignmentCardsProps {
  standardId?: string;
  divisionId?: string;
  subjectId?: string;
}

const HomeworkAssignmentCards = ({
  standardId,
  divisionId,
  subjectId,
}: HomeworkAssignmentCardsProps) => {
  const [view, setView] = useState('assignment');

  const medium = useSelector((state: RootState) => state.globalState.currentMedium as Partial<Medium>);
  const academicMediumId = medium?.id ?? '';
  const canLoad = Boolean(academicMediumId && standardId && divisionId && subjectId);

  const { currentData: homeworkData, isFetching: isLoadingHomework } = useGetHomeworksQuery(
    {
      academicMediumId,
      StandardId: standardId,
      DivisionId: divisionId,
      SubjectId: subjectId,
    },
    { skip: !canLoad || view !== 'homework' }
  );

  const { currentData: assignmentData, isFetching: isLoadingAssignment } = useGetAssignmentsQuery(
    {
      academicMediumId,
      StandardId: standardId,
      DivisionId: divisionId,
      SubjectId: subjectId,
    },
    { skip: !canLoad || view !== 'assignment' }
  );

  const homeworkTableData = useMemo(() => {
    const raw =
      homeworkData?.data ??
      homeworkData?.items ??
      (Array.isArray(homeworkData) ? homeworkData : []);
    return raw.map(
      (
        i: Partial<
          Record<'dueDate' | 'name' | 'endDate' | 'title' | 'createdAt' | 'startDate', string>
        > & { pendingCount?: number; pendingStudents?: number }
      ) => ({
        homeworkTitle: i.title ?? i.name ?? '',
        publishedDate: i.startDate ?? i.createdAt ?? '',
        pendingStudents: i.pendingStudents ?? i.pendingCount ?? 0,
        dueDate: i.dueDate ?? i.endDate ?? '',
      })
    );
  }, [homeworkData]);

  const assignmentTableData = useMemo(() => {
    const legacyItems =
      assignmentData && 'data' in assignmentData ? assignmentData.data : undefined;
    const raw = assignmentData?.items ?? (Array.isArray(legacyItems) ? legacyItems : []);
    return raw.map(
      (
        i: Partial<
          Record<'dueDate' | 'name' | 'endDate' | 'title' | 'createdAt' | 'startDate', string>
        > & { pendingCount?: number; pendingStudents?: number }
      ) => ({
        assignmentTitle: i.title ?? i.name ?? '',
        publishedDate: i.startDate ?? i.createdAt ?? '',
        pendingStudents: i.pendingStudents ?? i.pendingCount ?? 0,
        dueDate: i.dueDate ?? i.endDate ?? '',
      })
    );
  }, [assignmentData]);

  const handleChangeView = useCallback(
    (event: React.MouseEvent<HTMLElement>, newView: string | null) => {
      if (newView !== null) {
        setView(newView);
      }
    },
    []
  );

  return (
    <Grid size={{ xs: 12 }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 1,
        }}
      >
        <ToggleButtonGroup
          size="small"
          value={view}
          exclusive
          onChange={handleChangeView}
          sx={{
            '& .Mui-selected': {
              backgroundColor: 'black',
              color: 'white',
              '&:hover': {
                backgroundColor: 'black',
              },
            },
          }}
        >
          <ToggleButton value="assignment">
            <Iconify icon="mdi:assignment" mr={1} />
            <Typography variant="subtitle2">Assignment</Typography>
          </ToggleButton>
          <ToggleButton value="homework">
            <Iconify icon="mdi:book-open-page-variant" mr={1} />
            <Typography variant="subtitle2">Homework</Typography>
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {view === 'homework' ? (
        <>
          <Typography variant="h6">Pending Homework Submission</Typography>
          <CustomizableTable
            tableId="pendingHomework-table"
            columns={[
              { id: 'homeworkTitle', label: 'Homework Title', align: 'left', filterType: 'string' },
              { id: 'publishedDate', label: 'Published Date', align: 'left', filterType: 'date' },
              {
                id: 'pendingStudents',
                label: 'Pending Students',
                align: 'left',
                filterType: 'number',
              },
              { id: 'dueDate', label: 'Due Date', align: 'left', filterType: 'date' },
              {
                id: 'actions',
                label: 'Actions',
                isSort: false,
                sticky: true,
                isFilter: false,
                render(value, row) {
                  return (
                    <AdaptiveThreeDotsActions
                      actions={[
                        {
                          id: 'notify',
                          label: 'Send notification',
                          icon: 'mdi:bell',
                          onClick: () => undefined,
                        },
                      ]}
                      placement="right-top"
                    />
                  );
                },
              },
            ]}
            noDataText={canLoad ? undefined : 'Select a class, division and subject.'}
            data={homeworkTableData}
            isLoading={isLoadingHomework}
          />
        </>
      ) : (
        <>
          <Typography variant="h6">Pending Assignment Submission</Typography>
          <CustomizableTable
            tableId="pendingAssignment-table"
            columns={[
              {
                id: 'assignmentTitle',
                label: 'Assignment Title',
                align: 'left',
                filterType: 'string',
              },
              { id: 'publishedDate', label: 'Published Date', align: 'left', filterType: 'date' },
              {
                id: 'pendingStudents',
                label: 'Pending Students',
                align: 'left',
                filterType: 'number',
              },
              { id: 'dueDate', label: 'Due Date', align: 'left', filterType: 'date' },
              {
                id: 'actions',
                label: 'Actions',
                isSort: false,
                sticky: true,
                isFilter: false,
                render(value, row) {
                  return (
                    <AdaptiveThreeDotsActions
                      actions={[
                        {
                          id: 'notify',
                          label: 'Send notification',
                          icon: 'mdi:bell',
                          onClick: () => undefined,
                        },
                      ]}
                      placement="right-top"
                    />
                  );
                },
              },
            ]}
            noDataText={canLoad ? undefined : 'Select a class, division and subject.'}
            data={assignmentTableData}
            isLoading={isLoadingAssignment}
          />
        </>
      )}
    </Grid>
  );
};

export default HomeworkAssignmentCards;
