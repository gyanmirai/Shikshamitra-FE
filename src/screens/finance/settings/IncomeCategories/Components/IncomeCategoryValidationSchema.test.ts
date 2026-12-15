import { expect, it } from 'vitest';
import { incomeCategoryValidationSchema } from './IncomeCategoryValidationSchema';

it('rejects case and whitespace variants of a loaded income category', async () => {
  const schema = incomeCategoryValidationSchema(new Set(['tuition fees']));
  await expect(schema.validate({ name: ' tuition  FEES ' })).rejects.toThrow(
    'This income category name already exists'
  );
  await expect(schema.validate({ name: 'Transport fees' })).resolves.toMatchObject({
    name: 'Transport fees',
  });
});
