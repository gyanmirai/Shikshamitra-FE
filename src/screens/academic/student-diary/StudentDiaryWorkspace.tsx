'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentDiaryRemark, StudentDiaryStudent } from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useMemo, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { academicPermissions } from 'src/constants/academic-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  Autocomplete,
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
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function StudentDiaryWorkspace() {
  const permissions = useSelector((state: any) => state.auth.permissions);
  const canAdd = hasGrantedPermission(permissions, `${academicPermissions.studentDiary}.Add`);
  const canWithdraw = hasGrantedPermission(permissions, `${academicPermissions.studentDiary}.Delete`);
  const [studentSearch, setStudentSearch] = useState('');
  const [student, setStudent] = useState<StudentDiaryStudent | null>(null);
  const [editor, setEditor] = useState<Editor>(null);
  const [text, setText] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [formError, setFormError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [filter, setFilter] = useState('');

  const studentsQuery = useGetStudentDiaryStudentsQuery({
    filter: studentSearch || undefined,
    skipCount: 0,
    maxResultCount: 100,
  });
  const students = useMemo(() => studentsQuery.currentData?.items ?? [], [studentsQuery.currentData?.items]);
  useEffect(() => {
    if (!student && students.length > 0) setStudent(students[0]);
  }, [student, students]);
  const subjectsQuery = useGetStudentDiarySubjectsQuery(student?.id ?? '', { skip: !student });
  const subjects = subjectsQuery.currentData?.items ?? [];
  const canPostGeneralRemark = subjectsQuery.currentData?.canPostGeneralRemark ?? false;
  const query = useGetStudentDiaryRemarksQuery({
    studentId: student?.id,
    filter: filter || undefined,
    skipCount: (page - 1) * pageSize,
    maxResultCount: pageSize,
  });
  const [createRemark, createState] = useCreateStudentDiaryRemarkMutation();
  const [editRemark, editState] = useEditStudentDiaryRemarkMutation();
  const [withdrawRemark, withdrawState] = useWithdrawStudentDiaryRemarkMutation();
  const rows = query.currentData?.items ?? [];

  const openEditor = (mode: 'create' | 'edit' | 'withdraw', remark?: StudentDiaryRemark) => {
    setEditor({ mode, remark });
    setText(mode === 'withdraw' ? '' : remark?.text ?? '');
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
        await createRemark({ studentId: student!.id, text: text.trim(), subjectId: subjectId || null }).unwrap();
        shikshaMitraToast.success({ message: 'Remark posted.' });
      } else if (editor?.mode === 'edit' && editor.remark) {
        await editRemark({ id: editor.remark.id, text: text.trim(), subjectId: subjectId || null }).unwrap();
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
      setFormError(error?.data?.error?.message ?? error?.data?.message ?? 'The remark could not be saved. Please retry.');
    }
  };

  const columns = useMemo<IColumn[]>(() => [
    {
      id: 'studentName', label: 'Student', minWidth: 170, isSort: true,
      render: (_value, row) => <Stack><Typography variant="body2" fontWeight={600}>{row.studentName || 'Student'}</Typography><Typography variant="caption" color="text.secondary">{row.classLabel}</Typography></Stack>,
    },
    { id: 'subjectName', label: 'Subject', minWidth: 125, render: (v) => v || 'Class remark' },
    {
      id: 'text', label: 'Remark', minWidth: 240,
      render: (v, row) => <Stack spacing={0.5}><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{v}</Typography>{row.isWithdrawn && <Label color="warning">Withdrawn · replacement posted</Label>}</Stack>,
    },
    { id: 'creationTime', label: 'Posted', minWidth: 165, render: (v) => dateLabel(v) },
    {
      id: 'isAcknowledged', label: 'Parent review', minWidth: 145,
      render: (v) => <Label color={v ? 'success' : 'warning'}>{v ? 'Reviewed' : 'Awaiting review'}</Label>,
    },
    {
      id: 'parentComment', label: 'Parent comment', minWidth: 220,
      render: (v, row) => v ? <Stack><Typography variant="body2" noWrap title={v}>{v}</Typography><Typography variant="caption" color="text.secondary">{row.parentCommentByName || 'Parent'} · {dateLabel(row.parentCommentAt)}</Typography></Stack> : <Typography variant="body2" color="text.secondary">No comment</Typography>,
    },
    {
      id: 'actions', label: 'Actions', minWidth: 155, sticky: true, stickyPosition: 'right',
      render: (_v, row) => <Stack direction="row" spacing={0.5}>
        {row.canEdit && canAdd && <Button size="small" startIcon={<Iconify icon={GlobalIcons.edit} />} onClick={(event) => { event.stopPropagation(); openEditor('edit', row as unknown as StudentDiaryRemark); }}>Edit</Button>}
        {row.canWithdraw && canWithdraw && <Button size="small" color="warning" onClick={(event) => { event.stopPropagation(); openEditor('withdraw', row as unknown as StudentDiaryRemark); }}>Withdraw</Button>}
      </Stack>,
    },
  ], [canAdd, canWithdraw]);

  const data = rows.map((row) => ({
    ...row,
    classLabel: [student?.standardName, student?.divisionName].filter(Boolean).join(' · '),
  }));
  const busy = createState.isLoading || editState.isLoading || withdrawState.isLoading;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, gap: 1 }}>
      <CustomBreadcrumbs
        heading="Student Diary"
        description="Record student remarks and follow parent review and comments."
        links={[{ name: 'Academic', href: '/academic/dashboard' }, { name: 'Curriculum' }, { name: 'Student Diary' }]}
        action={canAdd ? <Button variant="contained" startIcon={<Iconify icon={GlobalIcons.addIcon} />} disabled={!student} onClick={() => openEditor('create')}>Add remark</Button> : undefined}
      />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }}>
        <Autocomplete
          options={students}
          value={student}
          loading={studentsQuery.isFetching}
          getOptionLabel={(option) => option.name}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onInputChange={(_event, value) => setStudentSearch(value)}
          onChange={(_event, selected) => {
            setStudent(selected);
            setPage(1);
          }}
          renderInput={(params) => <TextField {...params} size="small" label="Student" />}
          sx={{ minWidth: { md: 360 } }}
        />
        <Typography variant="body2" color="text.secondary">{query.currentData?.totalCount ?? 0} remarks · Review and comment status are tracked separately.</Typography>
      </Stack>
      {studentsQuery.isError && <Alert severity="error" action={<Button color="inherit" onClick={() => studentsQuery.refetch()}>Retry</Button>}>Student list could not be loaded.</Alert>}
      {!studentsQuery.isLoading && students.length === 0 && <Alert severity="info">No students are available within your assigned school scope.</Alert>}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="student-diary-remarks-table"
          tableTitle={`Remarks${student ? ` · ${student.name}` : ''}`}
          data={data}
          columns={columns}
          isLoading={studentsQuery.isLoading || query.isLoading}
          isRefreshing={query.isFetching && !query.isLoading}
          error={query.error}
          onRetry={() => query.refetch()}
          noDataText={student ? 'No remarks have been recorded for this student yet.' : 'Select a student to review diary remarks.'}
          serverSidePagination
          serverSideSearch
          isPagination
          page={page - 1}
          rowsPerPage={pageSize}
          totalCount={query.currentData?.totalCount ?? 0}
          onServerPagination={(nextPage, nextSize) => { setPage(nextPage); setPageSize(nextSize); }}
          onServerSearch={(next) => { setFilter(next); setPage(1); }}
        />
      </Box>
      <Dialog open={Boolean(editor)} onClose={closeEditor} fullWidth maxWidth="sm">
        <DialogTitle>{editor?.mode === 'create' ? 'Add student remark' : editor?.mode === 'edit' ? 'Edit student remark' : 'Withdraw and replace remark'}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {editor?.mode === 'withdraw' && <Alert severity="warning">The family has already acted on this remark. The original record and its follow-up will stay in staff history.</Alert>}
            <TextField
              select
              label="Subject (optional)"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
              disabled={subjectsQuery.isLoading}
              helperText={canPostGeneralRemark ? 'Leave blank for a general class remark.' : 'Choose one of your assigned subjects.'}
            >
              {canPostGeneralRemark && <MenuItem value="">General class remark</MenuItem>}
              {subjects.map((item) => <MenuItem value={item.id} key={item.id}>{item.name}</MenuItem>)}
            </TextField>
            <TextField
              multiline minRows={4} maxRows={8} label={editor?.mode === 'withdraw' ? 'Replacement remark' : 'Remark'}
              value={text} onChange={(event) => setText(event.target.value)} inputProps={{ maxLength: 2000 }}
              helperText={`${text.length}/2000 characters`}
              error={Boolean(formError)}
            />
            {formError && <Alert severity="error">{formError}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeEditor} disabled={busy}>Cancel</Button>
          <Button variant="contained" color={editor?.mode === 'withdraw' ? 'warning' : 'primary'} onClick={save} disabled={busy}>
            {busy ? 'Saving…' : editor?.mode === 'withdraw' ? 'Withdraw and post replacement' : editor?.mode === 'edit' ? 'Save changes' : 'Post remark'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
