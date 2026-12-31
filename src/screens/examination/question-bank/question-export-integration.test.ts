import { it, vi, expect } from 'vitest';
import { renderHook } from '@testing-library/react';

import { questionRowFormatter } from './question-list';
import { useQuestionExport } from './use-question-export';

const { load, download } = vi.hoisted(() => ({ load: vi.fn(), download: vi.fn() }));
vi.mock('src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-bank-api', () => ({
  useLazyQuestionExportPageQuery: () => [load],
}));
vi.mock('src/components/customizabaleTable/table-export', () => ({ exportTable: download }));

const columns = [{ id: 'subjectName', label: 'Subject' }];
const format = questionRowFormatter([], [{ value: 'subject', label: 'Physics' }], []);
const request = {
  format: 'csv' as const,
  columns,
  filters: [],
  searchTerm: 'force',
  sorts: [{ column: 'marks', direction: 'desc' as const }],
};

it('exports visible labels from both pages with the same scope and excludes answer data', async () => {
  load.mockImplementation(({ page }: { page: number }) => ({
    abort: vi.fn(),
    unwrap: async () => ({
      currentPage: page,
      totalCount: 101,
      pageSize: 100,
      items: Array.from({ length: page === 1 ? 100 : 1 }, (_, index) => ({
        id: String((page - 1) * 100 + index),
        subjectId: 'subject',
        answerKey: 'private',
        options: [],
        explanation: 'private',
        markingScheme: 'private',
      })),
    }),
  }));
  const query = { academicYearId: 'year', standardId: 'class' };
  const { result } = renderHook(() => useQuestionExport(query, columns, format));
  await result.current(request);
  expect(load.mock.calls.map(([params]) => params)).toEqual(
    [1, 2].map((page) => ({ ...query, page, keyword: 'force', sortBy: 'marks', descending: true }))
  );
  expect(download).toHaveBeenCalledOnce();
  const [{ rows }] = download.mock.calls[0];
  expect(rows).toHaveLength(101);
  expect(rows[100]).toMatchObject({ id: '100', subjectName: 'Physics' });
  expect(JSON.stringify(rows)).not.toContain('private');
});

it('cancels the pending download when the academic year changes', async () => {
  download.mockClear();
  const abort = vi.fn();
  let complete!: () => void;
  load.mockReturnValue({
    abort,
    unwrap: () =>
      new Promise((resolve) => {
        complete = () => resolve({ currentPage: 1, totalCount: 0, pageSize: 100, items: [] });
      }),
  });
  const { result, rerender } = renderHook((query) => useQuestionExport(query, columns, format), {
    initialProps: { academicYearId: 'first' },
  });
  const pending = result.current(request);
  rerender({ academicYearId: 'second' });
  complete();
  await expect(pending).rejects.toThrow();
  expect(abort).toHaveBeenCalledOnce();
  expect(download).not.toHaveBeenCalled();
});
