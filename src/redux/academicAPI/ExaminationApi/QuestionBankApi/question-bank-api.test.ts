import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

import { questionBankApi } from './question-bank-api';

const { requests } = vi.hoisted(() => ({ requests: [] as Record<string, unknown>[] }));

vi.mock('../../academicApi', async () => {
  const { createApi } = await import('@reduxjs/toolkit/query/react');
  return {
    academicApi: createApi({
      baseQuery: async ({ params }: { params: Record<string, unknown> }) => {
        requests.push(params);
        return {
          data: {
            currentPage: params.page,
            pageSize: 100,
            totalCount: 101,
            items: [{ id: String(params.page) }],
          },
        };
      },
      endpoints: () => ({}),
    }),
  };
});

it('keeps filters on page two and starts a separate cache for a new academic year', async () => {
  const api = questionBankApi;
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const args = { academicYearId: 'year-one', subjectId: 'math', chapterId: '' };
  const query = api.endpoints.questionPages;
  try {
    await store.dispatch(query.initiate(args)).unwrap();
    const next = await store.dispatch(query.initiate(args, { direction: 'forward' })).unwrap();
    expect(next.pages.map((page) => page.currentPage)).toEqual([1, 2]);
    const changed = await store
      .dispatch(query.initiate({ ...args, academicYearId: 'year-two' }))
      .unwrap();
    expect(changed.pages).toHaveLength(1);
    expect(requests).toEqual([
      { academicYearId: 'year-one', subjectId: 'math', page: 1, pageSize: 100 },
      { academicYearId: 'year-one', subjectId: 'math', page: 2, pageSize: 100 },
      { academicYearId: 'year-two', subjectId: 'math', page: 1, pageSize: 100 },
    ]);
  } finally {
    store.dispatch(api.util.resetApiState());
  }
});
