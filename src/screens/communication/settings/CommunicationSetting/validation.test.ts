import { it, expect, describe } from 'vitest';

import {
  formatSettingNameInput,
  getCommunicationSettingSchema,
  providerNameSchema,
} from './validation';

describe('Communication setting field validation', () => {
  it('capitalizes word starts and converts an empty description to blank', () => {
    const values = getCommunicationSettingSchema().validateSync({
      name: '  ptm reminder  ',
      description: '   ',
      isActive: true,
    });

    expect(values.name).toBe('Ptm Reminder');
    expect(values.description).toBeNull();
  });

  it.each(['1st reminder', '    ', 'Ab', 'Parent-Meeting', 'A'.repeat(81)])(
    'rejects invalid name %s',
    (name) => {
      expect(() =>
        getCommunicationSettingSchema().validateSync({ name, isActive: true })
      ).toThrow();
    }
  );

  it('filters invalid input without changing the supplied casing inside words', () => {
    expect(formatSettingNameInput('sd SD! शिक्षा 🎓')).toBe('Sd SD शिक्षा ');
    expect(formatSettingNameInput('parent')).toBe('Parent');
  });

  it('preserves an unchanged saved name that predates the new rules', () => {
    const schema = getCommunicationSettingSchema('PT-M');
    expect(schema.validateSync({ name: 'PT-M', isActive: true }).name).toBe('PT-M');
    expect(() => schema.validateSync({ name: 'PT-M?', isActive: true })).toThrow();
  });

  it('validates provider names using their own limit and allows names that start with a number', () => {
    expect(providerNameSchema.validateSync('  2Factor api ')).toBe('2Factor Api');
    expect(() => providerNameSchema.validateSync('SMS@Provider')).toThrow();
    expect(() => providerNameSchema.validateSync('A'.repeat(121))).toThrow();
  });

  it('accepts a supported priority color and rejects unknown colors', () => {
    const schema = getCommunicationSettingSchema();
    expect(schema.validateSync({ name: 'Normal', isActive: true, badgeColor: 'blue' })).toEqual({
      name: 'Normal',
      isActive: true,
      badgeColor: 'blue',
    });
    expect(() =>
      schema.validateSync({
        name: 'Normal',
        isActive: true,
        badgeColor: 'magenta',
      })
    ).toThrow();
  });
});
