import { it, expect } from 'vitest';

import { nextQuestionPage, mergeQuestionPages } from './question-pages';

const first = { items: [{ id: 'a' }, { id: 'b' }], currentPage: 1, pageSize: 2, totalCount: 3 };

it('uses the effective server page size and stops on the final or empty page', () => {
  expect(nextQuestionPage(first)).toBe(2);
  expect(nextQuestionPage({ ...first, currentPage: 2 })).toBeUndefined();
  expect(nextQuestionPage({ ...first, totalCount: 2 })).toBeUndefined();
  expect(nextQuestionPage({ ...first, items: [] })).toBeUndefined();
});

it('preserves order and deduplicates a question crossing a page boundary', () => {
  const second = { ...first, currentPage: 2, items: [{ id: 'b' }, { id: 'c' }] };
  expect(mergeQuestionPages([first, second]).map((item) => item.id)).toEqual(['a', 'b', 'c']);
  expect(mergeQuestionPages([])).toEqual([]);
});
