'use client';

import type { RootState } from 'src/redux/store';
import type { IData, IColumn, IParams } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type { StudentDirectoryOptions } from 'src/redux/student/records/student-records-types';
import type {
  StudentDiaryRemark,
  StudentDiaryStudent,
} from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';

import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { formatDateOnly } from 'src/utils/date-only';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useId, useMemo, useState, useCallback } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import { academicPermissions } from 'src/constants/academic-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { directoryScope } from 'src/screens/student/records/student-directory-scope';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';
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
  Tooltip,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  DialogActions,
  DialogContent,
  useMediaQuery,
} from '@mui/material';
import {
  useGetStudentDiaryRemarksQuery,
  useGetStudentDiaryStudentsQuery,
  useEditStudentDiaryRemarkMutation,
  useGetStudentDiaryCategoriesQuery,
  useSendStudentDiaryRemarkMutation,
  useCreateStudentDiaryRemarkMutation,
  useWithdrawStudentDiaryRemarkMutation,
  useGetMyStudentDiaryCapabilitiesQuery,
} from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';

import StudentDiaryRemarkDetails, { RemarkStatus } from './StudentDiaryRemarkDetails';

type Editor =
  | { mode: 'create'; student: StudentDiaryStudent }
  | { mode: 'edit' | 'withdraw'; remark: StudentDiaryRemark };

export default function StudentDiaryWorkspace() {
  const drawerTitleId = useId();
  const drawerStudentId = useId();
  const pinHistoryColumns = useMediaQuery('(min-width: 1280px)');
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const capabilitiesQuery = useGetMyStudentDiaryCapabilitiesQuery();
  const canSend =
    capabilitiesQuery.currentData?.canSend === true &&
    hasGrantedPermission(permissions, `${academicPermissions.studentDiary}.Add`);
  const canCreateDraft =
    capabilitiesQuery.currentData?.canCreateDraft === true &&
    hasGrantedPermission(permissions, `${academicPermissions.studentDiary}.Add`);
  const canAdd = canSend || canCreateDraft;
  const canEditOwn =
    capabilitiesQuery.currentData?.canEditOwn === true &&
    hasGrantedPermission(permissions, `${academicPermissions.studentDiary}.Add`);
  const canWithdraw =
    capabilitiesQuery.currentData?.canWithdraw === true &&
    hasGrantedPermission(permissions, `${academicPermissions.studentDiary}.Delete`);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentColumnFilters, setStudentColumnFilters] = useState<IParams['filters']>([]);
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(25);
  const [academicFilterValues, setAcademicFilterValues] = useState<Record<string, string>>({});
  const [student, setStudent] = useState<StudentDiaryStudent | null>(null);
  const [historyRemark, setHistoryRemark] = useState<StudentDiaryRemark | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState('');
  const [formError, setFormError] = useState('');
  const [savingAction, setSavingAction] = useState<'draft' | 'post' | 'save' | 'withdraw' | null>(
    null
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [filter, setFilter] = useState('');

  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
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
  const classFilterOptions = useMemo(() => {
    const standards = (academicOptions?.standards ?? []).filter((standard) =>
      filteredStandardIds.includes(standard.id)
    );
    const candidates = standards.flatMap((standard) => {
      const medium = academicOptions?.mediums.find((item) => item.id === standard.parentId);
      const board = academicOptions?.boards.find((item) => item.id === medium?.parentId);
      const contextLabel = [board?.name, medium?.name].filter(Boolean).join(' / ');
      const divisions = (academicOptions?.divisions ?? []).filter(
        (division) => division.parentId === standard.id
      );
      return divisions.length
        ? divisions.map((division) => ({
            shortLabel: `${standard.name} · ${division.name}`,
            contextLabel,
            value: `${standard.id}::${division.id}`,
          }))
        : [{ shortLabel: standard.name, contextLabel, value: `${standard.id}::` }];
    });
    const labelCounts = candidates.reduce<Record<string, number>>((counts, item) => {
      counts[item.shortLabel] = (counts[item.shortLabel] ?? 0) + 1;
      return counts;
    }, {});
    return candidates.map((item) => ({
      value: item.value,
      label:
        labelCounts[item.shortLabel] > 1 && item.contextLabel
          ? `${item.contextLabel} / ${item.shortLabel}`
          : item.shortLabel,
    }));
  }, [
    academicOptions?.standards,
    academicOptions?.divisions,
    academicOptions?.mediums,
    academicOptions?.boards,
    filteredStandardIds,
  ]);
  const studentNameColumnFilters = studentColumnFilters
    .filter((item) => item.column === 'name')
    .map((item) => String(item.value ?? '').trim())
    .filter(Boolean);
  const selectedClassFilters = studentColumnFilters
    .filter((item) => item.column === 'classLabel')
    .map((item) => String(item.value ?? '').split('::'))
    .filter(([standardId]) => Boolean(standardId));
  const conflictingClassFilters =
    new Set(selectedClassFilters.map(([standardId, divisionId]) => `${standardId}::${divisionId}`))
      .size > 1;
  const selectedClassFilter = selectedClassFilters[0];
  const scopeConflictsWithClassFilter = Boolean(
    selectedClassFilter &&
    ((hasAcademicFilter && !filteredStandardIds.includes(selectedClassFilter[0])) ||
      (academicScope.divisions[0] && selectedClassFilter[1] !== academicScope.divisions[0]))
  );
  const hasImpossibleClassFilter = conflictingClassFilters || scopeConflictsWithClassFilter;
  const effectiveStandardIds = selectedClassFilter
    ? [selectedClassFilter[0]]
    : hasAcademicFilter
      ? filteredStandardIds
      : undefined;
  const effectiveDivisionId = selectedClassFilter?.[1] || academicScope.divisions[0];
  const studentsQuery = useGetStudentDiaryStudentsQuery(
    {
      filter: [studentSearch, ...studentNameColumnFilters].filter(Boolean).join(' ') || undefined,
      standardIds: effectiveStandardIds,
      divisionId: effectiveDivisionId,
      skipCount: (studentPage - 1) * studentPageSize,
      maxResultCount: studentPageSize,
    },
    { skip: hasImpossibleClassFilter }
  );
  const students = useMemo(
    () => studentsQuery.currentData?.items ?? [],
    [studentsQuery.currentData?.items]
  );
  const categoriesQuery = useGetStudentDiaryCategoriesQuery({ includeArchived: false });
  const categories = categoriesQuery.currentData ?? [];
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
  const [sendRemark, sendState] = useSendStudentDiaryRemarkMutation();
  const rows = query.currentData?.items ?? [];
  const openStudentDiary = useCallback((row: IData) => {
    setStudent(row as StudentDiaryStudent);
    setPage(1);
    setFilter('');
  }, []);

  const openEditor = useCallback((nextEditor: Editor) => {
    const { mode } = nextEditor;
    const remark = mode === 'create' ? undefined : nextEditor.remark;
    setEditor(nextEditor);
    setText(mode === 'withdraw' ? '' : (remark?.text ?? ''));
    setTitle(mode === 'withdraw' ? '' : (remark?.title ?? ''));
    setIncidentDate(remark?.incidentDate ?? new Date().toISOString().slice(0, 10));
    setCategoryId(remark?.categoryId ?? '');
    setFormError('');
  }, []);
  const closeEditor = () => {
    if (
      createState.isLoading ||
      editState.isLoading ||
      withdrawState.isLoading ||
      sendState.isLoading
    )
      return;
    setEditor(null);
  };
  const save = async (publishDraft = false, saveAsDraft = false) => {
    if (!text.trim()) {
      setFormError('Enter the remark description.');
      return;
    }
    if (text.trim().length > 2000) {
      setFormError('Remarks can be up to 2,000 characters.');
      return;
    }
    if (editor?.mode !== 'withdraw' && (!title.trim() || !incidentDate || !categoryId)) {
      setFormError('Enter the incident date, category, and title.');
      return;
    }
    if (saveAsDraft && !canCreateDraft) return;
    if (!saveAsDraft && !publishDraft && editor?.mode === 'create' && !canSend) return;
    setFormError('');
    const action = publishDraft
      ? 'post'
      : editor?.mode === 'create'
        ? saveAsDraft
          ? 'draft'
          : 'post'
        : editor?.mode === 'withdraw'
          ? 'withdraw'
          : 'save';
    setSavingAction(action);
    try {
      if (editor?.mode === 'create') {
        const created = await createRemark({
          studentId: editor.student.id,
          text: text.trim(),
          title: title.trim(),
          incidentDate,
          categoryId,
          saveAsDraft,
        }).unwrap();
        if (saveAsDraft && (created.isSent || created.status !== 'Draft')) {
          setFormError(
            'The server did not save this remark as a draft. Refresh the history and check its status before continuing.'
          );
          return;
        }
        shikshaMitraToast.success({
          message: saveAsDraft
            ? 'Remark saved as a draft.'
            : 'Remark posted for the student and linked family accounts.',
        });
      } else if (editor?.mode === 'edit' && editor.remark) {
        const updated = await editRemark({
          id: editor.remark.id,
          text: text.trim(),
          title: title.trim(),
          incidentDate,
          categoryId,
        }).unwrap();
        if (publishDraft && !updated.isSent) {
          await sendRemark({ id: updated.id }).unwrap();
          shikshaMitraToast.success({
            message: 'Remark posted for the student and linked family accounts.',
          });
        } else
          shikshaMitraToast.success({
            message: updated.isSent ? 'Remark updated.' : 'Draft updated.',
          });
      } else if (editor?.mode === 'withdraw' && editor.remark) {
        await withdrawRemark({
          id: editor.remark.id,
          replacementText: text.trim(),
        }).unwrap();
        shikshaMitraToast.success({ message: 'Remark withdrawn and replacement posted.' });
      }
      setEditor(null);
    } catch (error) {
      setFormError(
        error?.data?.error?.message ??
          error?.data?.message ??
          'The remark could not be saved. Please retry.'
      );
    } finally {
      setSavingAction(null);
    }
  };

  const publishDraft = useCallback(
    async (remark: StudentDiaryRemark) => {
      try {
        await sendRemark({ id: remark.id }).unwrap();
        shikshaMitraToast.success({
          message: 'Remark posted for the student and linked family accounts.',
        });
      } catch (error) {
        shikshaMitraToast.error({
          message: error?.data?.error?.message ?? 'The remark could not be posted. Please retry.',
        });
      }
    },
    [sendRemark]
  );

  const studentColumns = useMemo<IColumn[]>(
    () => [
      {
        id: 'name',
        label: 'Student',
        minWidth: 230,
        rowHeader: true,
        filterType: 'string',
        filterOperators: ['contains'],
        render: (_value, row) => (
          <Typography variant="body2" fontWeight={600}>
            {row.name || 'Student'}
          </Typography>
        ),
      },
      {
        id: 'classLabel',
        label: 'Class / Division',
        minWidth: 170,
        filterType: 'enum',
        enumOptions: classFilterOptions,
        filterValue: (_value, row) => `${row.standardId ?? ''}::${row.divisionId ?? ''}`,
        render: (_value, row) =>
          [row.standardName, row.divisionName].filter(Boolean).join(' · ') || '—',
      },
      {
        id: 'actions',
        label: 'Actions',
        minWidth: 110,
        isSort: false,
        isFilter: false,
        excludeFromExport: true,
        render: (_value, row) => (
          <Stack direction="row" spacing={0.5}>
            {canAdd && (
              <Tooltip title="Add remark">
                <IconButton
                  size="small"
                  aria-label={`Add remark for ${row.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    openEditor({ mode: 'create', student: row as StudentDiaryStudent });
                  }}
                >
                  <Iconify icon={GlobalIcons.addIcon} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="View history">
              <IconButton
                size="small"
                aria-label={`View history for ${row.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  openStudentDiary(row);
                }}
              >
                <Iconify icon="solar:eye-bold" />
              </IconButton>
            </Tooltip>
          </Stack>
        ),
      },
    ],
    [openStudentDiary, openEditor, canAdd, classFilterOptions]
  );

  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'text',
        label: 'Remark',
        minWidth: 220,
        rowHeader: true,
        render: (_value, row) => (
          <Stack spacing={0.5} sx={{ maxWidth: 240 }}>
            <TableOverflowText variant="body2" fontWeight={600} lines={2}>
              {row.title?.trim() || 'Legacy remark'}
            </TableOverflowText>
            {row.text?.trim() && row.text.trim() !== row.title?.trim() && (
              <TableOverflowText variant="body2" color="text.secondary" lines={2}>
                {row.text}
              </TableOverflowText>
            )}
          </Stack>
        ),
      },
      {
        id: 'incidentDate',
        label: 'Incident date',
        minWidth: 115,
        render: (_value, row) =>
          row.incidentDate ? formatDateOnly(row.incidentDate, 'DD MMM YYYY') : '—',
      },
      {
        id: 'categoryLabel',
        label: 'Category',
        minWidth: 130,
        cellSx: { overflowWrap: 'anywhere' },
        render: (_value, row) => row.categoryLabel?.trim() || '—',
      },
      {
        id: 'subjectName',
        label: 'Subject',
        minWidth: 117,
        cellSx: { overflowWrap: 'anywhere' },
        render: (_value, row) => row.subjectName?.trim() || (row.subjectId ? '—' : 'Class remark'),
      },
      {
        id: 'creationTime',
        label: 'Created',
        minWidth: 150,
        cellSx: { whiteSpace: 'nowrap' },
        render: (_value, row) => fDateTime(row.creationTime) ?? '—',
      },
      {
        id: 'parentComment',
        label: 'Parent comment',
        minWidth: 175,
        render: (_value, row) =>
          row.parentComment?.trim() ? (
            <Stack spacing={0.5} sx={{ maxWidth: 240 }}>
              <TableOverflowText variant="body2" lines={2}>
                {row.parentComment}
              </TableOverflowText>
              <Typography variant="caption" color="text.secondary">
                {[row.parentCommentByName || 'Parent', fDateTime(row.parentCommentAt)]
                  .filter(Boolean)
                  .join(' · ')}
              </Typography>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No comment
            </Typography>
          ),
      },
      {
        id: 'isAcknowledged',
        label: 'Status',
        minWidth: 124,
        sticky: pinHistoryColumns,
        stickyPosition: 'right',
        render: (_value, row) => <RemarkStatus status={row.status} />,
        exportValue: (_value, row) => row.status ?? 'Legacy',
      },
      {
        id: 'actions',
        label: 'Actions',
        minWidth: 138,
        headerAlign: 'right',
        align: 'right',
        isFilter: false,
        isSort: false,
        excludeFromExport: true,
        sticky: pinHistoryColumns,
        stickyPosition: 'right',
        render: (_v, row) => {
          const remark = row as unknown as StudentDiaryRemark;
          const studentName = row.studentName || 'student';
          const actions: AdaptiveThreeDotsAction[] = [];
          if (row.canEdit && canEditOwn) {
            actions.push({
              id: 'edit-remark',
              label: 'Edit remark',
              ariaLabel: `Edit remark for ${studentName}`,
              icon: GlobalIcons.edit,
              onClick: () => openEditor({ mode: 'edit', remark }),
            });
          }
          if ((row.canPublish || (row.status === 'Draft' && row.canEdit)) && canSend) {
            actions.push({
              id: 'post-remark',
              label: 'Post remark',
              ariaLabel: `Post remark for ${studentName}`,
              tooltip: 'Post to linked student and family apps',
              icon: GlobalIcons.publish,
              disabled: sendState.isLoading,
              onClick: () => publishDraft(remark),
            });
          }
          if (row.canWithdraw && canWithdraw) {
            actions.push({
              id: 'withdraw-remark',
              label: 'Withdraw remark',
              ariaLabel: `Withdraw remark for ${studentName}`,
              icon: GlobalIcons.newversion,
              color: 'warning.main',
              onClick: () => openEditor({ mode: 'withdraw', remark }),
            });
          }
          return (
            <AdaptiveThreeDotsActions
              actions={actions}
              moreLabel={`Actions for ${studentName}`}
              sx={{ justifyContent: 'flex-end' }}
            />
          );
        },
      },
    ],
    [
      openEditor,
      canEditOwn,
      canWithdraw,
      canSend,
      pinHistoryColumns,
      publishDraft,
      sendState.isLoading,
    ]
  );

  const closeStudentDiary = () => setStudent(null);
  const busy =
    createState.isLoading ||
    editState.isLoading ||
    withdrawState.isLoading ||
    sendState.isLoading ||
    savingAction !== null;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: 1,
        minHeight: 0,
        overflow: 'hidden',
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        heading="Student Diary"
        description="Posted remarks appear in the linked student and family apps. Track review and replies here."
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
      <Box
        sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}
      >
        <CustomizableTable
          tableId="student-diary-students-table"
          wrapperProps={{ sx: { height: 1 } }}
          tableContainerProps={{ sx: { height: 1 } }}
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
          noDataText={
            hasImpossibleClassFilter
              ? 'No students match the selected class and division criteria.'
              : 'No students are available within your assigned school scope.'
          }
          serverSidePagination
          serverSideSearch
          serverSideFilter
          isPagination
          isFilter={false}
          showColumns
          showExport={false}
          showFullScreen
          page={studentPage - 1}
          rowsPerPage={studentPageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          paginationDisabled={studentsQuery.isFetching}
          totalCount={studentsQuery.currentData?.totalCount ?? 0}
          onServerPagination={(nextPage, nextSize) => {
            setStudentPage(nextPage);
            setStudentPageSize(nextSize);
          }}
          onServerSearch={(next) => {
            setStudentSearch(next);
            setStudentPage(1);
          }}
          onServerFilter={(nextFilters) => {
            setStudentColumnFilters(nextFilters);
            setStudentPage(1);
          }}
        />
      </Box>
      <Drawer
        anchor="right"
        open={Boolean(student)}
        onClose={closeStudentDiary}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': drawerTitleId,
            'aria-describedby': drawerStudentId,
            sx: { width: { xs: '100%', sm: 'min(1280px, 96vw)' }, maxWidth: '100%' },
          },
        }}
      >
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="flex-start"
            sx={{
              px: { xs: 2, sm: 3 },
              py: 2,
              borderBottom: 1,
              borderColor: 'divider',
              flexShrink: 0,
            }}
          >
            <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" flexWrap="wrap" spacing={1} useFlexGap>
                <Typography id={drawerTitleId} component="h2" variant="h6">
                  Student Diary
                </Typography>
                <InfoTooltipIcon
                  compact
                  label="About Student Diary"
                  title="Review this student's remarks and parent replies. Search matches remark descriptions and parent comments. Times use your device's time zone."
                />
              </Stack>
              <Typography
                id={drawerStudentId}
                variant="body2"
                color="text.secondary"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {[
                  student?.name,
                  student?.admissionNumber,
                  student?.standardName,
                  student?.divisionName,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Typography>
            </Stack>
          </Stack>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
              overflow: 'hidden',
              px: { xs: 2, sm: 3 },
              py: 2,
            }}
          >
            <CustomizableTable
              tableId="student-diary-remarks-table"
              wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
              tableContainerProps={{ sx: { height: 1 } }}
              tableTitle={`Remarks · ${student?.name ?? ''}`}
              data={rows}
              columns={columns}
              getRowAction={(row) => ({
                label: `View remark: ${row.title?.trim() || 'Legacy remark'}`,
                onClick: () => setHistoryRemark(row as StudentDiaryRemark),
              })}
              isLoading={query.isLoading}
              isRefreshing={query.isFetching && !query.isLoading}
              error={query.error}
              onRetry={() => query.refetch()}
              searchTerm={filter}
              searchFieldProps={{
                placeholder: 'Search remarks and comments',
                inputProps: { 'aria-label': 'Search remarks and comments' },
              }}
              exportLabel="Export page"
              noDataText="No remarks have been recorded for this student yet."
              serverSidePagination
              serverSideSearch
              isPagination
              page={page - 1}
              rowsPerPage={pageSize}
              rowsPerPageOptions={[10, 25, 50, 100]}
              paginationDisabled={query.isFetching}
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
      {historyRemark && (
        <StudentDiaryRemarkDetails remark={historyRemark} onClose={() => setHistoryRemark(null)} />
      )}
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
            {editor?.mode !== 'withdraw' && (
              <Alert severity="info">
                {canSend
                  ? `Save draft keeps this remark staff-only. Post remark makes it immediately visible in ${(editor?.mode === 'create' ? editor.student.name : student?.name) || 'this student'}’s linked family and student apps.`
                  : 'You can save a staff-only draft. An employee with publish access can post it later.'}
              </Alert>
            )}
            {editor?.mode === 'withdraw' && (
              <Alert severity="warning">
                The family has already acted on this remark. The original record and its follow-up
                will stay in staff history.
              </Alert>
            )}
            {editor?.mode !== 'withdraw' && (
              <>
                <TextField
                  label="Incident date"
                  type="date"
                  value={incidentDate}
                  onChange={(event) => setIncidentDate(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ max: new Date().toISOString().slice(0, 10), required: true }}
                />
                <TextField
                  select
                  label="Category"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  required
                  disabled={categoriesQuery.isLoading}
                >
                  {categories.map((item) => (
                    <MenuItem value={item.id} key={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </TextField>
                {categoriesQuery.isError && (
                  <Alert
                    severity="error"
                    action={
                      <Button
                        color="inherit"
                        size="small"
                        onClick={() => categoriesQuery.refetch()}
                      >
                        Retry
                      </Button>
                    }
                  >
                    Remark categories could not be loaded. Retry or check the Student Diary API
                    before saving.
                  </Alert>
                )}
                {!categoriesQuery.isLoading &&
                  !categoriesQuery.isError &&
                  categories.length === 0 && (
                    <Alert
                      severity="warning"
                      action={
                        <Button
                          color="inherit"
                          size="small"
                          href="/academic/curriculumSetting/remarkCategories"
                        >
                          Remark Settings
                        </Button>
                      }
                    >
                      No active categories are configured. Open Curriculum → Settings → Remark
                      Settings to add one.
                    </Alert>
                  )}
                <TextField
                  label="Title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  inputProps={{ maxLength: 160 }}
                  required
                />
              </>
            )}
            <TextField
              multiline
              minRows={4}
              maxRows={8}
              label={editor?.mode === 'withdraw' ? 'Replacement remark' : 'Description'}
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
          {canSend && editor?.mode === 'edit' && editor.remark && !editor.remark.isSent && (
            <LoadingButton
              variant="contained"
              onClick={() => save(true)}
              loading={savingAction === 'post'}
              disabled={busy && savingAction !== 'post'}
            >
              {savingAction === 'post' ? 'Posting…' : 'Post remark'}
            </LoadingButton>
          )}
          {editor?.mode === 'create' && canCreateDraft && (
            <LoadingButton
              onClick={() => save(false, true)}
              loading={savingAction === 'draft'}
              disabled={busy && savingAction !== 'draft'}
            >
              {savingAction === 'draft' ? 'Saving draft…' : 'Save draft'}
            </LoadingButton>
          )}
          {(editor?.mode !== 'create' || canSend) && (
            <LoadingButton
              variant="contained"
              color={editor?.mode === 'withdraw' ? 'warning' : 'primary'}
              onClick={() => save()}
              loading={
                savingAction ===
                (editor?.mode === 'create'
                  ? 'post'
                  : editor?.mode === 'withdraw'
                    ? 'withdraw'
                    : 'save')
              }
              disabled={
                busy &&
                savingAction !==
                  (editor?.mode === 'create'
                    ? 'post'
                    : editor?.mode === 'withdraw'
                      ? 'withdraw'
                      : 'save')
              }
            >
              {savingAction === 'post'
                ? 'Posting…'
                : savingAction === 'withdraw'
                  ? 'Withdrawing…'
                  : savingAction === 'save'
                    ? 'Saving changes…'
                    : editor?.mode === 'withdraw'
                      ? 'Withdraw and post replacement'
                      : editor?.mode === 'edit'
                        ? 'Save changes'
                        : editor?.mode === 'create'
                          ? 'Post remark'
                          : 'Save changes'}
            </LoadingButton>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
