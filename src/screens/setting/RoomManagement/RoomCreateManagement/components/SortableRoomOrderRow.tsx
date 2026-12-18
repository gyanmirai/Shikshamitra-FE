import type { ComponentPropsWithoutRef } from 'react';

import { CSS } from '@dnd-kit/utilities';
import { useSortable } from '@dnd-kit/sortable';
import { useForkRef } from '@mui/material/utils';
import { Tooltip, IconButton } from '@mui/material';
import DragIndicator from '@mui/icons-material/DragIndicator';
import { useMemo, forwardRef, useContext, createContext } from 'react';

type SortableRoom = ReturnType<typeof useSortable>;

const RoomDragContext = createContext<
  Pick<SortableRoom, 'attributes' | 'listeners' | 'setActivatorNodeRef' | 'isDragging'> | undefined
>(undefined);

type RowProps = ComponentPropsWithoutRef<'tr'> & { 'data-row-id': string };

export const SortableRoomOrderRow = forwardRef<HTMLTableRowElement, RowProps>(
  ({ children, style, 'data-row-id': id, ...props }, ref) => {
    const {
      attributes,
      listeners,
      setActivatorNodeRef,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id });
    const rowRef = useForkRef(ref, setNodeRef);
    const handle = useMemo(
      () => ({ attributes, listeners, setActivatorNodeRef, isDragging }),
      [attributes, listeners, setActivatorNodeRef, isDragging]
    );

    return (
      <RoomDragContext.Provider value={handle}>
        <tr
          {...props}
          ref={rowRef}
          data-row-id={id}
          data-room-dragging={isDragging || undefined}
          style={{ ...style, transform: CSS.Translate.toString(transform), transition }}
        >
          {children}
        </tr>
      </RoomDragContext.Provider>
    );
  }
);

export function RoomOrderDragHandle({ name }: { name: string }) {
  const drag = useContext(RoomDragContext);
  if (!drag) return null;

  return (
    <Tooltip title="Drag to reorder" disableTouchListener>
      <span>
        <IconButton
          ref={drag.setActivatorNodeRef}
          {...drag.attributes}
          {...drag.listeners}
          aria-label={`Drag ${name} to reorder`}
          disabled={drag.attributes['aria-disabled']}
          size="small"
          sx={{
            touchAction: 'none',
            cursor: drag.isDragging ? 'grabbing' : 'grab',
            '@media (pointer: coarse)': { width: 44, height: 44 },
          }}
        >
          <DragIndicator fontSize="small" />
        </IconButton>
      </span>
    </Tooltip>
  );
}
