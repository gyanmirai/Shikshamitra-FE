'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { useState } from 'react';
import { Add } from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { Box, Stack, Button } from '@mui/material';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import { schoolShiftActions } from 'src/constants/institute-setup';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  useGetShiftsQuery,
  useDeleteShiftMutation,
} from 'src/redux/shiftManagement/shift-management-api';
import { InstituteFieldFormattingPopover } from 'src/components/institute-field-formatting/institute-field-formatting-popover';

import { ShiftFormDialog } from './ShiftFormDialog';
import { ShiftDeleteDialog } from './ShiftDeleteDialog';

import type { ShiftRecord } from './use-shift-form';

const ShiftManageMentScreen = () => {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdd = hasGrantedPermission(permissions, schoolShiftActions.add);
  const canEdit = hasGrantedPermission(permissions, schoolShiftActions.edit);
  const canDelete = hasGrantedPermission(permissions, schoolShiftActions.delete);
  const open = useBoolean();
  const confirm = useBoolean(false);
  const [editData, setEditData] = useState<ShiftRecord | null>(null);
  const closeShiftForm = () => {
    setEditData(null);
    open.onFalse();
  };
  const { currentData, isFetching, isError, error, refetch } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetShiftsQuery,
    options: { refetchOnMountOrArgChange: false },
    popupConfig: { error: false },
  });
  const [deleteShift, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteShiftMutation,
  });
  const columns: IColumn[] = [
    { label: 'Name', id: 'shiftName' },
    { label: 'Start Time', id: 'startTime' },
    { label: 'End Time', id: 'endTime' },
  ];
  if (canEdit || canDelete) {
    columns.push({
      label: 'Action',
      id: 'action',
      isFilter: false,
      render: (_value, row) => (
        <ThreeDotsActions
          showDeleteIcon={canDelete}
          showEditIcon={canEdit}
          handleEditClick={() => {
            setEditData(row as ShiftRecord);
            open.onTrue();
          }}
          handleDeleteClick={() => {
            setEditData(row as ShiftRecord);
            confirm.onTrue();
          }}
          showThreeDots={false}
        />
      ),
    });
  }

  return (
    <Box height="100%" display="flex" flexDirection="column">
      <ShiftDeleteDialog
        open={canDelete && confirm.value}
        name={editData?.shiftName}
        busy={isDeleteLoading}
        onClose={() => {
          setEditData(null);
          confirm.onFalse();
        }}
        onDelete={async () => {
          await deleteShift(editData?.id || '').unwrap();
          shikshaMitraToast.success({ message: 'Shift deleted successfully.' });
          confirm.onFalse();
          setEditData(null);
        }}
      />
      <CustomBreadcrumbs
        heading="School Shifts"
        description="Create and manage named shifts with start and end times for the school's daily schedule."
        links={[{ name: 'Institute Setup' }, { name: 'School Shifts' }]}
        action={
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <InstituteFieldFormattingPopover scope="shifts" />
            {canAdd && (
              <Button startIcon={<Add />} size="small" variant="contained" onClick={open.onTrue}>
                Shift
              </Button>
            )}
          </Stack>
        }
      />
      <CustomizableTable
        noDataText={
          <>
            No shifts have been added yet.{' '}
            {canAdd && (
              <Button size="small" onClick={open.onTrue}>
                Add Shift
              </Button>
            )}
          </>
        }
        tableId="shift-management"
        clientSideSortMode="single"
        isLoading={isFetching && !currentData}
        error={isError ? error : undefined}
        onRetry={refetch}
        columns={columns}
        data={currentData?.items ?? []}
      />
      {open.value && (editData ? canEdit : canAdd) && (
        <ShiftFormDialog onClose={closeShiftForm} editData={editData} />
      )}
    </Box>
  );
};

export default ShiftManageMentScreen;
