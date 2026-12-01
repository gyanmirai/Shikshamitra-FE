'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  AssessmentSlot,
  AssessmentSlotInput,
} from 'src/redux/student/admissions/admission-assessment-slots-api';

import { useState } from 'react';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';
import {
  useGetAssessmentSlotsQuery,
  useCreateAssessmentSlotMutation,
  useUpdateAssessmentSlotMutation,
} from 'src/redux/student/admissions/admission-assessment-slots-api';

import { ADMISSION_PAGE_SIZES } from '../admission-page-sizes';
import { useAssessmentPermissions } from './use-assessment-permissions';
import { formatAssessmentSlotTime, assessmentSlotTypeLabels } from './assessment-slot-format';
import { AssessmentSlotEditorDialog, AssessmentSlotDetailsDialog } from './assessment-slot-dialog';

const defaultPageSize = 25;
const columns: IColumn[] = [
  {
    id: 'name',
    label: 'Slot name',
    minWidth: 200,
    isSort: false,
    render: (value) => <TableOverflowText variant="subtitle2">{String(value)}</TableOverflowText>,
  },
  {
    id: 'assessmentType',
    label: 'Assessment type',
    minWidth: 160,
    isSort: false,
    render: (value: AssessmentSlot['assessmentType']) => assessmentSlotTypeLabels[value],
    exportValue: (value) => assessmentSlotTypeLabels[value as AssessmentSlot['assessmentType']] ?? null,
  },
  ...[
    { id: 'startsAt', label: 'Starts at' },
    { id: 'endsAt', label: 'Ends at' },
  ].map(({ id, label }): IColumn => ({
    id,
    label,
    minWidth: 110,
    isSort: false,
    render: (value) => formatAssessmentSlotTime(String(value)),
    exportValue: (value) => formatAssessmentSlotTime(String(value)),
  })),
];

type SlotDialog = { mode: 'create' } | { mode: 'details' | 'edit'; slot: AssessmentSlot };

export default function AdmissionAssessmentSlotsScreen() {
  const { manageSessions: canManage } = useAssessmentPermissions();
  const [dialog, setDialog] = useState<SlotDialog | null>(null);
  const [query, setQuery] = useState({ search: '', page: 0, pageSize: defaultPageSize });
  const slots = useGetAssessmentSlotsQuery({
    search: query.search.trim() || undefined,
    skipCount: query.page * query.pageSize,
    maxResultCount: query.pageSize,
  });
  const [createSlot] = useCreateAssessmentSlotMutation();
  const [updateSlot] = useUpdateAssessmentSlotMutation();
  const closeDialog = () => setDialog(null);
  const updateSearch = (search: string) => setQuery((current) => ({ ...current, search, page: 0 }));

  const saveSlot = async (input: AssessmentSlotInput) => {
    if (!canManage || !dialog) return;
    if (dialog.mode === 'create') {
      await createSlot(input).unwrap();
      shikshaMitraToast.success({ message: 'Assessment slot created.' });
    } else if (dialog.mode === 'edit') {
      await updateSlot({
        id: dialog.slot.id,
        input: { ...input, concurrencyStamp: dialog.slot.concurrencyStamp },
      }).unwrap();
      shikshaMitraToast.success({ message: 'Assessment slot updated.' });
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: 1,
        minHeight: 0,
        minWidth: 0,
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        heading="Assessment Slots"
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          { name: 'Settings', href: studentPaths.enrollment.settings.root },
          { name: 'Assessment Slots' },
        ]}
        action={
          canManage && (
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => setDialog({ mode: 'create' })}
            >
              Create Slot
            </Button>
          )
        }
      />
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <CustomizableTable
          tableId="admissions-assessment-slots"
          tableTitle="Assessment Slots"
          columns={columns}
          data={slots.currentData?.items ?? []}
          getRowAction={(row) => ({
            label: `View Slot ${row.name}`,
            onClick: () => setDialog({ mode: 'details', slot: row as AssessmentSlot }),
          })}
          tableContainerProps={{ sx: { height: 1 } }}
          wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
          isLoading={slots.isFetching && !slots.currentData}
          isRefreshing={slots.isFetching && Boolean(slots.currentData)}
          error={slots.isError ? 'Unable to load assessment slots.' : undefined}
          onRetry={slots.refetch}
          isSearch
          isPagination
          isFilter={false}
          serverSideSearch
          serverSidePagination
          showColumns
          showExport
          showFullScreen
          exportScope="loaded"
          searchTerm={query.search}
          searchFieldProps={{
            placeholder: 'Search slots…',
            inputProps: { 'aria-label': 'Search slots' },
          }}
          totalCount={slots.currentData?.totalCount ?? 0}
          rowsPerPage={query.pageSize}
          defaultRowsPerPage={defaultPageSize}
          page={query.page}
          rowsPerPageOptions={ADMISSION_PAGE_SIZES}
          onServerSearch={updateSearch}
          onClearCriteria={() => updateSearch('')}
          onServerPagination={(page, pageSize) =>
            setQuery((current) => ({ ...current, page: Math.max(0, page - 1), pageSize }))
          }
          noDataText={
            query.search.trim() ? 'No slots match this search.' : 'No assessment slots yet.'
          }
        />
      </Box>
      {dialog?.mode === 'details' && (
        <AssessmentSlotDetailsDialog
          slot={dialog.slot}
          onClose={closeDialog}
          onEdit={canManage ? () => setDialog({ mode: 'edit', slot: dialog.slot }) : undefined}
        />
      )}
      {canManage && (dialog?.mode === 'create' || dialog?.mode === 'edit') && (
        <AssessmentSlotEditorDialog
          key={dialog.mode === 'edit' ? dialog.slot.id : 'create'}
          slot={dialog.mode === 'edit' ? dialog.slot : undefined}
          onClose={closeDialog}
          onSave={saveSlot}
        />
      )}
    </Box>
  );
}
