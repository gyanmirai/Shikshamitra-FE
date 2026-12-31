import { it, expect } from 'vitest';

import { getApiItems, getDisplayValues, resolveMultiSelectValues } from './report-selection';

it('keeps all selected ids for requests and shows a single chip', () => {
  const ids = ['a', 'b'];
  const all = ['all', ...ids];
  expect(resolveMultiSelectValues(['all'], [], ids)).toEqual(all);
  expect(resolveMultiSelectValues(['b', 'a'], [], ids)).toEqual(all);
  expect(getDisplayValues(all)).toEqual(['all']);
  expect(resolveMultiSelectValues(['all', 'a'], all, ids)).toEqual(['a']);
  expect(resolveMultiSelectValues(ids, all, ids)).toEqual([]);
  expect(getDisplayValues(['b'])).toEqual(['b']);
});

it('reads the supported report lookup responses in priority order', () => {
  const items = [{ id: 1 }];
  [
    items,
    { data: { items }, items: [] },
    { items },
    { records: items },
    { data: items },
  ].forEach((result) => {
    expect(getApiItems(result)).toEqual(items);
  });
  expect(getApiItems(null)).toEqual([]);
  expect(getApiItems({ data: { items: 'invalid' } })).toEqual([]);
});
