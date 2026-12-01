import { it, expect, describe } from 'vitest';

import { getDirectRegistrationSchema } from './admission-direct-registration-dialog';

describe('direct registration core policy', () => {
  it('requires email for a new registration on a historical offering', async () => {
    await expect(
      getDirectRegistrationSchema().validateAt('guardianEmail', { guardianEmail: '' })
    ).rejects.toThrow(/email is required/i);
  });
  it.each([
    ['applicantFirstName', 'First name is required.'],
    ['guardianFirstName', 'Parent name is required.'],
    ['guardianMobile', 'Parent contact number is required.'],
    ['guardianEmail', 'Parent email is required.'],
    ['parentRelationship', 'Select a relationship to student.'],
  ])('requires %s with label-based copy in v1', async (key, message) => {
    await expect(getDirectRegistrationSchema(1).validateAt(key, { [key]: '' })).rejects.toThrow(
      message
    );
  });
});
