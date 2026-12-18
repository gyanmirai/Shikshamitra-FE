import type { IColumn } from 'src/components/customizabaleTable/types';

import { fNumber } from 'src/utils/format-number';
import ThreeDotsActions from 'src/components/three-dots-actions';

import type { IRoom } from '../types';
import type { RoomTableActions } from '../types/room-table';

export function getRoomTableColumns({
  onEdit,
  onDelete,
  floorScoped = false,
  compact = false,
  prioritizeFeatures = false,
}: Omit<RoomTableActions, 'onDelete'> & {
  onDelete?: (room: IRoom) => void;
  floorScoped?: boolean;
  compact?: boolean;
  prioritizeFeatures?: boolean;
}): IColumn[] {
  const textCell = { typography: 'body2', whiteSpace: 'normal', overflowWrap: 'anywhere' } as const;
  const compactRoomNameWidth = prioritizeFeatures ? 136 : 114;
  const features: IColumn = {
    id: 'features',
    isSort: false,
    label: 'Features',
    filterType: 'string',
    width: compact && !prioritizeFeatures ? '24%' : undefined,
    minWidth: prioritizeFeatures ? 112 : compact ? 160 : 220,
    maxWidth: prioritizeFeatures ? 112 : 320,
    cellSx: textCell,
    render: (value: IRoom['features'] | null) =>
      Array.isArray(value) ? value.join(', ') || '-' : value || '-',
  };
  const columns: IColumn[] = [
    {
      id: 'roomName',
      label: 'Room Name/No.',
      filterType: 'string',
      minWidth: compact ? compactRoomNameWidth : 150,
      maxWidth: prioritizeFeatures ? compactRoomNameWidth : undefined,
      cellSx: textCell,
    },
    ...(prioritizeFeatures ? [features] : []),
    {
      id: 'capacity',
      label: 'Capacity',
      filterType: 'number',
      filterStep: 1,
      align: 'right',
      minWidth: compact ? 76 : 100,
      cellSx: { typography: 'body2' },
      render: (value: number | null) => (value == null ? '-' : fNumber(value)),
    },
    {
      id: 'buildingName',
      label: 'Building',
      filterType: 'string',
      minWidth: compact ? 104 : 200,
      maxWidth: 280,
      cellSx: textCell,
      defaultHidden: floorScoped,
    },
    {
      id: 'floorName',
      label: 'Floor',
      filterType: 'string',
      minWidth: compact ? 88 : 140,
      cellSx: textCell,
      defaultHidden: floorScoped,
    },
    {
      id: 'roomTypeName',
      label: 'Room Type',
      filterType: 'string',
      minWidth: compact ? 94 : 130,
      cellSx: textCell,
    },
    {
      id: 'totalBenches',
      label: 'Total Benches',
      filterType: 'number',
      filterStep: 1,
      align: 'right',
      minWidth: compact ? 90 : 140,
      cellSx: { typography: 'body2' },
      render: (value: number | null) => (value == null ? '-' : fNumber(value)),
    },
    ...(!prioritizeFeatures ? [features] : []),
  ];
  if (onEdit || onDelete) {
    columns.push({
      id: 'action',
      label: 'Actions',
      minWidth: compact ? 88 : 100,
      align: 'right',
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      sticky: true,
      stickyPosition: 'right',
      render: (_value, row) => (
        <ThreeDotsActions
          showThreeDots={false}
          placement="right-top"
          showEditIcon={Boolean(onEdit)}
          showDeleteIcon={Boolean(onDelete)}
          editLabel={`Edit room ${row.roomName}`}
          deleteLabel={`Delete room ${row.roomName}`}
          sx={{ justifyContent: 'flex-end' }}
          handleEditClick={() => onEdit?.(row as IRoom)}
          handleDeleteClick={() => onDelete?.(row as IRoom)}
        />
      ),
    });
  }
  return compact
    ? columns.map((column) => ({
        ...column,
        headerSx: { whiteSpace: 'normal' },
      }))
    : columns;
}
