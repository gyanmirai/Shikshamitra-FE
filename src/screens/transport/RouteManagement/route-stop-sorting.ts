import type { DragEndEvent } from '@dnd-kit/core';

import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useSensor, useSensors, closestCenter, PointerSensor, KeyboardSensor } from '@dnd-kit/core';

export function useRouteStopSorting(
  ids: readonly string[],
  onMove: (from: number, to: number) => void
) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) onMove(from, to);
  }

  return { sensors, collisionDetection: closestCenter, onDragEnd };
}
