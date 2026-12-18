import type { IFloor, IBuilding, IBuildingFloorValue, IBuildingFormValues } from '../types';

const maxFloorNumber = 2_147_483_647;
const byFloorNumber = (first: IFloor, second: IFloor) =>
  first.floorNo - second.floorNo || first.id.localeCompare(second.id);

export const createBuildingFloor = (floorNo: number): IBuildingFloorValue => ({
  rowKey: crypto.randomUUID(),
  id: '',
  floorNo,
  floorName: '',
  totalRoom: '',
});

export function plainBuildingDescription(value: string) {
  if (!/^\s*<(?:p|div|h[1-6]|ul|ol|blockquote)(?:\s[^>]*|)>/i.test(value)) return value;
  const parsed = new DOMParser().parseFromString(value, 'text/html');
  parsed.querySelectorAll('script, style, template').forEach((node) => node.remove());
  parsed.querySelectorAll('br').forEach((node) => node.replaceWith('\n'));
  parsed.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6').forEach((node) => {
    node.append('\n');
  });
  return (parsed.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

export const getBuildingInitialValues = (editData?: IBuilding | null): IBuildingFormValues => ({
  buildingName: editData?.buildingName ?? '',
  description: plainBuildingDescription(editData?.description ?? ''),
  floors: editData
    ? [...(editData.floors ?? [])]
        .sort(byFloorNumber)
        .map((floor) => ({ ...floor, rowKey: floor.id }))
    : [createBuildingFloor(1)],
});

function orderedFloorNumbers(floors: IBuildingFloorValue[], savedFloors: Map<string, IFloor>) {
  const savedNumbers = floors
    .flatMap(({ id }) => {
      const saved = savedFloors.get(id);
      return saved ? [saved.floorNo] : [];
    })
    .sort((first, second) => first - second);
  const nextNumber = (savedNumbers.at(-1) ?? 0) + 1;

  // Saved floors may share a number when their IDs already break the tie in the requested order.
  const minimumSteps = floors.map((floor, index) => {
    const before = floors[index - 1];
    return before?.id && floor.id && before.id.localeCompare(floor.id) < 0 ? 0 : 1;
  });
  const bounds = floors.map(({ id }) => {
    const saved = savedFloors.get(id);
    return saved?.roomCount ? saved.floorNo : maxFloorNumber;
  });
  // Reserve enough positions before each occupied floor to keep its saved number.
  for (let index = bounds.length - 2; index >= 0; index -= 1) {
    bounds[index] = Math.min(bounds[index], bounds[index + 1] - minimumSteps[index + 1]);
  }
  let previous = -1;
  return floors.map(({ id }, index) => {
    const saved = savedFloors.get(id);
    const minimum = previous + minimumSteps[index];
    const preferred = savedNumbers[index] ?? nextNumber + index - savedNumbers.length;
    const floorNo = saved?.roomCount
      ? saved.floorNo
      : Math.min(bounds[index], Math.max(preferred, minimum));
    if (floorNo < minimum || floorNo > bounds[index]) {
      throw new RangeError(
        'The saved floor numbers and assigned rooms prevent this order. Change the floor order and try again.'
      );
    }
    previous = floorNo;
    return floorNo;
  });
}

export function buildingPayload(
  values: IBuildingFormValues,
  editData?: IBuilding | null,
  latestFloors = editData?.floors
) {
  const roomCounts = new Map(latestFloors?.map((floor) => [floor.id, floor.roomCount]));
  const savedFloors = new Map(
    editData?.floors.map((floor) => [
      floor.id,
      { ...floor, roomCount: roomCounts.get(floor.id) ?? floor.roomCount },
    ])
  );
  const floorNumbers = orderedFloorNumbers(values.floors, savedFloors);
  const floors = values.floors.map((floor, index) => ({
    id: floor.id,
    floorNo: floorNumbers[index],
    floorName:
      floor.floorName === savedFloors.get(floor.id)?.floorName ? floor.floorName : floor.floorName.trim(),
    totalRoom: Number(floor.totalRoom),
  }));
  const details = {
    buildingName: values.buildingName.trim(),
    description: values.description.trim(),
    totalFloors: floors.length,
  };
  const withoutId = (floor: (typeof floors)[number]) => ({
    floorNo: floor.floorNo,
    floorName: floor.floorName,
    totalRoom: floor.totalRoom,
  });
  return editData
    ? {
        ...details,
        floorsToUpdate: floors.filter((floor) => floor.id),
        floorsToAdd: floors.filter((floor) => !floor.id).map(withoutId),
        floorIdsToDelete: editData.floors
          .filter((floor) => !floors.some((current) => current.id === floor.id))
          .map((floor) => floor.id),
      }
    : { ...details, floors: floors.map(withoutId) };
}
