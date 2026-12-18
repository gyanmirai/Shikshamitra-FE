'use client';

import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { StudentDirectoryOptions } from 'src/redux/student/records/student-records-types';
import type {
  StudentDiaryRemark,
  StudentDiaryStudent,
} from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useMemo, useState, useCallback } from 'react';
import CancelButton from 'src/components/cancel-button';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { academicPermissions } from 'src/constants/academic-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { directoryScope } from 'src/screens/student/records/student-directory-scope';
import { useGetStudentRecordsDirectoryOptionsQuery } from 'src/redux/student/records/student-records-api';
import StudentDirectoryAcademicFilters from 'src/screens/student/records/student-directory-academic-filters';
import {
  Box,
  Alert,
  Paper,
  Stack,
  Button,
  Dialog,
  Drawer,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';
import {
  useGetStudentDiaryRemarksQuery,
  useGetStudentDiaryStudentsQuery,
  useGetStudentDiarySubjectsQuery,
  useEditStudentDiaryRemarkMutation,
  useCreateStudentDiaryRemarkMutation,
  useWithdrawStudentDiaryRemarkMutation,
} from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';

type Editor = { mode: 'create' | 'edit' | 'withdraw'; remark?: StudentDiaryRemark } | null;

const dateLabel = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : '—';

export default function StudentDiaryWorkspace() {
  const permissions = useSelector((state: any) => state.auth.permissions);
  const canAdd = hasGrantedPermission(permissions, `${academicPermissions.studentDiary}.Add`);
  const canWithdraw = hasGrantedPermission(
    permissions,
    `${academicPermissions.studentDiary}.Delete`
  );
  const [studentSearch, setStudentSearch] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(25);
  const [academicFilterValues, setAcademicFilterValues] = useState<Record<string, string>>({});
  const [student, setStudent] = useState<StudentDiaryStudent | null>(null);
  const [editor, setEditor] = useState<Editor>(null);
  const [text, setText] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [formError, setFormError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [filter, setFilter] = useState('');

  const academicYearId = useSelector((state: any) => state.globalState.currentYear?.id);
  const academicOptionsQuery = useGetStudentRecordsDirectoryOptionsQuery(
    { academicYearId },
    { skip: !academicYearId }
  );
  const academicOptions = academicOptionsQuery.currentData as StudentDirectoryOptions | undefined;
  const academicFilterParams = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(academicFilterValues).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    return params;
  }, [academicFilterValues]);
  const academicScope = useMemo(
    () => directoryScope(academicFilterParams, academicOptions, false, true),
    [academicFilterParams, academicOptions]
  );
  const filteredMediumIds = useMemo(
    () =>
      (academicOptions?.mediums ?? [])
        .filter((medium) => !academicScope.board || medium.parentId === academicScope.board)
        .map((medium) => medium.id),
    [academicOptions?.mediums, academicScope.board]
  );
  const filteredStandardIds = useMemo(
    () =>
      academicScope.classes.length
        ? academicScope.classes
        : (academicOptions?.standards ?? [])
            .filter((standard) => filteredMediumIds.includes(standard.parentId ?? ''))
            .map((standard) => standard.id),
    [academicOptions?.standards, academicScope.classes, filteredMediumIds]
  );
  const hasAcademicFilter = Boolean(
    academicScope.board ||
    academicScope.medium ||
    academicScope.classes.length ||
    academicScope.divisions.length
  );

  const studentsQuery = useGetStudentDiaryStudentsQuery({
    filter: studentSearch || undefined,
    standardIds: hasAcademicFilter ? filteredStandardIds : undefined,
    divisionId: academicScope.divisions[0],
    skipCount: (studentPage - 1) * studentPageSize,
    maxResultCount: studentPageSize,
  });
  const students = useMemo(
    () => studentsQuery.currentData?.items ?? [],
    [studentsQuery.currentData?.items]
  );
  const subjectsQuery = useGetStudentDiarySubjectsQuery(student?.id ?? '', { skip: !student });
  const subjects = subjectsQuery.currentData?.items ?? [];
  const canPostGeneralRemark = subjectsQuery.currentData?.canPostGeneralRemark ?? false;
  const query = useGetStudentDiaryRemarksQuery(
    {
      studentId: student?.id,
      filter: filter || undefined,
      skipCount: (page - 1) * pageSize,
      maxResultCount: pageSize,
    },
    { skip: !student }
  );
  const [createRemark, createState] = useCreateStudentDiaryRemarkMutation();
  const [editRemark, editState] = useEditStudentDiaryRemarkMutation();
  const [withdrawRemark, withdrawState] = useWithdrawStudentDiaryRemarkMutation();
  const rows = query.currentData?.items ?? [];
  const openStudentDiary = useCallback((row: IData) => {
    setStudent(row as StudentDiaryStudent);
    setPage(1);
    setFilter('');
  }, []);

  const openEditor = (mode: 'create' | 'edit' | 'withdraw', remark?: StudentDiaryRemark) => {
    setEditor({ mode, remark });
    setText(mode === 'withdraw' ? '' : (remark?.text ?? ''));
    setSubjectId(remark?.subjectId ?? '');
    setFormError('');
  };
  const closeEditor = () => {
    if (createState.isLoading || editState.isLoading || withdrawState.isLoading) return;
    setEditor(null);
  };
  const save = async () => {
    if (!text.trim()) {
      setFormError('Enter the remark before publishing.');
      return;
    }
    if (text.trim().length > 2000) {
      setFormError('Remarks can be up to 2,000 characters.');
      return;
    }
    if (!canPostGeneralRemark && !subjectId) {
      setFormError('Select one of your assigned subjects to post this remark.');
      return;
    }
    if (!student && editor?.mode === 'create') return;
    setFormError('');
    try {
      if (editor?.mode === 'create') {
        await createRemark({
          studentId: student!.id,
          text: text.trim(),
          subjectId: subjectId || null,
        }).unwrap();
        shikshaMitraToast.success({ message: 'Remark posted.' });
      } else if (editor?.mode === 'edit' && editor.remark) {
        await editRemark({
          id: editor.remark.id,
          text: text.trim(),
          subjectId: subjectId || null,
        }).unwrap();
        shikshaMitraToast.success({ message: 'Remark updated.' });
      } else if (editor?.mode === 'withdraw' && editor.remark) {
        await withdrawRemark({
          id: editor.remark.id,
          replacementText: text.trim(),
          subjectId: subjectId || null,
        }).unwrap();
        shikshaMitraToast.success({ message: 'Remark withdrawn and replacement posted.' });
      }
      setEditor(null);
    } catch (error: any) {
      setFormError(
        error?.data?.error?.message ??
          error?.data?.message ??
          'The remark could not be saved. Please retry.'
      );
    }
  };

  const studentColumns = useMemo<IColumn[]>(
    () => [
      {
        id: 'name',
        label: 'Student',
        minWidth: 230,
        rowHeader: true,
        render: (_value, row) => (
          <Stack>
            <Typography variant="body2" fontWeight={600}>
              {row.name || 'Student'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {row.admissionNumber || 'Admission number unavailable'}
            </Typography>
          </Stack>
        ),
      },
      {
        id: 'classLabel',
        label: 'Class / Division',
        minWidth: 170,
        render: (_value, row) =>
          [row.standardName, row.divisionName].filter(Boolean).join(' · ') || '—',
      },
      {
        id: 'diaryAction',
        label: 'Diary',
        minWidth: 140,
        isSort: false,
        isFilter: false,
        excludeFromExport: true,
        render: (_value, row) => (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={(event) => {
              event.stopPropagation();
              openStudentDiary(row);
            }}
          >
            Open diary
          </Button>
        ),
      },
    ],
    [openStudentDiary]
  );

  const columns = useMemo<IColumn[]>(
    () => [
      { id: 'subjectName', label: 'Subject', minWidth: 125, render: (v) => v || 'Class remark' },
      {
        id: 'text',
        label: 'Remark',
        minWidth: 240,
        render: (v, row) => (
          <Stack spacing={0.5}>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              {v}
            </Typography>
            {row.isWithdrawn && <Label color="warning">Withdrawn · replacement posted</Label>}
          </Stack>
        ),
      },
      { id: 'creationTime', label: 'Posted', minWidth: 165, render: (v) => dateLabel(v) },
      {
        id: 'isAcknowledged',
        label: 'Parent review',
        minWidth: 145,
        render: (v) => (
          <Label color={v ? 'success' : 'warning'}>{v ? 'Reviewed' : 'Awaiting review'}</Label>
        ),
      },
      {
        id: 'parentComment',
        label: 'Parent comment',
        minWidth: 220,
        render: (v, row) =>
          v ? (
            <Stack>
              <Typography variant="body2" noWrap title={v}>
                {v}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {row.parentCommentByName || 'Parent'} · {dateLabel(row.parentCommentAt)}
              </Typography>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No comment
            </Typography>
          ),
      },
      {
        id: 'actions',
        label: 'Actions',
        minWidth: 155,
        sticky: true,
        stickyPosition: 'right',
        render: (_v, row) => (
          <Stack direction="row" spacing={0.5}>
            {row.canEdit && canAdd && (
              <Button
                size="small"
                startIcon={<Iconify icon={GlobalIcons.edit} />}
                onClick={(event) => {
                  event.stopPropagation();
                  openEditor('edit', row as unknown as StudentDiaryRemark);
                }}
              >
                Edit
              </Button>
            )}
            {row.canWithdraw && canWithdraw && (
              <Button
                size="small"
                color="warning"
                onClick={(event) => {
                  event.stopPropagation();
                  openEditor('withdraw', row as unknown as StudentDiaryRemark);
                }}
              >
                Withdraw
              </Button>
            )}
          </Stack>
        ),
      },
    ],
    [canAdd, canWithdraw]
  );

  const closeStudentDiary = () => setStudent(null);
  const busy = createState.isLoading || editState.isLoading || withdrawState.isLoading;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, gap: 1 }}>
      <CustomBreadcrumbs
        heading="Student Diary"
        description="Choose a student to review diary remarks and parent follow-up."
        links={[
          { name: 'Academic', href: '/academic/dashboard' },
          { name: 'Curriculum' },
          { name: 'Student Diary' },
        ]}
      />
      <Paper variant="outlined" sx={{ p: 1, borderRadius: 2, flexShrink: 0 }}>
        <StudentDirectoryAcademicFilters
          scope={academicScope}
          options={academicOptions}
          isLoading={
            academicOptionsQuery.isLoading || (academicOptionsQuery.isFetching && !academicOptions)
          }
          disabled={!academicYearId || academicOptionsQuery.isError}
          allowAllScope
          onChange={(changes) => {
            setAcademicFilterValues((previous) => {
              const next = { ...previous };
              Object.entries(changes).forEach(([key, value]) => {
                if (value) next[key] = value;
                else delete next[key];
              });
              return next;
            });
            setStudentPage(1);
          }}
        />
      </Paper>
      {academicOptionsQuery.isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => academicOptionsQuery.refetch()}>
              Retry filters
            </Button>
          }
        >
          Academic filters could not be loaded.
        </Alert>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="student-diary-students-table"
          tableTitle="Students"
          data={students}
          columns={studentColumns}
          handleRowClick={openStudentDiary}
          rowProps={(row) => ({
            tabIndex: 0,
            'aria-label': `Open Student Diary for ${row.name || 'student'}`,
            onKeyDown: (event) => {
              if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key))
                return;
              event.preventDefault();
              openStudentDiary(row);
            },
            sx: {
              cursor: 'pointer',
              '&:focus-visible': {
                outline: (theme) => `2px solid ${theme.palette.primary.main}`,
                outlineOffset: -2,
              },
            },
          })}
          isLoading={studentsQuery.isLoading}
          isRefreshing={studentsQuery.isFetching && !studentsQuery.isLoading}
          error={studentsQuery.error}
          onRetry={() => studentsQuery.refetch()}
          searchTerm={studentSearch}
          searchFieldProps={{
            placeholder: 'Search student name',
            inputProps: { 'aria-label': 'Search student name' },
          }}
          noDataText="No students are available within your assigned school scope."
          serverSidePagination
          serverSideSearch
          isPagination
          isFilter={false}
          page={studentPage - 1}
          rowsPerPage={studentPageSize}
          totalCount={studentsQuery.currentData?.totalCount ?? 0}
          onServerPagination={(nextPage, nextSize) => {
            setStudentPage(nextPage);
            setStudentPageSize(nextSize);
          }}
          onServerSearch={(next) => {
            setStudentSearch(next);
            setStudentPage(1);
          }}
        />
      </Box>
      <Drawer
        anchor="right"
        open={Boolean(student)}
        onClose={closeStudentDiary}
        PaperProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': student ? `Student Diary for ${student.name}` : 'Student Diary',
          sx: { width: { xs: '100%', md: '88vw', lg: 1180 }, maxWidth: '100%' },
        }}
      >
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            alignItems={{ sm: 'center' }}
            justifyContent="space-between"
            sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}
          >
            <Box>
              <Typography variant="h6">Student Diary</Typography>
              <Typography variant="body2" color="text.secondary">
                {student?.name}
                {student?.admissionNumber ? ` · ${student.admissionNumber}` : ''}
                {[student?.standardName, student?.divisionName].filter(Boolean).length
                  ? ` · ${[student?.standardName, student?.divisionName].filter(Boolean).join(' · ')}`
                  : ''}
              </Typography>
            </Box>
            <Stack direction="row" justifyContent="flex-end" spacing={1}>
              <CancelButton
                buttonText="Close"
                startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
                onClick={closeStudentDiary}
              />
              {canAdd && (
                <Button
                  type="button"
                  size="small"
                  variant="contained"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} width={18} />}
                  onClick={() => openEditor('create')}
                >
                  Remark
                </Button>
              )}
            </Stack>
          </Stack>
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', p: 1 }}>
            <CustomizableTable
              tableId="student-diary-remarks-table"
              tableTitle={`Remarks · ${student?.name ?? ''}`}
              data={rows}
              columns={columns}
              isLoading={query.isLoading}
              isRefreshing={query.isFetching && !query.isLoading}
              error={query.error}
              onRetry={() => query.refetch()}
              searchTerm={filter}
              noDataText="No remarks have been recorded for this student yet."
              serverSidePagination
              serverSideSearch
              isPagination
              page={page - 1}
              rowsPerPage={pageSize}
              totalCount={query.currentData?.totalCount ?? 0}
              onServerPagination={(nextPage, nextSize) => {
                setPage(nextPage);
                setPageSize(nextSize);
              }}
              onServerSearch={(next) => {
                setFilter(next);
                setPage(1);
              }}
            />
          </Box>
        </Box>
      </Drawer>
      <Dialog open={Boolean(editor)} onClose={closeEditor} fullWidth maxWidth="sm">
        <DialogTitle>
          {editor?.mode === 'create'
            ? 'Add student remark'
            : editor?.mode === 'edit'
              ? 'Edit student remark'
              : 'Withdraw and replace remark'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {editor?.mode === 'withdraw' && (
              <Alert severity="warning">
                The family has already acted on this remark. The original record and its follow-up
                will stay in staff history.
              </Alert>
            )}
            <TextField
              select
              label="Subject (optional)"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
              disabled={subjectsQuery.isLoading}
              helperText={
                canPostGeneralRemark
                  ? 'Leave blank for a general class remark.'
                  : 'Choose one of your assigned subjects.'
              }
            >
              {canPostGeneralRemark && <MenuItem value="">General class remark</MenuItem>}
              {subjects.map((item) => (
                <MenuItem value={item.id} key={item.id}>
                  {item.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              multiline
              minRows={4}
              maxRows={8}
              label={editor?.mode === 'withdraw' ? 'Replacement remark' : 'Remark'}
              value={text}
              onChange={(event) => setText(event.target.value)}
              inputProps={{ maxLength: 2000 }}
              helperText={`${text.length}/2000 characters`}
              error={Boolean(formError)}
            />
            {formError && <Alert severity="error">{formError}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeEditor} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={editor?.mode === 'withdraw' ? 'warning' : 'inherit'}
            onClick={save}
            disabled={busy}
          >
            {busy
              ? 'Saving…'
              : editor?.mode === 'withdraw'
                ? 'Withdraw and post replacement'
                : editor?.mode === 'edit'
                  ? 'Save changes'
                  : 'Post remark'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
