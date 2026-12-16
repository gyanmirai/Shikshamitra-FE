'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { Add } from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button } from '@mui/material';
import { useBoolean } from 'src/hooks/use-boolean';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { instituteSetupPaths, roomManagementActions } from 'src/constants/institute-setup';
import { InstituteFieldFormattingPopover } from 'src/components/institute-field-formatting/institute-field-formatting-popover';

import RoomTable from './components/roomTable';
import RoomForm from './components/AddRoomForm';
import { useRoomDeletion } from './hooks/use-room-deletion';

import type { IRoom } from './types';

export default function RoomCreateManagement() {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canWrite = hasGrantedPermission(permissions, roomManagementActions.add);
  const canDelete = hasGrantedPermission(permissions, roomManagementActions.delete);
  const form = useBoolean();
  const deletion = useRoomDeletion();
  const [selectedRoom, setSelectedRoom] = useState<IRoom | null>(null);
  const [arrangingRooms, setArrangingRooms] = useState(false);
  const handleClose = () => {
    form.onFalse();
    setSelectedRoom(null);
  };
  const editRoom = (room: IRoom) => {
    setSelectedRoom(room);
    form.onTrue();
  };
  return (
    <Box
      sx={{
        height: 1,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <CustomBreadcrumbs
        heading="Rooms"
        description="Floors appear in the order set in Buildings. Open a floor to manage its rooms."
        links={[
          { name: 'Institute Setup', href: instituteSetupPaths.academicSetup },
          { name: 'Rooms & Buildings', href: instituteSetupPaths.roomsManagement.building },
          { name: 'Rooms' },
        ]}
        action={
          canWrite && (
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              <InstituteFieldFormattingPopover scope="rooms" />
              <Button
                variant="contained"
                onClick={form.onTrue}
                disabled={arrangingRooms}
                startIcon={<Add />}
                size="small"
                sx={{
                  width: '130px',
                }}
              >
                Add room
              </Button>
            </Stack>
          )
        }
      />
      {canWrite && form.value && (
        <RoomForm open={form} onClose={handleClose} editData={selectedRoom} />
      )}
      <RoomTable
        onArrangingChange={setArrangingRooms}
        onDelete={canDelete ? deletion.requestDelete : undefined}
        onEdit={canWrite ? editRoom : undefined}
      />
      <ConfirmDialog
        open={canDelete && Boolean(deletion.selection)}
        disableBackdropClick
        onClose={deletion.close}
        title="Delete Room?"
        content={
          <>
            Are you sure you want to delete room{' '}
            <strong>{deletion.selection?.room.roomName}</strong>?
          </>
        }
        action={
          <LoadingButton
            loading={deletion.isLoading}
            variant="contained"
            color="error"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            onClick={deletion.remove}
          >
            Delete room
          </LoadingButton>
        }
      />
    </Box>
  );
}
