import dayjs from 'dayjs';
import { toDateOnly } from 'src/utils/date-only';

import { api } from '../service';
import { calendarModuleType } from '../tagTypes';
import { usesSeparateClocks } from './event-schedule';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from '../session-cache';

export interface CalendarViewItem {
  id: string;
  title: string;
  calendarItemType: number | string;
  isMeeting?: boolean;
  isRecurring?: boolean;
  recurrenceJson?: string | null;
  color?: string;
  typeName?: string;
  description?: string;
  mode?: string;
  venue?: string;
  startTime?: string;
  endTime?: string;
  audienceCount?: number;
  status?: number;
  startDate: string;
  endDate: string;
}

type CalendarPage = { items: CalendarViewItem[]; totalCount: number };
type CalendarOption = {
  id: string;
  name: string;
  isDefault?: boolean;
  isMeeting?: boolean;
  isActive?: boolean;
  academicYearId?: string;
};
type CalendarOptionRequest =
  | { owner: string; kind: 'event' | 'holiday'; activeOnly?: boolean }
  | { owner: string; kind: 'group'; academicYearId: string };

export const calendarRowId = (item: CalendarViewItem) => {
  const key = `${item.calendarItemType}:${item.id}`;
  return item.isMeeting && item.isRecurring ? `${key}:${toDateOnly(item.startDate)}` : key;
};

function normalizeCalendarDates(item: CalendarViewItem): CalendarViewItem {
  const holiday = item.calendarItemType === 1 || item.calendarItemType === 'Holiday';
  if (!holiday && item.isMeeting === false && !usesSeparateClocks(item.startDate, item.endDate)) {
    // Ordinary date-time pickers submit instants. Convert both parts together before rendering.
    const start = dayjs(item.startDate);
    const end = dayjs(item.endDate);
    return {
      ...item,
      startDate: start.format('YYYY-MM-DD'),
      endDate: end.format('YYYY-MM-DD'),
      startTime: start.format('HH:mm'),
      endTime: end.format('HH:mm'),
    };
  }
  // Meetings and holidays retain their written calendar days in every browser zone.
  if (!holiday && !item.startTime && !item.endTime) return item;
  return {
    ...item,
    startDate: holiday || item.startTime ? toDateOnly(item.startDate) : item.startDate,
    endDate: holiday || item.endTime ? toDateOnly(item.endDate) : item.endDate,
  };
}

export type CalendarRange = { visibleStart: string; visibleEnd: string };

export type CalendarFilters = Partial<CalendarRange> & {
  eventTypeIds?: string[];
  holidayTypeIds?: string[];
  status?: number;
  statuses?: number[];
};

type CalendarRequest = CalendarFilters & { academicYearId: string; owner: string };

const calendarChanged = () => ({
  error: {
    status: 'CUSTOM_ERROR' as const,
    error: 'The calendar changed. Reload it to try again.',
  },
});

const toCalendarViewSearchParams = (params: Record<string, unknown>) => {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;

    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null && item !== '') {
          searchParams.append(key, String(item));
        }
      });
      return;
    }

    searchParams.set(key, String(value));
  });

  return searchParams;
};

export const calendarModuleApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getCalendarOptions: builder.query<CalendarOption[], CalendarOptionRequest>({
      async queryFn(input, { signal }, _options, baseQuery) {
        const { owner, kind } = input;
        const activeOnly = input.kind !== 'group' && Boolean(input.activeOnly);
        const revision = getAuthSessionCacheRevision();
        const items: CalendarOption[] = [];
        const seen = new Set<string>();
        const pageSize = 100;
        let totalCount: number | undefined;
        do {
          const pageParams = { skipCount: items.length, maxResultCount: pageSize };
          const request = {
            url: kind === 'group' ? '/groups' : `/calendar/${kind}-types`,
            expectedSessionOwner: owner,
            params:
              input.kind === 'group'
                ? { ...pageParams, academicYearId: input.academicYearId, includeDetails: false }
                : kind === 'event'
                  ? { ...pageParams, activeOnly }
                  : { activeOnly, pageNumber: items.length / pageSize + 1, pageSize },
          };
          // eslint-disable-next-line no-await-in-loop -- Only advance after verifying the previous page.
          const response = await baseQuery(request);
          if (response.error) return { error: response.error };
          if (signal.aborted || !isAuthSessionOwnerCurrent(revision, owner))
            return calendarChanged();
          const page = response.data as { items: CalendarOption[]; totalCount: number };
          if (!Array.isArray(page?.items) || !Number.isSafeInteger(page.totalCount))
            return calendarChanged();
          totalCount ??= page.totalCount;
          if (
            totalCount !== page.totalCount ||
            page.items.length !== Math.min(pageSize, totalCount - items.length)
          ) {
            return calendarChanged();
          }
          if (
            page.items.some(
              (item) =>
                !item?.id ||
                !item.name ||
                (activeOnly && item.isActive !== true) ||
                (input.kind === 'group' && item.academicYearId !== input.academicYearId)
            )
          ) {
            return calendarChanged();
          }
          page.items.forEach((item) => seen.add(item.id));
          if (seen.size !== items.length + page.items.length) {
            return calendarChanged();
          }
          items.push(
            ...(kind === 'group' ? page.items.map(({ id, name }) => ({ id, name })) : page.items)
          );
        } while (items.length < totalCount);
        return { data: items };
      },
      providesTags: (_data, _error, { kind }) => [
        {
          event: calendarModuleType.eventTypeOptions,
          holiday: calendarModuleType.holidayType,
          group: calendarModuleType.groups,
        }[kind],
      ],
    }),
    getCalendarView: builder.query<CalendarPage, CalendarRequest>({
      async queryFn({ owner, statuses, ...filters }, { signal }, _options, baseQuery) {
        const revision = getAuthSessionCacheRevision();
        const items: CalendarViewItem[] = [];
        const seen = new Set<string>();
        let totalCount: number | undefined;
        const allStatuses = [0, 1, 2].every((value) => statuses?.includes(value));

        do {
          const request = {
            url: '/calendar/view',
            method: 'GET',
            expectedSessionOwner: owner,
            params: toCalendarViewSearchParams({
              ...filters,
              statuses: allStatuses ? undefined : statuses,
              skipCount: items.length,
              maxResultCount: 500,
            }),
          };
          // eslint-disable-next-line no-await-in-loop -- Each offset depends on the previous page size.
          const response = await baseQuery(request);
          if (response.error) return { error: response.error };
          if (signal.aborted || !isAuthSessionOwnerCurrent(revision, owner))
            return calendarChanged();

          // Publish only a complete, consistent result. A failed later page must never look empty.
          const page = response.data as CalendarPage;
          if (!Array.isArray(page?.items) || !Number.isSafeInteger(page.totalCount)) {
            return calendarChanged();
          }
          totalCount ??= page.totalCount;
          if (
            totalCount !== page.totalCount ||
            items.length + page.items.length > totalCount ||
            (items.length < totalCount && !page.items.length)
          ) {
            return calendarChanged();
          }
          page.items.forEach((item) => seen.add(calendarRowId(item)));
          if (seen.size !== items.length + page.items.length) return calendarChanged();
          items.push(...page.items.map(normalizeCalendarDates));
        } while (items.length < totalCount);

        return { data: { items, totalCount } };
      },
      providesTags: [calendarModuleType.events, calendarModuleType.holiday],
    }),
  }),
});

export const { useGetCalendarViewQuery, useGetCalendarOptionsQuery } = calendarModuleApi;
