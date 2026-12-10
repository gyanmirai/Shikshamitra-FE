'use client';

import { TextField } from '@mui/material';
import { useMemo, useState, useCallback } from 'react';
import {
  useGetRoomByIdQuery,
  useLazyGetRoomsQuery,
} from 'src/redux/InstituteSetup/RoomApi/RoomApi';

import ShakingTextField from '../shaking-text-field';
import { PaginatedSearchSelect } from '../paginated-search-select';
import { sortRoomOptions, createRoomOption } from '../room-selection/roomOptions';
import { renderRoomGroup, renderRoomOption } from '../room-selection/room-option-renderers';

import type { RoomOption } from '../room-selection/roomOptions';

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
}) {
  const [selected, setSelected] = useState<RoomOption | null>();
  const [fetchRooms, { isFetching }] = useLazyGetRoomsQuery();
  const savedId = roomId || roomNumber || '';
  const isRoomId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(savedId);
  const {
    data: savedRoom,
    isFetching: isFetchingSaved,
    isError,
  } = useGetRoomByIdQuery(savedId, {
    skip: !isRoomId,
  });
  // A stable selected-value reference keeps option refreshes from resetting the typed search.
  const savedValue = useMemo<RoomOption | null>(() => {
    if (!savedId) return null;
    if (savedRoom) return createRoomOption(savedRoom);
    return {
      ...createRoomOption({ id: savedId, roomName: roomNumber || savedId }),
      label: roomNumber || savedId,
    };
  }, [savedId, savedRoom, roomNumber]);

  // The callback uses the current selection to distinguish its display label from typed searches.
  const fetchOptions = useCallback(
    async (query: string, page: number) => {
      if (!hasClassShift) return { data: [], hasMore: false };
      const pageSize = 25;
      const response = await fetchRooms({
        filter:
          query && query !== (selected === undefined ? savedValue : selected)?.label
            ? query
            : undefined,
        skipCount: (page - 1) * pageSize,
        maxResultCount: pageSize,
        sorting: 'RoomName asc',
        divisionStandardId: String(classId),
        divisionId,
      }).unwrap();
      const items = response?.items ?? [];
      return {
        data: items.map(createRoomOption),
        hasMore: (page - 1) * pageSize + items.length < (response?.totalCount ?? 0),
      };
    },
    [fetchRooms, selected, savedValue, classId, divisionId, hasClassShift]
  );

  const selectedRoom = selected === undefined ? savedValue : selected;
  return (
    <>
      <ShakingTextField error={Boolean(error)}>
        <PaginatedSearchSelect<RoomOption>
          label="Room"
          placeholder="Search by building, floor, or room"
          fullWidth
          fetchOptions={fetchOptions}
          minChars={0}
          size="small"
          disabled={disabled || !hasClassShift}
          isLoading={isFetching || isFetchingSaved}
          value={selectedRoom}
          required={!divisionId}
          error={Boolean(error)}
          getOptionLabel={(option) => option.label}
          getOptionDisabled={(option) => Boolean(option.divisionBookingConflict)}
          disabledItemsFocusable
          groupBy={(option) => option.group}
          filterOptions={sortRoomOptions}
          renderGroup={renderRoomGroup}
          renderOption={renderRoomOption}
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
              : isError
                ? 'Saved room details could not be loaded.'
                : undefined)
          }
        />
      </ShakingTextField>
      <TextField
        fullWidth
        size="small"
        label="Strength"
        type="number"
        value={selectedRoom?.capacity ?? strength}
        slotProps={{ input: { readOnly: true }, inputLabel: { shrink: true } }}
      />
    </>
  );
}
