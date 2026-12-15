import type { Board } from 'src/types/school';

import type { RoomOption } from '../room-selection/roomOptions';

export function getDivisionRoomBookingLabels(
  boards?: readonly Board[],
  excludedDivisionId?: string
) {
  const labels = new Map<string, string | null>();
  const classes = (boards ?? [])
    .flatMap((board) => board.educationMediums ?? [])
    .flatMap((medium) => medium.educationMediumStages ?? [])
    .flatMap((stage) => stage.standards ?? []);

  classes.forEach((standard) => {
    const shiftName = standard.shift?.shiftName ?? 'a class without a shift';
    (standard.divisions ?? []).forEach((division) => {
      if (!division.roomId || division.id === excludedDivisionId) return;

      // Only expand a message the API has already authorized for this room and booking.
      const message = `Room already booked for ${division.name} in ${shiftName}`;
      const key = `${division.roomId.toLowerCase()}:${message}`;
      const detail = `Room already booked for ${standard.name}, Division ${division.name} in ${shiftName}`;
      labels.set(key, labels.has(key) ? null : detail);
    });
  });

  return (option: RoomOption): string | undefined => {
    const message = option.divisionBookingConflict;
    if (!message) return undefined;
    return labels.get(`${option.id.toLowerCase()}:${message}`) ?? message;
  };
}
