import * as Yup from 'yup';

import { floorRoomLimitMessage } from '../services/floor-room-capacity';

import type { IFloor } from '../types';

export const BUILDING_DESCRIPTION_MAX_LENGTH = 500;
export const BUILDING_DESCRIPTION_LENGTH_ERROR = `Use ${BUILDING_DESCRIPTION_MAX_LENGTH} characters or fewer`;

const normalizedFloorName = (name?: string) => name?.trim().toLowerCase() ?? '';

export const createBuildingValidationSchema = (floors?: IFloor[]) =>
  Yup.object().shape({
    buildingName: Yup.string()
      .trim()
      .required('Building name is required')
      .max(128, 'Use 128 characters or fewer'),
    description: Yup.string().max(
      BUILDING_DESCRIPTION_MAX_LENGTH,
      BUILDING_DESCRIPTION_LENGTH_ERROR
    ),
    floors: Yup.array()
      .min(1, 'Add at least one floor')
      .of(
        Yup.object().shape({
          floorName: Yup.string()
            .trim()
            .required('Floor name is required')
            .max(100, 'Use 100 characters or fewer'),
          totalRoom: Yup.number()
            .typeError('Enter a whole number of rooms')
            .integer('Enter a whole number of rooms')
            .required('Total rooms is required')
            .min(1, 'Floor must have at least 1 room')
            .max(100, 'Floor cannot have more than 100 rooms')
            .test('existing-rooms', function validateRoomUsage(value) {
              const floor = this.parent as IFloor;
              const roomCount =
                floors?.find((item) => item.id === floor.id)?.roomCount ?? floor.roomCount;
              if (value === undefined || roomCount === undefined || value >= roomCount) return true;
              return this.createError({
                message: floorRoomLimitMessage(floor.floorName, value, roomCount),
              });
            }),
        })
      )
      .test('unique-floor-names', function validateUniqueFloorNames(values) {
        const savedNames = new Map(
          floors?.map((floor) => [floor.id, normalizedFloorName(floor.floorName)])
        );
        const names = (values ?? []).map((floor) => {
          const label = floor.floorName?.trim() ?? '';
          const name = label.toLowerCase();
          return { label, name, unchanged: savedNames.get((floor as IFloor).id) === name };
        });
        // Existing matches can include occupied floors. Only flag names introduced by this edit.
        const seen = new Set(names.filter(({ unchanged }) => unchanged).map(({ name }) => name));
        const errors: Yup.ValidationError[] = [];
        names.forEach(({ label, name, unchanged }, index) => {
          if (!name || unchanged) return;
          if (seen.has(name)) {
            errors.push(
              this.createError({
                path: `${this.path}[${index}].floorName`,
                message: `A floor named "${label}" already exists in this building.`,
              })
            );
          }
          seen.add(name);
        });
        return errors.length ? new Yup.ValidationError(errors) : true;
      }),
  });

export const buildingValidationSchema = createBuildingValidationSchema();
