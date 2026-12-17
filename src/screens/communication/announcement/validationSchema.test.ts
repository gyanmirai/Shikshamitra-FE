import { vi, it, expect, describe } from 'vitest';

import { schoolWiseValidationSchema } from './validationSchema';

const academicYear = { startDate: '2030-04-01', endDate: '2031-03-31' };

describe('announcement form validation', () => {
  const publicationYear = { startDate: '2000-01-01', endDate: '2100-12-31' };
  const validPublication = () => ({
    title: 'Assembly',
    description: 'Please gather in the hall.',
    type: [{ id: 'circular' }],
    audienceMode: 'AutoGroup',
    autoGroup: { roles: ['Students'] },
    priority: 0,
    notification_preferences: ['In-App'],
    startDate: new Date(),
    endDate: new Date(Date.now() + 60_000),
  });

  it('requires the publish fields and reports the missing recipient selection on its own field', async () => {
    await expect(
      schoolWiseValidationSchema(publicationYear, 'schedule').validate(
        { title: 'Assembly', audienceMode: 'AutoGroup', autoGroup: { roles: [] } },
        { abortEarly: false }
      )
    ).rejects.toMatchObject({
      inner: expect.arrayContaining(
        [
          'type',
          'priority',
          'autoGroup.roles',
          'description',
          'startDate',
          'endDate',
          'notification_preferences',
        ].map((path) => expect.objectContaining({ path }))
      ),
    });
  });

  it('allows scheduling a complete announcement for the current minute', async () => {
    await expect(
      schoolWiseValidationSchema(publicationYear, 'schedule').validate(validPublication())
    ).resolves.toMatchObject({ title: 'Assembly' });
  });

  it('allows scheduling a complete announcement for a future time', async () => {
    await expect(
      schoolWiseValidationSchema(publicationYear, 'schedule').validate({
        ...validPublication(),
        startDate: new Date(Date.now() + 60_000),
        endDate: new Date(Date.now() + 120_000),
      })
    ).resolves.toMatchObject({ title: 'Assembly' });
  });
  it('allows a titled draft to be saved before content, audience, or timing have been entered', async () => {
    await expect(
      schoolWiseValidationSchema(academicYear, 'draft').validate({ title: 'Assembly' })
    ).resolves.toMatchObject({ title: 'Assembly' });
  });

  it('rejects a typed date before today in school time', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2030-04-04T19:00:00Z'));
    try {
      await expect(
        schoolWiseValidationSchema(academicYear, 'draft').validate({
          title: 'Assembly',
          startDate: '2030-04-04T23:59:00+05:30',
        })
      ).rejects.toMatchObject({
        path: 'startDate',
        message: 'Select today or a future date',
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects earlier times today and accepts the current publish minute', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2030-04-04T19:07:42Z'));
    try {
      const schema = schoolWiseValidationSchema(academicYear, 'draft');
      await expect(
        schema.validate({
          title: 'Assembly',
          startDate: '2030-04-05T00:36:00+05:30',
        })
      ).rejects.toMatchObject({
        path: 'startDate',
        message: 'Choose the current time or a future time',
      });
      await expect(
        schema.validate({
          title: 'Assembly',
          endDate: '2030-04-05T00:37:00+05:30',
        })
      ).rejects.toMatchObject({ path: 'endDate' });
      await expect(
        schema.validate({
          title: 'Assembly',
          startDate: '2030-04-05T00:37:00+05:30',
          endDate: '2030-04-05T00:38:00+05:30',
        })
      ).resolves.toMatchObject({ title: 'Assembly' });
    } finally {
      vi.useRealTimers();
    }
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
        priority: 0,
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
