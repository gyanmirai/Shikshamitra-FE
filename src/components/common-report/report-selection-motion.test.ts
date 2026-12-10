import { it, expect } from 'vitest';

import { reportFieldMotion } from './report-selection-motion';

it('does not restart the field entrance animation when a field receives focus', () => {
  const motion = reportFieldMotion['@media (prefers-reduced-motion: no-preference)'];

  expect(motion).toHaveProperty('& > *');
  expect(motion).not.toHaveProperty('& > :focus-within');
});
