import { it, expect, describe } from 'vitest';

import { schoolWiseValidationSchema } from './validationSchema';

const academicYear = { startDate: '2030-04-01', endDate: '2031-03-31' };

describe('announcement form validation', () => {
  it('allows a titled draft to be saved before content, audience, or timing have been entered', async () => {
    await expect(
      schoolWiseValidationSchema(academicYear, 'draft').validate({ title: 'Assembly' })
    ).resolves.toMatchObject({ title: 'Assembly' });
  });

  it('rejects a due time equal to the publish time when scheduling', async () => {
    const publishAt = '2030-04-03T09:00:00+05:30';

    await expect(
      schoolWiseValidationSchema(academicYear, 'schedule').validate({
        title: 'Assembly',
        description: 'Please gather in the hall.',
        type: [{ id: 'circular' }],
        audienceMode: 'CustomGroup',
        audience: [{ kind: 'group', value: 'group', label: 'Class 5' }],
        priorityId: 'normal',
        notification_preferences: ['InApp'],
        startDate: publishAt,
        endDate: publishAt,
      })
    ).rejects.toMatchObject({
      path: 'endDate',
      message: 'Due date and time must be after publish date and time',
    });
  });

  it.each([
    ['startDate', '2030-03-31T23:59:00+05:30'],
    ['startDate', '2031-04-01T00:00:00+05:30'],
    ['endDate', '2030-03-31T23:59:00+05:30'],
    ['endDate', '2031-04-01T00:00:00+05:30'],
  ])('rejects %s outside the active year even for a draft', async (field, value) => {
    await expect(
      schoolWiseValidationSchema(academicYear, 'draft').validate({
        title: 'Assembly',
        [field]: value,
      })
    ).rejects.toMatchObject({ path: field });
  });

  it('uses both inclusive academic-year dates in school time', async () => {
    await expect(
      schoolWiseValidationSchema(academicYear, 'draft').validate({
        title: 'Assembly',
        startDate: '2030-03-31T18:30:00Z',
        endDate: '2031-03-31T18:29:00Z',
      })
    ).resolves.toMatchObject({ title: 'Assembly' });
  });
});
