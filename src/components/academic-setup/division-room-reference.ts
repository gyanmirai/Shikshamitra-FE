const roomIdPattern = /^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

export function getDivisionRoomReference(roomId?: string | null, roomNumber?: string | null) {
  const storedRoomNumber = roomNumber?.trim() ?? '';
  const normalizedRoomNumber = storedRoomNumber.replace(/^[{(]|[})]$/g, '');
  const roomNumberIsId = roomIdPattern.test(normalizedRoomNumber);

  return {
    id: roomId || (roomNumberIsId ? normalizedRoomNumber : ''),
    label: !roomNumberIsId && storedRoomNumber !== roomId ? storedRoomNumber : '',
  };
}
