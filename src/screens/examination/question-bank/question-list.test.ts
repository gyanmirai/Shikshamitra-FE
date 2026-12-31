import { it, expect } from 'vitest';

import { eligibleIds, buildSubjectOptions } from './question-list';

it('preserves elective fallback labels and the assigned subject name', () => {
  expect(
    buildSubjectOptions({
      data: {
        items: [
          {
            id: 'a',
            electiveGroupName: 'Arts',
            subjects: [{ subjectId: '1' }, { subjectId: '2', subjectName: 'Music' }],
          },
          { id: 'b', subjects: [{ subjectId: '3', subject: { name: 'Science' } }] },
        ],
      },
    })
  ).toEqual([
    { value: '1', label: 'Arts 1' },
    { value: '2', label: 'Music' },
    { value: '3', label: 'Science' },
  ]);
  expect(buildSubjectOptions()).toEqual([]);
});

it('restricts bulk review to draft and rejected questions', () => {
  expect(eligibleIds([1, 2, 3, 4, 5].map((status) => ({ id: String(status), status })))).toEqual([
    '1',
    '4',
  ]);
});
