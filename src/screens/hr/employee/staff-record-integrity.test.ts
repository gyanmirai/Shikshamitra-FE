import dayjs from 'dayjs';
import { vi, it, expect, describe, afterEach } from 'vitest';

import { familyInformationInitialValues } from './employee-form-initial-values';
import { infoValidations, workExperienceValidationSchema } from './employee-form-validation';
import { buildFamilyInfoRequest, buildProfilePersonalInfoUpdatePayload } from './personal-info-update-payload';

const family = infoValidations[1];
const empty = familyInformationInitialValues();

describe('staff profile storage limits', () => {
  it.each(['country', 'state'])('rejects missing or oversized %s details', (field) => {
    const check = (value: object) => infoValidations[0].validateSyncAt(field, { [field]: value });
    expect(() => check({ name: 'Test' })).toThrow();
    expect(() => check({ name: 'Test', isoCode: '   ' })).toThrow();
    expect(() => check({ name: 'Test', isoCode: 'ABCD' })).toThrow();
    expect(() => check({ name: 'x'.repeat(129), isoCode: 'AB' })).toThrow();
    expect(() => check({ name: 'x'.repeat(128), isoCode: 'ABC' })).not.toThrow();
  });

  it('submits the same trimmed location values that passed validation', () => {
    const country = { name: ' India ', isoCode: ' IN ' };
    const city = { name: ' Pune ' };
    const expected = { country: { name: 'India', isoCode: 'IN' }, city: 'Pune' };
    expect(buildProfilePersonalInfoUpdatePayload({ country, city })).toMatchObject(expected);
    const values = { ...empty, fatherName: 'Alex', fatherCountry: country, fatherCity: city };
    expect(family.isValidSync(values)).toBe(true);
    expect(buildFamilyInfoRequest(values, 'staff').body.fatherDetails).toMatchObject(expected);
  });

  it('limits the city name to the stored length', () => {
    const check = (length: number) =>
      infoValidations[0].validateSyncAt('city', { city: { name: 'x'.repeat(length) } });
    expect(() => check(129)).toThrow();
    expect(() => check(128)).not.toThrow();
  });
});

describe('family replacement', () => {
  it('sends explicit clears for empty rows despite default India', () => {
    expect(family.isValidSync(empty)).toBe(true);
    expect(buildFamilyInfoRequest(empty, 'staff').body).toEqual({
      id: 'staff',
      fatherDetails: null,
      motherDetails: null,
      spouseDetails: null,
    });
  });

  it.each([
    { fatherContactNo: '9876543210', fatherName: '  ' },
    { motherAddress2: 'Street' },
    { spouseOccupation: 'Teacher' },
    { motherState: { name: 'Gujarat', isoCode: 'GJ' } },
    { fatherCountry: { name: 'Japan', isoCode: 'JP' } },
    { spouseCity: { name: 'Pune' } },
    { motherPinCode: '380001' },
    { fatherCountry: { name: 'Japan' } },
    { fatherCountry: { isoCode: 'IN' } },
    { motherState: { isoCode: 'GJ' } },
    { spouseCity: 'Pune' },
    { fatherName: 'Alex', fatherOccupation: 'x'.repeat(257) },
    { motherName: 'x'.repeat(257) },
    { motherName: 'Alex', motherAddress3: 'x'.repeat(513) },
    { spouseName: 'Alex', spouseCity: { name: 'x'.repeat(129) } },
  ])('blocks partial family data %o', (values) => {
    expect(family.isValidSync({ ...empty, ...values })).toBe(false);
  });

  it('preserves named contacts and does not write blank state objects', () => {
    const values = { ...empty, fatherName: '  Alex  ', fatherContactNo: '9876543210' };
    expect(family.isValidSync(values)).toBe(true);
    expect(buildFamilyInfoRequest(values, 'staff').body.fatherDetails).toMatchObject({
      name: 'Alex', mobileNo: '9876543210', state: null,
    });
  });
});

describe('work experience dates at the India day boundary', () => {
  afterEach(() => vi.useRealTimers());
  const row = { mediumStageName: 'School', designation: 'Teacher', startDate: dayjs('2026-01-02') };
  const valid = (change: object) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T18:30:00Z'));
    return workExperienceValidationSchema.isValidSync({ experiences: [{ ...row, ...change }] });
  };

  it('allows clearing, ongoing work and one day appointments', () => {
    expect(workExperienceValidationSchema.isValidSync({ experiences: [] })).toBe(true);
    expect(valid({ endDate: null })).toBe(true);
    expect(valid({ endDate: row.startDate })).toBe(true);
  });
  it.each([
    { designation: ' ' }, { mediumStageName: ' ' }, { startDate: null },
    { startDate: dayjs('2026-01-03') }, { endDate: dayjs('2026-01-03') },
    { endDate: dayjs('2026-01-01') }, { endDate: dayjs('invalid') },
    { mediumStageName: 'x'.repeat(257) }, { designation: 'x'.repeat(257) },
    { department: 'x'.repeat(257) }, { city: { name: 'x'.repeat(129) } },
    { state: { name: 'Gujarat' } }, { country: { isoCode: 'IN' } },
    { country: { name: 'India', isoCode: 'INDA' } },
    { state: { name: 'x'.repeat(129), isoCode: 'GJ' } },
  ])('rejects incomplete, reversed and future entries %o', (change) => {
    expect(valid(change)).toBe(false);
  });
});
