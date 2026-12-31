export interface QuestionPage<T> {
  items: T[];
  currentPage: number;
  pageSize: number;
  totalCount: number;
}

export function nextQuestionPage(page: QuestionPage<unknown>) {
  if (!page.items.length || page.pageSize <= 0) return undefined;
  return page.currentPage * page.pageSize < page.totalCount ? page.currentPage + 1 : undefined;
}

export function mergeQuestionPages<T extends { id: string }>(pages: QuestionPage<T>[]) {
  const unique = new Map<string, T>();
  pages.forEach((page) => {
    page.items.forEach((row) => unique.set(row.id, row));
  });
  return Array.from(unique.values());
}
