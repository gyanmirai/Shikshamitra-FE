import { it, expect, describe } from 'vitest';

import { rubrics } from './rubrics';

describe('appraisal starters', () => {
  it.each(rubrics)('provides a valid weighted rubric for $name', ({ criteria }) => {
    expect(criteria.length).toBeGreaterThan(0);
    expect(criteria.length).toBeLessThanOrEqual(20);
    expect(new Set(criteria.map(({ name }) => name.trim().toLowerCase())).size).toBe(
      criteria.length
    );
    expect(criteria.reduce((sum, item) => sum + item.weight, 0)).toBe(100);
    criteria.forEach(({ name, guidance, weight }) => {
      expect(name.trim()).toBeTruthy();
      expect(name.length).toBeLessThanOrEqual(160);
      expect(guidance.trim()).toBeTruthy();
      expect(guidance.length).toBeLessThanOrEqual(500);
      expect(Number.isInteger(weight) && weight > 0).toBe(true);
    });
  });

  it('offers equivalent Gujarati criteria for each English starter', () => {
    expect(new Set(rubrics.map(({ name }) => name)).size).toBe(rubrics.length);
    const gujarati = /\p{Script=Gujarati}/u;
    const translations = rubrics.filter(({ name }) => gujarati.test(name));
    const originals = rubrics.filter(({ name }) => !gujarati.test(name));
    expect(originals.length).toBeGreaterThanOrEqual(4);
    expect(translations).toHaveLength(originals.length);
    originals.forEach(({ criteria }, index) => {
      const translated = translations[index].criteria;
      expect(translated.map((item) => item.weight)).toEqual(criteria.map((item) => item.weight));
      translated.forEach(({ name, guidance }) => {
        expect(name).toMatch(gujarati);
        expect(guidance).toMatch(gujarati);
      });
    });
  });
});
