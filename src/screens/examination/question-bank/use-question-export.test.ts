import { it, vi, expect } from 'vitest';

import { collectQuestionRows, questionTableParams } from './use-question-export';

const items = Array.from({ length: 101 }, (_, i) => ({ id: String(i) }));
const page = (p: number) => ({
  currentPage: p,
  totalCount: 101,
  pageSize: 100,
  items: items.slice((p - 1) * 100, p * 100),
});
const identity = (x: { id: string }) => x;
it('preserves search and server sorting options and clears the default order', () => {
  expect(questionTableParams(' test ', [{ column: 'marks', direction: 'desc' }])).toEqual({
    keyword: 'test',
    sortBy: 'marks',
    descending: true,
  });
  expect(questionTableParams(' ', [])).toEqual({
    keyword: undefined,
    sortBy: undefined,
    descending: undefined,
  });
});
it('projects matching rows from every page even when the first has no matches', async () => {
  const load = vi.fn(async (p: number) => page(p));
  expect(
    await collectQuestionRows(load, (x) => (x.id === '100' ? x.id : undefined), vi.fn(), 101)
  ).toEqual(['100']);
  expect(load).toHaveBeenCalledTimes(2);
});
it.each(['overlap', 'missing', 'count', 'failed'])(
  'rejects an incomplete export on %s',
  async (reason) => {
    const load = async (p: number) => {
      if (p === 1) return page(1);
      if (reason === 'failed') throw new Error('Failed');
      return {
        ...page(2),
        totalCount: reason === 'count' ? 102 : 101,
        items: reason === 'overlap' ? [items[0]] : reason === 'missing' ? [] : page(2).items,
      };
    };
    await expect(collectQuestionRows(load, identity, vi.fn(), 101)).rejects.toThrow();
  }
);
it('ends before requesting another page after cancellation or exceeding the output limit', async () => {
  const controller = new AbortController();
  const load = vi.fn(async (p: number) => {
    controller.abort();
    return page(p);
  });
  await expect(
    collectQuestionRows(load, identity, () => controller.signal.throwIfAborted(), 101)
  ).rejects.toThrow();
  expect(load).toHaveBeenCalledTimes(1);
  await expect(collectQuestionRows(async (p) => page(p), identity, vi.fn(), 20)).rejects.toThrow(
    /Too many/
  );
});
