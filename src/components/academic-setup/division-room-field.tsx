'use client';

import { Alert, TextField } from '@mui/material';
import { useMemo, useState, useCallback } from 'react';
import {
  useGetRoomByIdQuery,
  useLazyGetRoomsQuery,
} from 'src/redux/InstituteSetup/RoomApi/RoomApi';

import ShakingTextField from '../shaking-text-field';
import { PaginatedSearchSelect } from '../paginated-search-select';
import { useAcademicSetupContext } from './academic-setup-context';
import { getDivisionRoomReference } from './division-room-reference';
import { getDivisionRoomBookingLabels } from './division-room-booking-labels';
import { sortRoomOptions, createRoomOption } from '../room-selection/roomOptions';
import { renderRoomGroup, renderRoomOption } from '../room-selection/room-option-renderers';

import type { RoomOption } from '../room-selection/roomOptions';

const roomPageSize = 25;

export function DivisionRoomField({
  classId,
  divisionId,
  roomId,
  roomNumber,
  strength,
  hasClassShift,
  disabled,
  error,
  onChange,
  onStrengthChange,
  strengthError,
  onStrengthBlur,
}: {
  classId: string | number;
  divisionId?: string;
  roomId?: string | null;
  roomNumber?: string | null;
  strength: number | string;
  hasClassShift: boolean;
  disabled: boolean;
  error?: string;
  onChange: (value: string, capacity?: number) => void;
  onStrengthChange?: (value: string) => void;
  strengthError?: string;
  onStrengthBlur?: () => void;
}) {
  const { boards } = useAcademicSetupContext();
  const bookingLabel = useMemo(
    () => getDivisionRoomBookingLabels(boards, divisionId),
    [boards, divisionId]
  );
  const [selected, setSelected] = useState<RoomOption | null>();
  const [fetchRooms, roomList] = useLazyGetRoomsQuery();
  const savedId = roomId || roomNumber || '';
  const roomReference = getDivisionRoomReference(roomId, roomNumber);
  const {
    currentData: savedRoom,
    isFetching: isFetchingSaved,
    isUninitialized,
    isError,
  } = useGetRoomByIdQuery(roomReference.id, {
    skip: !roomReference.id,
  });
  const isResolvingSavedRoom = Boolean(
    roomReference.id && !roomReference.label && !savedRoom && (isFetchingSaved || isUninitialized)
  );
  const savedLabel = roomReference.label || 'Saved room unavailable';
  // A stable selected-value reference keeps option refreshes from resetting the typed search.
  const savedValue = useMemo<RoomOption | null>(() => {
    if (!savedId || isResolvingSavedRoom) return null;
    if (savedRoom) return createRoomOption(savedRoom);
    return {
      ...createRoomOption({ id: savedId, roomName: savedLabel }),
      label: savedLabel,
    };
  }, [isResolvingSavedRoom, savedId, savedLabel, savedRoom]);

  // The callback uses the current selection to distinguish its display label from typed searches.
  const fetchOptions = useCallback(
    async (query: string, page: number) => {
      if (!hasClassShift) return { data: [], hasMore: false };
      const response = await fetchRooms({
        filter:
          query && query !== (selected === undefined ? savedValue : selected)?.label
            ? query
            : undefined,
        skipCount: (page - 1) * roomPageSize,
        maxResultCount: roomPageSize,
        sorting: 'RoomName asc',
        divisionStandardId: String(classId),
        divisionId,
      }).unwrap();
      const items = response?.items ?? [];
      return {
        data: items.map(createRoomOption),
        hasMore: (page - 1) * roomPageSize + items.length < (response?.totalCount ?? 0),
      };
    },
    [fetchRooms, selected, savedValue, classId, divisionId, hasClassShift]
  );

  const selectedRoom = selected === undefined ? savedValue : selected;
  const canEditStrength = Boolean(
    divisionId &&
    onStrengthChange &&
    (selected === undefined || selectedRoom?.id === savedId || !selectedRoom)
  );
  const exceedsCapacity =
    selectedRoom?.capacity != null && Number(strength) > selectedRoom.capacity;
  const totalRooms = roomList.currentData?.totalCount ?? 0;
  const roomSearchHint =
    !roomList.originalArgs?.filter && totalRooms > roomPageSize
      ? `Type to search all ${totalRooms} rooms.`
      : undefined;
  const roomHelp = [
    roomSearchHint,
    'Divisions can share a room when their class shifts do not overlap.',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      <ShakingTextField error={Boolean(error)}>
        <PaginatedSearchSelect<RoomOption>
          label="Room"
          placeholder={
            isResolvingSavedRoom ? 'Loading saved room…' : 'Search by building, floor, or room'
          }
          fullWidth
          fetchOptions={fetchOptions}
          minChars={0}
          size="small"
          disabled={disabled || !hasClassShift || isResolvingSavedRoom}
          isLoading={roomList.isFetching || (selected === undefined && isFetchingSaved)}
          loadingLabel="Loading rooms"
          value={selectedRoom}
          required={!divisionId}
          error={Boolean(error)}
          getOptionLabel={(option) => option.label}
          getOptionDisabled={(option) => Boolean(option.divisionBookingConflict)}
          disabledItemsFocusable
          groupBy={(option) => option.group}
          filterOptions={sortRoomOptions}
          renderGroup={renderRoomGroup}
          renderOption={(props, option, state) =>
            renderRoomOption(
              props,
              { ...option, divisionBookingConflict: bookingLabel(option) },
              state
            )
          }
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onChange={(_, option) => {
            if (option?.divisionBookingConflict) return;
            setSelected(option);
            onChange(option?.id ?? '', option?.capacity);
          }}
          helperText={
            error ??
            (!hasClassShift
              ? 'Select a shift for the class before assigning a room.'
              : isResolvingSavedRoom
                ? 'Loading saved room…'
                : selected === undefined && isError
                  ? 'Saved room details could not be loaded.'
                  : roomList.isError
                    ? undefined
                    : roomHelp)
          }
        />
      </ShakingTextField>
      <TextField
        fullWidth
        size="small"
        label="Strength"
        type="number"
        name="strength"
        value={strength}
        disabled={disabled}
        onChange={(event) => onStrengthChange?.(event.target.value)}
        onBlur={onStrengthBlur}
        error={Boolean(strengthError)}
        helperText={strengthError}
        slotProps={{ input: { readOnly: !canEditStrength }, inputLabel: { shrink: true } }}
      />
      {exceedsCapacity && (
        <Alert severity="warning">
          Division capacity ({strength}) exceeds room seating capacity ({selectedRoom.capacity}).
        </Alert>
      )}
    </>
  );
}
