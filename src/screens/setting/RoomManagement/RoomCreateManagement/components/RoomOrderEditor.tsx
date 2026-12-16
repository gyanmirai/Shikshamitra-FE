import type { Modifier, UniqueIdentifier } from '@dnd-kit/core';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import DragIndicator from '@mui/icons-material/DragIndicator';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { MAX_ROOMS_PER_FLOOR } from 'src/redux/InstituteSetup/RoomApi/room-contracts';
import {
  useGetRoomsQuery,
  useReorderFloorRoomsMutation,
} from 'src/redux/InstituteSetup/RoomApi/RoomApi';
import {
  Box,
  Stack,
  Alert,
  Button,
  Tooltip,
  IconButton,
  Typography,
  useMediaQuery,
} from '@mui/material';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  useSensor,
  useSensors,
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
} from '@dnd-kit/core';

import { getRoomTableColumns } from './roomTableColumns';
import { RoomOrderDragHandle, SortableRoomOrderRow } from './SortableRoomOrderRow';

import type { IRoom } from '../types';

type Props = {
  buildingId: string;
  floorId: string;
  onClose: () => void;
  onSaved: () => void;
};

type Draft = { initial: IRoom[]; rooms: IRoom[] };

const restrictToVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export default function RoomOrderEditor({ buildingId, floorId, onClose, onSaved }: Props) {
  const query = useGetRoomsQuery(
    {
      buildingId,
      floorId,
      useFloorRoomOrder: true,
      maxResultCount: MAX_ROOMS_PER_FLOOR,
      skipCount: 0,
    },
    { refetchOnMountOrArgChange: true }
  );
  const [saveOrder, saving] = useReorderFloorRoomsMutation();
  const [draft, setDraft] = useState<Draft>();
  const [announcement, setAnnouncement] = useState('');
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const rooms = draft?.rooms ?? query.currentData?.items ?? [];
  const incomplete = Boolean(
    query.currentData && query.currentData.totalCount !== query.currentData.items.length
  );
  const canMove =
    Boolean(draft || (query.isSuccess && !query.isFetching && !incomplete)) && !saving.isLoading;
  const changed = draft?.rooms.some((room, index) => room.id !== draft.initial[index].id);
  const roomIndex = (id: UniqueIdentifier) => rooms.findIndex((room) => room.id === id);
  const roomName = (id: UniqueIdentifier) => rooms[roomIndex(id)]?.roomName ?? 'Room';

  const move = (from: number, to: number, announce: boolean) => {
    if (!canMove || from < 0 || to < 0 || to >= rooms.length || from === to) return;
    setDraft({ initial: draft?.initial ?? rooms, rooms: arrayMove(rooms, from, to) });
    if (announce) {
      setAnnouncement(`${rooms[from].roomName} moved to position ${to + 1} of ${rooms.length}.`);
    }
  };

  const submit = async () => {
    if (!draft || !changed || saving.isLoading || activeId !== null) return;
    try {
      await saveOrder({
        buildingId,
        floorId,
        roomIds: draft.rooms.map((room) => room.id),
        expectedRoomIds: draft.initial.map((room) => room.id),
      }).unwrap();
      shikshaMitraToast.success({ message: 'Room order saved.' });
      onSaved();
    } catch {
      // The mutation error is shown in the editor so the draft can be retried or canceled.
    }
  };

  const columns: IColumn[] = [
    {
      id: 'move',
      label: 'Move',
      width: 64,
      sticky: true,
      stickyPosition: 'left',
      isSort: false,
      isFilter: false,
      render: (_, row) => <RoomOrderDragHandle name={row.roomName} />,
    },
    ...getRoomTableColumns({ floorScoped: true })
      .filter((column) => !column.defaultHidden)
      .map((column) => ({ ...column, isSort: false, isFilter: false })),
    {
      id: 'order',
      label: 'Order',
      minWidth: 96,
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      render: (_, row) => {
        const index = roomIndex(row.id);
        return (
          <Stack direction="row">
            {([-1, 1] as const).map((step) => {
              const label = `Move ${row.roomName} ${step < 0 ? 'up' : 'down'}`;
              const unavailable =
                !canMove || activeId !== null || index + step < 0 || index + step >= rooms.length;
              return (
                <Tooltip title={label} key={step}>
                  <IconButton
                    size="small"
                    aria-label={label}
                    aria-disabled={unavailable}
                    sx={{ '&[aria-disabled="true"]': { color: 'action.disabled' } }}
                    onClick={() => {
                      if (!unavailable) move(index, index + step, true);
                    }}
                  >
                    {step < 0 ? (
                      <ArrowUpward fontSize="small" />
                    ) : (
                      <ArrowDownward fontSize="small" />
                    )}
                  </IconButton>
                </Tooltip>
              );
            })}
          </Stack>
        );
      },
    },
  ];

  return (
    <Stack sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <Stack
        direction="row"
        useFlexGap
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        sx={{ px: 2, py: 1, flexShrink: 0 }}
      >
        <Box>
          <Typography variant="subtitle2">Arrange Rooms</Typography>
          <Typography variant="body2" color="text.secondary">
            Drag a room by its handle or use the up and down buttons.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            size="small"
            color="inherit"
            disabled={saving.isLoading || activeId !== null}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            loading={saving.isLoading}
            disabled={!changed || activeId !== null}
            onClick={submit}
          >
            Save order
          </Button>
        </Stack>
      </Stack>
      {saving.isError && (
        <Alert severity="error">
          {parseApiProblemDetail(saving.error).detail ||
            'Room order could not be saved. Try again.'}
        </Alert>
      )}
      {incomplete && !draft && (
        <Alert severity="warning">The complete floor could not be loaded for arranging.</Alert>
      )}
      <Box
        role="status"
        sx={{
          width: 1,
          height: 1,
          position: 'absolute',
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        }}
      >
        {announcement}
      </Box>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Press Space or Enter on the drag handle. Use the up and down arrow keys to move the room. Press Space or Enter to drop, or Escape to cancel.',
          },
          announcements: {
            onDragStart: ({ active }) => `${roomName(active.id)} picked up.`,
            onDragOver: ({ active, over }) =>
              over
                ? `${roomName(active.id)} is at position ${roomIndex(over.id) + 1} of ${rooms.length}.`
                : undefined,
            onDragEnd: ({ active, over }) =>
              over
                ? `${roomName(active.id)} dropped at position ${roomIndex(over.id) + 1}.`
                : `${roomName(active.id)} was not moved.`,
            onDragCancel: ({ active }) => `${roomName(active.id)} was not moved.`,
          },
        }}
        onDragStart={({ active }) => {
          setDraft((current) => current ?? { initial: rooms, rooms });
          setActiveId(active.id);
        }}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={({ active, over }) => {
          if (over) move(roomIndex(active.id), roomIndex(over.id), false);
          setActiveId(null);
        }}
      >
        <SortableContext
          items={rooms.map((room) => room.id)}
          strategy={verticalListSortingStrategy}
          disabled={!canMove || rooms.length < 2}
        >
          <CustomizableTable
            variant="embedded"
            tableId="room-floor-order-table"
            tableTitle="Room order"
            tableContainerProps={{ sx: { height: 1 } }}
            columns={columns}
            data={rooms}
            getRowKey={(row) => row.id}
            isLoading={query.isFetching && !draft}
            error={draft ? undefined : query.error}
            onRetry={query.refetch}
            showToolbar={false}
            isPagination={false}
            isShowedDense={false}
            rowProps={() => ({
              component: SortableRoomOrderRow,
              sx: {
                '&[data-room-dragging] > td': { bgcolor: 'action.selected' },
                '@media (prefers-reduced-motion: reduce)': { transition: 'none !important' },
              },
            })}
          />
        </SortableContext>
        <DragOverlay adjustScale={false} dropAnimation={reducedMotion ? null : undefined}>
          {activeId !== null && (
            <Stack
              direction="row"
              alignItems="center"
              gap={1}
              aria-hidden="true"
              sx={{
                width: 'fit-content',
                maxWidth: 1,
                px: 1.5,
                py: 1,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: 'background.paper',
                boxShadow: 4,
              }}
            >
              <DragIndicator fontSize="small" />
              <Typography variant="subtitle2">{roomName(activeId)}</Typography>
            </Stack>
          )}
        </DragOverlay>
      </DndContext>
    </Stack>
  );
}
