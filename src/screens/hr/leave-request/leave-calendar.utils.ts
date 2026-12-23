import dayjs from 'dayjs';

export const CALENDAR_PAGE_SIZE = 500;
export const CALENDAR_MAX_PAGES = 40;
export const CALENDAR_RANGE_FORMAT = 'YYYY-MM-DDTHH:mm:ss.SSSZ';

export interface CalendarRangePayload {
  rangeStart: string;
  rangeEnd: string;
}

export interface CalendarEventLike {
  id?: string | number;
}

export function buildCalendarVisibleRangePayload(
  startDate: Date,
  endExclusiveDate: Date
): CalendarRangePayload {
  const start = dayjs(startDate).startOf('day');
  const endInclusive = dayjs(endExclusiveDate).subtract(1, 'day').endOf('day');

  return {
    rangeStart: start.format(CALENDAR_RANGE_FORMAT),
    rangeEnd: endInclusive.format(CALENDAR_RANGE_FORMAT),
  };
}

export function dedupeCalendarItemsById<T extends CalendarEventLike>(items: T[]): T[] {
  const map = items.reduce((acc, item) => {
    if (item?.id != null) {
      acc.set(String(item.id), item);
    }
    return acc;
  }, new Map<string, T>());

  return Array.from(map.values());
}

type CalendarPage<T> = { totalCount: number; items: T[] };

export async function loadCalendarPages<T extends CalendarEventLike>(
  fetchPage: (page: number) => Promise<CalendarPage<T>>,
  signal: AbortSignal
): Promise<CalendarPage<T> | undefined> {
  const allItems: T[] = [];
  let totalCount = 0;
  for (let page = 1; page <= CALENDAR_MAX_PAGES; page += 1) {
    // Each page tells us whether another request is necessary.
    // eslint-disable-next-line no-await-in-loop
    const { totalCount: reportedTotal, items } = await fetchPage(page);
    if (signal.aborted) return undefined;
    totalCount = reportedTotal;
    allItems.push(...items);
    if (allItems.length >= totalCount || items.length < CALENDAR_PAGE_SIZE) break;
  }
  return { items: dedupeCalendarItemsById(allItems), totalCount };
}
