import * as Yup from 'yup';

import type { IZoneArea } from './type';

const comparableName = (name: string) =>
  name
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\s\p{Pd}]+/gu, ' ');

export const zoneValidationSchema = (rows: IZoneArea[], editedId?: string) =>
  Yup.object().shape({
    zoneName: Yup.string()
      .trim()
      .required('Enter a zone or area name.')
      .test('min-length', 'Enter at least 2 characters.', (value) =>
        value ? value.replace(/\s/g, '').length >= 2 : false
      )
      .test('max-length', 'Enter no more than 50 characters, excluding spaces.', (value) =>
        value ? value.replace(/\s/g, '').length <= 50 : true
      )
      .matches(/^[\p{L}\p{M}\p{N}\p{Pd} .(),&'’\/]+$/u, {
        excludeEmptyString: true,
        message: 'Enter a valid zone or area name.',
      })
      .test(
        'unique-name',
        'A zone or area with this name already exists.',
        (value) =>
          !value ||
          !rows.some(
            (row) =>
              row.id !== editedId &&
              comparableName(row.name ?? row.zoneName ?? '') === comparableName(value)
          )
      ),
    description: Yup.string().max(500, 'Enter no more than 500 characters.'),
  });
