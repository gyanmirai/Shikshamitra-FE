import { it, vi, expect, describe } from 'vitest';
import {
  loadCalendarPages,
  CALENDAR_PAGE_SIZE,
  CALENDAR_MAX_PAGES,
  dedupeCalendarItemsById,
  buildCalendarVisibleRangePayload,
} from 'src/screens/hr/leave-request/leave-calendar.utils';

describe('leave calendar utils', () => {
  it('builds offset-preserving calendar range payload', () => {
    const start = new Date(2026, 3, 1);
    const endExclusive = new Date(2026, 4, 1);

    const payload = buildCalendarVisibleRangePayload(start, endExclusive);

    expect(payload.rangeStart).not.toContain('Z');
    expect(payload.rangeEnd).not.toContain('Z');
    expect(payload.rangeStart).toMatch(/^2026-04-01T00:00:00\.000[+-]\d{2}:\d{2}$/);
    expect(payload.rangeEnd).toMatch(/^2026-04-30T23:59:59\.999[+-]\d{2}:\d{2}$/);
  });

  it('deduplicates calendar items by id while preserving latest occurrence', () => {
    const input = [
      { id: '1', status: 'PENDING' },
      { id: '2', status: 'APPROVED' },
      { id: '1', status: 'REJECTED' },
      { status: 'NO_ID' },
    ];

    const deduped = dedupeCalendarItemsById(input);

    expect(deduped).toEqual([
      { id: '1', status: 'REJECTED' },
      { id: '2', status: 'APPROVED' },
    ]);
  });

  it('stops at the page limit and retains the reported total for the incomplete-results warning', async () => {
    const totalCount = CALENDAR_MAX_PAGES * CALENDAR_PAGE_SIZE + 1;
    const fetchPage = vi.fn(async (page: number) => ({
      totalCount,
      items: Array.from({ length: CALENDAR_PAGE_SIZE }, (_, i) => ({
        id: page * CALENDAR_PAGE_SIZE + i,
      })),
    }));
    const result = await loadCalendarPages(fetchPage, new AbortController().signal);
    expect(fetchPage).toHaveBeenCalledTimes(CALENDAR_MAX_PAGES);
    expect(result?.items).toHaveLength(totalCount - 1);
    expect(result?.totalCount).toBe(totalCount);
  });

  it('does not request another page or return stale data after navigation', async () => {
    const controller = new AbortController();
    const fetchPage = vi.fn(async () => ({
      totalCount: CALENDAR_PAGE_SIZE + 1,
      items: Array.from({ length: CALENDAR_PAGE_SIZE }, (_, id) => ({ id })),
    }));
    const result = loadCalendarPages(fetchPage, controller.signal);
    controller.abort();
    await expect(result).resolves.toBeUndefined();
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
