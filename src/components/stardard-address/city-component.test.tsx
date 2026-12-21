import { it, vi, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import CityComponent, { resolveCityComponentStateCode } from './city-component';
import {
  getCityOptions,
  cityOptionLabel,
  canonicalCityName,
  normalizeCityOptions,
} from './city-catalog';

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

it('provides canonical and alphabetized Gujarat city choices from the location catalog', () => {
  const names = getCityOptions('IN', 'GJ').map((city) => city.name);
  expect(names.filter((name) => /^amod[,.]*$/i.test(name))).toEqual(['Amod']);
  expect(names.filter((name) => /^bagas(a)?ra$/i.test(name))).toEqual(['Bagasara']);
  expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(names.length);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));

  expect(names).toEqual(
    expect.arrayContaining([
      'Jamjodhpur',
      'Jetpur',
      'Jodiya',
      'Paliyad',
      'Mangrol',
      'Dwarka',
      'Ahwa',
      'Bhuj',
      'Rajpipla',
      'Vyara',
      'Ahmedabad',
    ])
  );
  [
    'Bagasra',
    'Jetpur (Navagadh)',
    'Jodia',
    'Jodiya Bandar',
    'Jodhpur',
    'Jodhpur (Ahmedabad)',
    'Mangrol (Junagadh)',
    'Paliyad (Bhavnagar)',
    'Banas Kantha',
    'Sabar Kantha',
    'Panch Mahals',
    'Panchmahal district',
    'The Dangs',
    'Dangs',
    'Dangs (India)',
    'Kachchh',
    'Kutch district',
    'Narmada',
    'Tapi',
    'Devbhumi Dwarka',
    'Gir Somnath',
  ].forEach((name) => expect(names).not.toContain(name));
});

it('deduplicates source rows case-insensitively and prefers the canonical spelling and coordinates', () => {
  const city = { countryCode: 'IN', stateCode: 'GJ', latitude: '21.48', longitude: '70.95' };
  expect(
    normalizeCityOptions(
      [
        { ...city, name: 'Bagasra', latitude: '21.49' },
        { ...city, name: 'Bagasara' },
        { ...city, name: ' BAGASARA, ' },
      ],
      'IN',
      'GJ'
    )
  ).toEqual([{ ...city, name: 'Bagasara' }]);
  expect(canonicalCityName('Bagasra', 'IN', 'RJ')).toBe('Bagasra');
});

it('keeps distinct homonymous towns and labels them separately', () => {
  const names = getCityOptions('IN', 'GJ').map((city) => city.name);
  expect(names).toEqual(
    expect.arrayContaining([
      'Mahuva',
      'Mahuva (Surat)',
      'Mandvi',
      'Mandvi (Surat)',
      'Vaghodia',
      'Vaghodia INA',
    ])
  );
  expect(cityOptionLabel('Mahuva', 'IN', 'GJ')).toBe('Mahuva (Bhavnagar)');
  expect(cityOptionLabel('Mandvi', 'IN', 'GJ')).toBe('Mandvi (Kutch)');
  expect(cityOptionLabel('Vaghodia INA', 'IN', 'GJ')).toBe('Vaghodia (Industrial Notified Area)');
});

it('retains a stored district or legacy spelling until a user chooses a canonical option', () => {
  const onChange = vi.fn();
  const props = {
    countryValue: { name: 'India', isoCode: 'IN' },
    stateValue: { name: 'Gujarat', isoCode: 'GJ' },
    onChange,
  };
  const { rerender } = render(<CityComponent {...props} value={{ name: 'Dangs' }} />);
  const input = screen.getByRole('combobox');
  expect(input).toHaveValue('Dangs');
  expect(onChange).not.toHaveBeenCalled();

  rerender(<CityComponent {...props} value={{ name: 'Bagasra' }} />);
  expect(input).toHaveValue('Bagasra');
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { value: 'Bagas' } });
  expect(screen.getAllByRole('option')).toHaveLength(1);
  fireEvent.click(screen.getByRole('option', { name: 'Bagasara' }));
  expect(onChange).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      name: 'Bagasara',
    }),
    'selectOption',
    expect.anything()
  );
});
