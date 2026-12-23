'use client';

import type { CalendarRange } from 'src/redux/calendar/calendarApi';

import dayjs from 'dayjs';
import { useTheme } from '@mui/material/styles';
import React, { useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import CommonCalender from 'src/components/calender';
import { calendarRowId } from 'src/redux/calendar/calendarApi';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Chip, Stack, Paper, Button, Typography } from '@mui/material';
import { useGetEventTypeOptionsQuery } from 'src/redux/calendar/events/eventTypeApi';
import { useGetHolidayTypeQuery } from 'src/redux/communication/holiday/holidayDataApi';

import { toCalendarEvent } from './calendar-event';
import { useCalendarView } from '../use-calendar-view';
import CalendarViewDialog from './Components/ViewDialog';
import FilterControls from './Components/FilterControls';
import { CalendarLoadError } from '../calendar-load-error';

import type { Filters } from './Components/FilterControls';

const CalendarView = ({ embedded = false }: { embedded?: boolean }) => {
  const theme = useTheme();
  const { data: eventTypeData } = useGetEventTypeOptionsQuery({});
  const { data: holidayTypeData } = useGetHolidayTypeQuery({});
  const eventTypeOptions = useMemo(
    () => ['ALL', ...((eventTypeData?.items || []).map((item: any) => item.id) as string[])],
    [eventTypeData?.items]
  );
  const holidayTypeOptions = useMemo(
    () => ['ALL', ...((holidayTypeData?.items || []).map((item: any) => item.id) as string[])],
    [holidayTypeData?.items]
  );
  const typeLabelById = useMemo(() => {
    const labels: Record<string, string> = { ALL: 'ALL' };
    (eventTypeData?.items || []).forEach((item: any) => {
      labels[item.id] = item.name;
    });
    (holidayTypeData?.items || []).forEach((item: any) => {
      labels[item.id] = item.name;
    });
    return labels;
  }, [eventTypeData?.items, holidayTypeData?.items]);
  const [filters, setFilters] = useState<Filters>({
    eventType: ['ALL'],
    holidayType: ['ALL'],
    status: ['ALL'],
  });
  const [selection, setSelection] = useState<{ id: string; requestId?: string } | null>(null);
  const [range, setRange] = useState<CalendarRange | null>(null);
  const selectedStatuses = filters.status.filter((item) => item !== 'ALL');
  const selectedEventTypeIds = filters.eventType.filter((item) => item !== 'ALL');
  const selectedHolidayTypeIds = filters.holidayType.filter((item) => item !== 'ALL');
  const statusMap: Record<string, number> = { Upcoming: 0, Active: 1, Completed: 2 };
  const selectedStatusValues = selectedStatuses
    .map((status) => statusMap[status])
    .filter((status): status is number => status !== undefined);
  const { currentData, requestId, isFetching, isUninitialized, isError, refetch } = useCalendarView(
    range && {
      ...range,
      eventTypeIds: selectedEventTypeIds.length ? selectedEventTypeIds : undefined,
      holidayTypeIds: selectedHolidayTypeIds.length ? selectedHolidayTypeIds : undefined,
      status: selectedStatusValues.length === 1 ? selectedStatusValues[0] : undefined,
      statuses: selectedStatusValues.length > 1 ? selectedStatusValues : undefined,
    }
  );
  const calendarViewData = isError || isUninitialized ? undefined : currentData;

  const calendarData = useMemo(
    () => calendarViewData?.items.map((item) => toCalendarEvent(item, theme.palette)) ?? [],
    [calendarViewData?.items, theme.palette]
  );

  const currentDateClick =
    !isFetching && selection && selection.requestId === requestId
      ? (calendarViewData?.items.find((item) => calendarRowId(item) === selection.id) ?? null)
      : null;

  const handleApply = (currentFilters: Filters) => {
    setSelection(null);
    setFilters(currentFilters);
  };

  const isAllSelected = (arr: string[]) => arr.includes('ALL');

  const handleRemoveFilter = (type: keyof Filters, value: string) => {
    setSelection(null);
    setFilters((prevFilters) => {
      const current = prevFilters[type];
      if (isAllSelected(current)) return prevFilters;
      const next = current.filter((item) => item !== value);
      return { ...prevFilters, [type]: next.length ? next : ['ALL'] };
    });
  };

  const hasActiveFilters = Object.values(filters).some(
    (filterArray) => filterArray.length > 0 && !isAllSelected(filterArray)
  );

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', pb: 2 }}>
      {embedded ? (
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          School calendar · Events and holidays visible to you
        </Typography>
      ) : (
        <CustomBreadcrumbs
          heading="Calendar View"
          links={[{ name: 'Calendar' }, { name: 'Calendar View' }]}
        />
      )}

      <Paper
        sx={{
          mb: 3,
          p: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          boxShadow: theme.customShadows?.z1 || 'none',
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
          gap={1}
        >
          <Box sx={{ flexGrow: 1 }}>
            <FilterControls
              filters={filters}
              onChange={handleApply}
              eventTypeOptions={eventTypeOptions}
              holidayTypeOptions={holidayTypeOptions}
              getOptionLabel={(value) => typeLabelById[value] || value}
            />
          </Box>
        </Stack>

        {hasActiveFilters && (
          <Box
            sx={{
              display: 'flex',
              gap: 1.5,
              flexWrap: 'wrap',
              alignItems: 'center',
              mt: 1,
              pt: 2,
              borderTop: `1px dashed ${theme.palette.divider}`,
            }}
          >
            <Typography variant="subtitle2" sx={{ color: 'text.secondary', mr: 1 }}>
              Active Filters:
            </Typography>

            {filters.eventType.length > 0 && !isAllSelected(filters.eventType) && (
              <FilterGroupBlock
                title="Events"
                color="primary"
                items={filters.eventType}
                onDelete={(v) => handleRemoveFilter('eventType', v)}
                chipColor="primary"
                labelByValue={typeLabelById}
              />
            )}
            {filters.holidayType.length > 0 && !isAllSelected(filters.holidayType) && (
              <FilterGroupBlock
                title="Holidays"
                color="error"
                items={filters.holidayType}
                onDelete={(v) => handleRemoveFilter('holidayType', v)}
                chipColor="error"
                labelByValue={typeLabelById}
              />
            )}
            {filters.status.length > 0 && !isAllSelected(filters.status) && (
              <FilterGroupBlock
                title="Status"
                color="info"
                items={filters.status}
                onDelete={(v) => handleRemoveFilter('status', v)}
                chipColor="info"
              />
            )}

            <Button
              size="small"
              color="error"
              startIcon={
                <Iconify icon="solar:trash-bin-trash-bold" sx={{ width: '16px', height: '16px' }} />
              }
              onClick={() =>
                handleApply({ eventType: ['ALL'], holidayType: ['ALL'], status: ['ALL'] })
              }
              sx={{ ml: 'auto' }}
            >
              Clear All
            </Button>
          </Box>
        )}
      </Paper>

      {isError && <CalendarLoadError onRetry={refetch} />}
      {!isFetching && !isError && calendarViewData?.totalCount === 0 && (
        <Typography role="status" color="text.secondary" sx={{ mb: 2 }}>
          {hasActiveFilters
            ? 'No events or holidays match these filters.'
            : 'No events or holidays are scheduled for these dates.'}
        </Typography>
      )}
      <CommonCalender
        data={calendarData}
        editable={false}
        droppable={false}
        selectable={false}
        isLoading={isUninitialized || isFetching}
        loadingVariant="skeleton"
        showCalendarToolbar
        initialView="timeGridWeek"
        datesSet={({ start, end }) => {
          // Retain each local offset separately for weeks that cross a daylight saving change.
          const visibleStart = dayjs(start).format('YYYY-MM-DDTHH:mm:ssZ');
          const visibleEnd = dayjs(end).format('YYYY-MM-DDTHH:mm:ssZ');
          setRange((prior) =>
            prior?.visibleStart === visibleStart && prior.visibleEnd === visibleEnd
              ? prior
              : { visibleStart, visibleEnd }
          );
        }}
        onDateClick={(e) => {
          setSelection({ id: e.event.id, requestId });
        }}
        showCalendarFilter={false}
        containerProps={{
          sx: {
            flexGrow: 1,
            '--Paper-shadow': 'var(--shadows-0)',
            height: '100%',
            display: isError ? 'none' : 'flex',
            flexDirection: 'column',
            minHeight: '0',
          },
        }}
        canReset={hasActiveFilters}
        nowIndicator
      />

      <CalendarViewDialog
        open={Boolean(currentDateClick)}
        onClose={() => setSelection(null)}
        data={currentDateClick}
      />
    </Box>
  );
};

export default CalendarView;

interface FilterGroupBlockProps {
  title: string;
  items: string[];
  onDelete: (value: string) => void;
  color: 'primary' | 'error' | 'info' | 'success' | 'warning' | 'secondary';
  chipColor?: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  labelByValue?: Record<string, string>;
}

const FilterGroupBlock = ({
  title,
  items,
  onDelete,
  color,
  chipColor = 'primary',
  labelByValue = {},
}: FilterGroupBlockProps) => {
  const theme = useTheme();
  if (!items.length) return null;
  return (
    <Box
      sx={{
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 1,
        px: 1,
        py: 0.5,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
      }}
    >
      <Box
        sx={{
          fontSize: 12,
          fontWeight: 600,
          color: 'text.secondary',
          // textTransform: 'uppercase',
        }}
      >
        {title}:
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
        {items.map((item) => (
          <Chip
            key={`${title}-${item}`}
            label={labelByValue[item] || item}
            onDelete={() => onDelete(item)}
            color={chipColor}
            variant="soft" // 'soft' is usually good for modern look
            size="small"
            sx={{ height: 24 }} // make them compact
          />
        ))}
      </Box>
    </Box>
  );
};
