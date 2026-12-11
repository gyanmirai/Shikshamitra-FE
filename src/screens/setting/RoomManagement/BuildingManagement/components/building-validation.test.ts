import { it, expect } from 'vitest';

import { buildingValidationSchema, createBuildingValidationSchema } from './validationSchema';

const building = {
  buildingName: 'Main Block',
  totalFloors: 1,
  floors: [{ id: 'floor-a', floorNo: 1, floorName: 'First Floor', totalRoom: 1, roomCount: 2 }],
};

it('rejects a floor capacity below its created room count with recovery guidance', async () => {
  await expect(buildingValidationSchema.validate(building)).rejects.toMatchObject({
    path: 'floors[0].totalRoom',
    message:
      'Cannot set total rooms to 1. First Floor already has 2 rooms. Delete or reassign existing rooms before reducing the total room capacity.',
  });
});

it.each([2, 3])('accepts a capacity of %s when two rooms exist', async (totalRoom) => {
  await expect(
    buildingValidationSchema.validate({
      ...building,
      floors: [{ ...building.floors[0], totalRoom }],
    })
  ).resolves.toBeDefined();
});

it('permits unused capacity to decrease and new floors to use the normal minimum', async () => {
  await expect(
    buildingValidationSchema.validate({
      ...building,
      floors: [{ ...building.floors[0], roomCount: 0 }],
    })
  ).resolves.toBeDefined();
  await expect(
    buildingValidationSchema.validate({
      ...building,
      floors: [{ floorNo: 1, floorName: 'New Floor', totalRoom: 1 }],
    })
  ).resolves.toBeDefined();
});

it('allows existing duplicate floor names while rejecting a rename that adds another duplicate', async () => {
  const savedFloors = [
    { id: 'floor-a', floorNo: 1, floorName: 'Ground Floor', totalRoom: 3, roomCount: 2 },
    { id: 'floor-b', floorNo: 2, floorName: 'GROUND FLOOR', totalRoom: 3, roomCount: 1 },
    { id: 'floor-c', floorNo: 3, floorName: 'First Floor', totalRoom: 3 },
  ];
  const schema = createBuildingValidationSchema(savedFloors);
  await expect(
    schema.validate({ buildingName: 'Main Building', floors: savedFloors })
  ).resolves.toBeDefined();

  await expect(
    schema.validate(
      {
        buildingName: 'Main Building',
        floors: [{ ...savedFloors[2], floorName: ' ground floor ' }, ...savedFloors.slice(0, 2)],
      },
      { abortEarly: false }
    )
  ).rejects.toMatchObject({ inner: [{ path: 'floors[0].floorName' }] });
});
