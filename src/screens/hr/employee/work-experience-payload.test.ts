import dayjs from 'dayjs';
import { it, expect, describe } from 'vitest';

import { buildWorkExperiencePayload } from './work-experience-payload';
import { workExperienceInitialValues } from './employee-form-initial-values';

describe('work experience payload mapping', () => {
  it('does not serialize empty country or state objects', () => {
    const payload = buildWorkExperiencePayload({
      id: 'row-1',
      mediumStageName: 'Shiksha School',
      designation: 'Teacher',
      department: 'Science',
      country: { name: '', isoCode: '' },
      state: { name: 'Gujarat', isoCode: '' },
      city: { name: 'Surat' },
      startDate: dayjs('2023-06-01'),
      endDate: null,
    });

    expect(payload.country).toBeNull();
    expect(payload.state).toBeNull();
    expect(payload.mediumStageName).toBe('Shiksha School');
    expect(payload.startDate).toBe('2023-06-01');
    expect(payload.endDate).toBeNull();
  });

  it('keeps country and state when both name and iso code are present', () => {
    const payload = buildWorkExperiencePayload({
      mediumStageName: 'Shiksha School',
      country: { name: ' India ', isoCode: ' IN ' },
      state: { name: 'Gujarat', isoCode: 'GJ' },
      city: { name: 'Surat' },
    });

    expect(payload.country).toEqual({ name: 'India', isoCode: 'IN' });
    expect(payload.state).toEqual({ name: 'Gujarat', isoCode: 'GJ' });
  });

  it('round-trips the selected work experience dates as calendar dates', () => {
    const experience = { startDate: dayjs('2008-06-01'), endDate: dayjs('2015-04-30') };
    const payload = buildWorkExperiencePayload(experience);
    expect(payload.startDate).toBe('2008-06-01');
    expect(payload.endDate).toBe('2015-04-30');

    const saved = workExperienceInitialValues([
      {
        ...payload,
        id: 'old',
        designation: 'Teacher',
        department: 'Science',
        startDate: '2008-06-01T00:00:00+05:30',
        endDate: '2015-04-30T23:30:00-07:00',
      },
    ]).experiences[0];

    expect(buildWorkExperiencePayload(saved)).toMatchObject({
      startDate: '2008-06-01',
      endDate: '2015-04-30',
    });
  });
});
