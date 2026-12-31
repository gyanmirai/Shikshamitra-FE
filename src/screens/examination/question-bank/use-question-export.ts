import type { IColumn, IParams, TableExportRequest } from 'src/components/customizabaleTable/types';
import type { QuestionPage } from 'src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-pages';

import { useRef, useEffect } from 'react';
import { matchesTableRowFilters } from 'src/components/customizabaleTable/hooks/table-row-filter';
import { useLazyQuestionExportPageQuery } from 'src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-bank-api';

import type { QuestionRow } from './question-list';

export function questionTableParams(search: string, sorts: IParams['sorts']) {
  const [sort] = sorts;
  return {
    keyword: search.trim() || undefined,
    sortBy: sort?.column,
    descending: sort ? sort.direction === 'desc' : undefined,
  };
}

export async function collectQuestionRows<T extends { id: string }, R>(
  load: (page: number) => Promise<QuestionPage<T>>,
  project: (row: T) => R | undefined,
  check: () => void,
  limit: number
) {
  const seen = new Set<string>();
  const result: R[] = [];
  let total: number | undefined;
  let page = 1;
  const changed = 'Questions changed during export. Refresh and try again.';
  do {
    check();
    // eslint-disable-next-line no-await-in-loop -- Validate each page before requesting the next one.
    const response = await load(page);
    check();
    total ??= response.totalCount;
    if (
      total !== response.totalCount ||
      response.currentPage !== page ||
      response.pageSize !== 100 ||
      response.items.length !== Math.min(100, total - seen.size)
    )
      throw new Error(changed);
    response.items.forEach((item) => {
      if (seen.has(item.id)) throw new Error(changed);
      seen.add(item.id);
      const row = project(item);
      if (row !== undefined) result.push(row);
      if (result.length > limit)
        throw new Error('Too many questions for this format. Narrow your filters.');
    });
    page += 1;
  } while (seen.size < total);
  return result;
}

export function useQuestionExport(
  query: Record<string, unknown>,
  columns: IColumn[],
  formatRow: (row: QuestionRow) => QuestionRow
) {
  const [load] = useLazyQuestionExportPageQuery();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), [query]);
  return async ({
    signal,
    format,
    columns: visible,
    filters,
    searchTerm,
    sorts,
  }: TableExportRequest) => {
    const controller = new AbortController();
    active.current = controller;
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort);
    const check = () => {
      signal?.throwIfAborted();
      controller.signal.throwIfAborted();
    };
    try {
      const rows = await collectQuestionRows<QuestionRow, Record<string, unknown>>(
        async (page) => {
          const request = load({ ...query, ...questionTableParams(searchTerm, sorts), page });
          controller.signal.addEventListener('abort', request.abort);
          try {
            return await request.unwrap();
          } finally {
            controller.signal.removeEventListener('abort', request.abort);
          }
        },
        (item) => {
          const row = formatRow(item);
          if (!matchesTableRowFilters(row, filters, columns)) return undefined;
          const { answerKey, markingScheme, explanation, options, ...display } = row;
          return display;
        },
        check,
        format === 'pdf' ? 10000 : 500000
      );
      const { exportTable } = await import('src/components/customizabaleTable/table-export');
      await exportTable({
        format,
        rows,
        columns: visible,
        tableTitle: 'Questions',
        columnVisibility: Object.fromEntries(visible.map(({ id }) => [id, true])),
        beforeDownload: check,
        excelWorkerSignal: controller.signal,
      });
    } finally {
      signal?.removeEventListener('abort', abort);
      if (active.current === controller) active.current = null;
    }
  };
}
