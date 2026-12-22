import * as Yup from 'yup';

export const requiredLocationSchema = (label: string) =>
  Yup.object({
    name: Yup.string().trim().required(`${label} is required.`).max(128, `${label} must be at most 128 characters.`),
    isoCode: Yup.string().trim().required(`${label} code is required.`).max(3, `${label} code must be at most 3 characters.`),
  })
    .nullable()
    .required(`${label} is required.`);

export const optionalLocationSchema = (label: string) =>
  Yup.mixed<{ name: string; isoCode: string }>()
    .nullable()
    .test('complete-optional-location', `${label} must include name and code.`, function validate(value) {
      if (value == null) return true;
      if (typeof value !== 'object') return false;
      const name = value.name?.trim();
      const isoCode = value.isoCode?.trim();
      if (!name && !isoCode) return true;
      if (!name || !isoCode) return false;
      if (name.length > 128) {
        return this.createError({ message: `${label} must be at most 128 characters.` });
      }
      if (isoCode.length > 3) {
        return this.createError({ message: `${label} code must be at most 3 characters.` });
      }
      return true;
    });

export const optionalCitySchema = Yup.mixed<{ name?: string }>()
  .nullable()
  .test('city-name', 'City must be at most 128 characters.', (value) =>
    value == null || (typeof value === 'object' && (value.name?.trim().length ?? 0) <= 128)
  );
