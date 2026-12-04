import { expect, it } from 'vitest';

import { formatStudentName } from 'src/utils/format-student-name';

it('omits missing student name parts and keeps the remaining names spaced cleanly', () => {
  expect(formatStudentName('Satish', undefined, null)).toBe('Satish');
});
