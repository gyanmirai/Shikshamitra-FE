'use client';

import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useMemo, useState, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  Box,
  Alert,
  Paper,
  Stack,
  Button,
  Dialog,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';
import {
  type StudentDiaryCategory,
  useGetStudentDiaryCategoriesQuery,
  useCreateStudentDiaryCategoryMutation,
  useUpdateStudentDiaryCategoryMutation,
  useGetMyStudentDiaryCapabilitiesQuery,
  useArchiveStudentDiaryCategoryMutation,
} from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';

export default function StudentDiaryRemarkSettings() {
  const capabilitiesQuery = useGetMyStudentDiaryCapabilitiesQuery();
  const canManageCategories = capabilitiesQuery.currentData?.canManageCategories === true;
  const query = useGetStudentDiaryCategoriesQuery({ includeArchived: true });
  const [createCategory, createState] = useCreateStudentDiaryCategoryMutation();
  const [updateCategory, updateState] = useUpdateStudentDiaryCategoryMutation();
  const [archiveCategory] = useArchiveStudentDiaryCategoryMutation();
  const [editor, setEditor] = useState<StudentDiaryCategory | 'new' | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const rows = query.currentData ?? [];

  const archive = useCallback(async (item: StudentDiaryCategory) => {
    try {
      await archiveCategory(item.id).unwrap();
      shikshaMitraToast.success({ message: 'Category archived.' });
    } catch (e) {
      shikshaMitraToast.error({
        message: e?.data?.error?.message ?? 'The category could not be archived.',
      });
    }
  }, [archiveCategory]);

  const columns = useMemo<IColumn[]>(
    () => [
      { id: 'name', label: 'Category', minWidth: 260, rowHeader: true },
      { id: 'sortOrder', label: 'Order', minWidth: 100 },
      {
        id: 'isArchived',
        label: 'Status',
        minWidth: 120,
        render: (value) => (value ? 'Archived' : 'Active'),
      },
      {
        id: 'actions',
        label: 'Actions',
        minWidth: 180,
        isSort: false,
        isFilter: false,
        excludeFromExport: true,
        render: (_value, row) => {
          const category = row as unknown as StudentDiaryCategory;
          const actions: AdaptiveThreeDotsAction[] = [];
          if (canManageCategories && !category.isArchived) {
            actions.push(
              {
                id: 'edit-category',
                label: 'Edit category',
                ariaLabel: `Edit category ${category.name}`,
                icon: GlobalIcons.edit,
                onClick: () => openEditor(category),
              },
              {
                id: 'archive-category',
                label: 'Archive category',
                ariaLabel: `Archive category ${category.name}`,
                icon: GlobalIcons.archive,
                color: 'warning.main',
                onClick: () => archive(category),
              }
            );
          }
          return (
            <AdaptiveThreeDotsActions
              actions={actions}
              moreLabel={`Actions for ${category.name}`}
            />
          );
        },
      },
    ],
    [canManageCategories, archive]
  );

  const openEditor = (item: StudentDiaryCategory | 'new') => {
    setEditor(item);
    setName(item === 'new' ? '' : item.name);
    setError('');
  };
  const save = async () => {
    if (!name.trim()) {
      setError('Enter a category name.');
      return;
    }
    try {
      if (editor === 'new')
        await createCategory({ name: name.trim(), sortOrder: rows.length }).unwrap();
      else if (editor)
        await updateCategory({
          id: editor.id,
          name: name.trim(),
          sortOrder: editor.sortOrder,
        }).unwrap();
      shikshaMitraToast.success({
        message: editor === 'new' ? 'Category added.' : 'Category updated.',
      });
      setEditor(null);
    } catch (e) {
      setError(e?.data?.error?.message ?? 'The category could not be saved.');
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, gap: 1 }}>
      <CustomBreadcrumbs
        heading="Remark Categories"
        description="Manage the categories staff use for Student Diary remarks."
        links={[
          { name: 'Academic', href: '/academic/dashboard' },
          { name: 'Curriculum' },
          { name: 'Remark Categories' },
        ]}
        action={
          canManageCategories ? (
            <Button
              variant="contained"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => openEditor('new')}
            >
              Add category
            </Button>
          ) : undefined
        }
      />
      <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
        <Stack spacing={0.5}>
          <Typography variant="body2" color="text.secondary">
            Used categories are archived so existing student diary history keeps its original label.
          </Typography>
          {!canManageCategories && !capabilitiesQuery.isLoading && (
            <Typography variant="body2" color="text.secondary">
              Category changes are managed by a principal or school administrator.
            </Typography>
          )}
          {capabilitiesQuery.isError && (
            <Alert severity="error">
              Your Student Diary permissions could not be checked. Refresh the page or ask a school
              administrator for help.
            </Alert>
          )}
        </Stack>
      </Paper>
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="student-diary-categories"
          tableTitle="Remark categories"
          data={rows as unknown as IData[]}
          columns={columns}
          isLoading={query.isLoading}
          isRefreshing={query.isFetching && !query.isLoading}
          error={query.error}
          onRetry={() => query.refetch()}
          noDataText="No remark categories have been configured."
          isPagination={false}
        />
      </Box>
      <Dialog
        open={Boolean(editor)}
        onClose={() => !createState.isLoading && !updateState.isLoading && setEditor(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {editor === 'new' ? 'Add remark category' : 'Edit remark category'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              autoFocus
              label="Category name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              inputProps={{ maxLength: 80 }}
              required
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditor(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={save}
            disabled={createState.isLoading || updateState.isLoading}
          >
            {createState.isLoading || updateState.isLoading ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
