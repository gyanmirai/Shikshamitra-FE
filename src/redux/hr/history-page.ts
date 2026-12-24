export type HistoryPage<T> = { totalCount: number; items: T[] };
export type HistoryRequest = { owner: string; page: number };
export const historyPageSize = 10;
export const historyPaging = (page: number) => ({
  skipCount: (page - 1) * historyPageSize,
  maxResultCount: historyPageSize,
});
