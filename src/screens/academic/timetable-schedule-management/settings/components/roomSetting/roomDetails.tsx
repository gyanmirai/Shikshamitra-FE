'use client';

import type { RootState } from 'src/redux/store';
import type { UseBooleanReturn } from 'src/hooks/use-boolean';

import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { useSelector, useDispatch } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import RoomCreationForm from './addRoomForm';

import type { RoomEntry, IRoomCreationFormikValue } from './type';

const tableData = [
  {
    roomNumber: 104,
    buildingName: 'A',
    floor: 2,
    capacity: 50,
  },
  {
    roomNumber: 102,
    buildingName: 'A',
    floor: 2,
    capacity: 50,
  },
  {
    roomNumber: 101,
    buildingName: 'A',
    floor: 2,
    capacity: 50,
  },
];

const RoomDetails = ({ addRoomDialog }: { addRoomDialog: UseBooleanReturn }) => {
  // addRoomDialog state to control the visibility of the addRoomDialog
  // const addRoomDialog = useBoolean();

  // State to store the selected entry for editing
  const [selectedEntry, setSelectedEntry] = useState<RoomEntry | null>(null);

  // State to track whether we are in edit mode
  const [isEdit, setIsEdit] = useState(false);
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const { permissions } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();

  // Permission checks
  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.timetable.settings.weeklyLectures}.Add`
  );
  // State to store all room data entries
  const [roomData, setRoomData] = useState(tableData);

  /**
   * Handles saving room data from the addRoomDialog form
   * @param dataFromaddRoomDialog - Object containing room details (roomNumber, buildingName, floor, capacity)
   * @returns void
   *
   * This method:
   * 1. Checks if the room already exists using room number and building name
   * 2. Prevents duplicate entries when creating new rooms
   * 3. Creates new room entry or updates existing room based on isEdit flag
   * 4. Updates the roomData state with new/modified entry
   * 5. Closes the addRoomDialog after successful operation
   */
  const handleSave = (dataFromaddRoomDialog: IRoomCreationFormikValue) => {
    const { buildingName } = dataFromaddRoomDialog;
    const roomNumber = Number(dataFromaddRoomDialog.roomNumber);
    const floor = Number(dataFromaddRoomDialog.floor);
    const capacity = Number(dataFromaddRoomDialog.capacity);

    if (dataFromaddRoomDialog) {
      const existingEntryIndex = roomData.findIndex(
        (val) => roomNumber === val.roomNumber && buildingName === val.buildingName
      );

      // If the entry already exists and it's not an edit, show duplicate addRoomDialog
      if (existingEntryIndex !== -1 && !isEdit) {
        addRoomDialog.onFalse();
        return;
      }

      const newRoomEntry = {
        roomNumber,
        buildingName,
        floor,
        capacity,
        action: 'View',
      };

      // If it's not an edit, add the new entry; if it's an edit, update the existing entry
      if (!isEdit && existingEntryIndex === -1) {
        setRoomData([...roomData, newRoomEntry]); // Add new room entry
      } else if (isEdit && existingEntryIndex !== -1) {
        const updatedRoomData = roomData.map((room, index) =>
          index === existingEntryIndex ? { ...room, ...newRoomEntry } : room
        );
        setRoomData(updatedRoomData); // Update room data
      }
    }
    addRoomDialog.onFalse();

    shikshaMitraToast.success({ message: 'Room added successfully' });
  };

  const handleClose = (_e: unknown, isSubmit?: boolean) => {
    const resetAfterClose = () => {
      setTimeout(() => {
        setIsEdit(false);
        setSelectedEntry(null);
        dispatch(setIsChanges(false));
      }, 300); // Delay matches dialog exit animation (adjust if needed)
    };

    if (isSubmit || (isChanges && window.confirm('Are you sure you want to leave this page?'))) {
      addRoomDialog.onFalse();
      resetAfterClose();
    } else if (!isChanges) {
      addRoomDialog.onFalse();
      resetAfterClose();
    }
  };

  return (
    <Box>
      {/* <Box display="flex" gap={1} alignItems="center" justifyContent="flex-end" sx={{ mb: 2 }}>
        <Button
          startIcon={<Iconify icon="mdi:plus" />}
          size="small"
          variant="contained"
          onClick={addRoomDialog.onTrue}
          sx={{
            width: '145px',
          }}
        >
          Room
        </Button>
      </Box> */}
      <CustomizableTable
        tableId="time-schedule-management-setting-table"
        noDataText={
          <>
            No Rooms Data Found{' '}
            {canAdd && (
              <Box
                onClick={() => {
                  addRoomDialog.onTrue();
                }}
                color="primary.main"
                fontWeight={600}
                sx={{
                  '&:hover': {
                    cursor: 'pointer',
                    color: 'primary.main',
                    textDecoration: 'underline',
                  },
                }}
              >
                Add Room
              </Box>
            )}
          </>
        }
        columns={[
          { id: 'roomNumber', label: 'Room No.', filterType: 'number' },
          { id: 'buildingName', label: 'Building Name', filterType: 'number' },
          { id: 'floor', label: 'Floor', filterType: 'number' },
          { id: 'capacity', label: 'Capacity', filterType: 'number' },
          {
            id: 'actions',
            label: 'Action',
            align: 'left',
            isSort: false,
            isFilter: false,
            minWidth: '40px',
            sticky: true,
            render(value, row) {
              return (
                <AdaptiveThreeDotsActions
                  actions={
                    canAdd
                      ? [
                          {
                            id: 'edit',
                            label: 'Edit room',
                            icon: 'solar:pen-bold',
                            onClick: () => {
                              setIsEdit(true);
                              setSelectedEntry({
                                roomNumber: row.roomNumber,
                                buildingName: row.buildingName,
                                floor: row.floor,
                                capacity: row.capacity,
                              });
                              addRoomDialog.onTrue();
                            },
                          },
                        ]
                      : []
                  }
                  placement="right-top"
                />
              );
            },
          },
        ]}
        data={roomData}
      />
      <CustomDialog
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">{isEdit ? 'Update Room' : 'Add Room'}</Typography>
            <CustomTooltip
              sx={{ textAlign: 'justify' }}
              arrow
              placement="right"
              title={
                isEdit
                  ? 'You can update the room details including room number, building name, floor and capacity'
                  : 'You can create a new room by specifying room number, building name, floor and capacity'
              }
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
        open={addRoomDialog.value}
        handleClose={() => {
          addRoomDialog.onFalse();
          setTimeout(() => {
            setSelectedEntry(null);
          }, 200); // Adjust delay to match your dialog animation
        }}
        maxWidth="sm"
      >
        <RoomCreationForm
          onSave={handleSave}
          dialogValue={addRoomDialog.value}
          onClose={handleClose}
          data={selectedEntry}
          isEdit={isEdit}
          allData={roomData}
        />
      </CustomDialog>
    </Box>
  );
};

export default RoomDetails;

// eslint-disable-next-line @typescript-eslint/no-shadow
