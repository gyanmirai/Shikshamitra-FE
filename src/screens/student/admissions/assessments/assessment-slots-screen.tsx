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
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import { StudentSetupManagerHeader } from 'src/screens/student/setup/embedding';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';
import {
  useGetAssessmentSlotsQuery,
  useCreateAssessmentSlotMutation,
  useUpdateAssessmentSlotMutation,
} from 'src/redux/student/admissions/admission-assessment-slots-api';

import { ADMISSION_PAGE_SIZES } from '../admission-page-sizes';
import { AssessmentSlotEditorDialog } from './assessment-slot-dialog';
import { useAssessmentPermissions } from './use-assessment-permissions';
import { AdmissionSettingsDeleteDialog } from '../admission-settings-delete-dialog';
import {
  formatAssessmentSlotTime,
  assessmentSlotTypeLabels,
  formatAssessmentSlotDuration,
} from './assessment-slot-format';

const defaultPageSize = 25;
const columns: IColumn[] = [
  {
    id: 'name',
    label: 'Slot name',
    minWidth: 200,
    sticky: true,
    stickyPosition: 'left',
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
  {
    id: 'duration',
    label: 'Duration',
    minWidth: 110,
    isSort: false,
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

type SlotDialog = { mode: 'create' } | { mode: 'edit' | 'delete'; slot: AssessmentSlot };

export default function AdmissionAssessmentSlotsScreen() {
  const { manageSessions: canManage, deleteSlots: canDelete } = useAssessmentPermissions();
  const [dialog, setDialog] = useState<SlotDialog | null>(null);
  const [isRefreshingAfterCreate, setIsRefreshingAfterCreate] = useState(false);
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
      setIsRefreshingAfterCreate(true);
      slots.refetch().finally(() => setIsRefreshingAfterCreate(false));
      shikshaMitraToast.success({ message: 'Assessment slot created.' });
    } else if (dialog.mode === 'edit') {
      await updateSlot({
        id: dialog.slot.id,
        input: { ...input, concurrencyStamp: dialog.slot.concurrencyStamp },
      }).unwrap();
      shikshaMitraToast.success({ message: 'Assessment slot updated.' });
    }
  };

  const actionColumn: IColumn = {
    id: 'actions',
    label: 'Actions',
    align: 'left',
    sticky: true,
    stickyPosition: 'right',
    width: 112,
    minWidth: 112,
    isSort: false,
    isFilter: false,
    excludeFromExport: true,
    render: (_, value) => {
      const slot = value as AssessmentSlot;
      return (
        <ThreeDotsActions
          showThreeDots={false}
          showEditIcon={canManage}
          showDeleteIcon={canDelete}
          editLabel={`Edit slot ${slot.name}`}
          editTooltip="Edit slot"
          deleteLabel={`Delete ${slot.name}`}
          deleteTooltip="Delete"
          handleEditClick={() => setDialog({ mode: 'edit', slot })}
          handleDeleteClick={() => setDialog({ mode: 'delete', slot })}
        />
      );
    },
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
      <StudentSetupManagerHeader
        heading="Assessment Slots"
        description="Manage reusable assessment times for future bookings."
        editorOpen={Boolean(dialog)}
        busy={isRefreshingAfterCreate}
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
              disabled={isRefreshingAfterCreate}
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
          columns={canManage || canDelete ? [...columns, actionColumn] : columns}
          data={(slots.currentData?.items ?? []).map((slot) => ({
            ...slot,
            duration: formatAssessmentSlotDuration(slot.startsAt, slot.endsAt),
          }))}
          tableContainerProps={{ sx: { height: 1 } }}
          wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
          isLoading={isRefreshingAfterCreate || (slots.isFetching && !slots.currentData)}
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
      {canManage && (dialog?.mode === 'create' || dialog?.mode === 'edit') && (
        <AssessmentSlotEditorDialog
          key={dialog.mode === 'edit' ? dialog.slot.id : 'create'}
          slot={dialog.mode === 'edit' ? dialog.slot : undefined}
          onClose={closeDialog}
          onSave={saveSlot}
        />
      )}
      {canDelete && dialog?.mode === 'delete' && (
        <AdmissionSettingsDeleteDialog
          target={{ id: dialog.slot.id, kind: 'assessment-slot' }}
          onClose={closeDialog}
          onDeleted={() => {
            if (slots.currentData?.items.length === 1 && query.page > 0) {
              setQuery((current) => ({ ...current, page: current.page - 1 }));
            }
          }}
        />
      )}
    </Box>
  );
}
