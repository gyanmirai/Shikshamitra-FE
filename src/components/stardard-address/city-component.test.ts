import { it, expect, describe } from 'vitest';

import { getCityOptions, resolveCityComponentStateCode } from './city-component';

describe('CityComponent helpers', () => {
  it('uses the existing state ISO code when present', () => {
    expect(
      resolveCityComponentStateCode(
        { name: 'Gujarat', isoCode: 'GJ' },
        { name: 'India', isoCode: 'IN' }
      )
    ).toBe('GJ');
  });

  it('resolves a missing state ISO code from the selected country and state name', () => {
    expect(
      resolveCityComponentStateCode({ name: 'Gujarat' }, { name: 'India', isoCode: 'IN' })
    ).toBe('GJ');
  });

  it('returns an empty state code when country or state is unresolved', () => {
    expect(resolveCityComponentStateCode({ name: 'Gujarat' }, undefined)).toBe('');
    expect(resolveCityComponentStateCode(undefined, { name: 'India', isoCode: 'IN' })).toBe('');
  });
});

it('provides distinct and alphabetized Gujarati city choices from the location catalog', () => {
  const names = getCityOptions('IN', 'GJ').map((city) => city.name);
  expect(names.filter((name) => /^amod[,.]*$/i.test(name))).toEqual(['Amod']);
  expect(names.filter((name) => /^bagasara$/i.test(name))).toEqual(['Bagasara']);
  expect(names).toContain('Dangs');
  expect(names).not.toContain('Dangs (India)');
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
});
