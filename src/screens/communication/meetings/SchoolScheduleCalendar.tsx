'use client';

import type { LabelColor } from 'src/components/label';
import type { ICalendarView } from 'src/types/calendar';
import type { DatesSetArg, EventContentArg, EventInput } from '@fullcalendar/core';
import type { CommunicationAcademicScope } from 'src/redux/communication/communicationTypes';
import type {
  ScheduleCalendarItem,
  ScheduleState,
} from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { alpha, useTheme } from '@mui/material/styles';
import { Box, Alert, Button, Tooltip, Typography } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import CommonCalender from 'src/components/calender';
import { useResponsive } from 'src/hooks/use-responsive';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useGetSchoolScheduleCalendarQuery } from 'src/redux/communication/schoolScheduleApi';

import { ANNOUNCEMENT_TIME_ZONE } from '../announcement/announcementDateTime';
import {
  CommunicationCreateButton,
  CommunicationStatusTabs,
} from '../components/CommunicationListControls';
import { scheduleError, formatScheduleDate } from './SchoolScheduleForm';
import { scheduleStatusColors } from './schedulePresentation';
import { scheduleActions } from './scheduleActions';
import {
  calendarEventDates,
  calendarOccurrenceId,
  calendarVisibleRange,
  isCalendarResponse,
} from './scheduleCalendarModel';

import type { ScheduleActionHandler } from './scheduleActions';

type CalendarStatus = ScheduleState | 'All';

const calendarStatuses = ['All', ...Object.keys(scheduleStatusColors)] as CalendarStatus[];
const emptyRecords: ScheduleCalendarItem[] = [];

export type ScheduleCalendarNavigation = { date: string; view: ICalendarView };

type Props = {
  academicYearId?: string;
  initialDate?: string;
  navigation?: ScheduleCalendarNavigation;
  onNavigation: (navigation: ScheduleCalendarNavigation) => void;
  scope: CommunicationAcademicScope;
  status: CalendarStatus;
  onStatusChange: (status: CalendarStatus) => void;
  onClearFilters: () => void;
  canManage: boolean;
  onCreate: () => void;
  onOpen: (id: string, occurrenceKey?: string) => void;
  onRecordAction: ScheduleActionHandler;
  loadingPhotoId?: string;
};

function calendarEventLabel(item: ScheduleCalendarItem) {
  const date = item.allDay
    ? dayjs(item.date.start).tz(item.timeZone).format('D MMM YYYY')
    : formatScheduleDate(item.date.start, ANNOUNCEMENT_TIME_ZONE);
  return `View ${item.title} (${item.kind}, ${item.state}, ${date})`;
}

export default function SchoolScheduleCalendar({
  academicYearId,
  initialDate,
  navigation,
  onNavigation,
  scope,
  status,
  onStatusChange,
  onClearFilters,
  canManage,
  onCreate,
  onOpen,
  onRecordAction,
  loadingPhotoId,
}: Props) {
  const theme = useTheme();
  const smUp = useResponsive('up', 'sm');
  const [initialNavigation] = useState<ScheduleCalendarNavigation>(() => ({
    date:
      navigation?.date ?? initialDate ?? dayjs().tz(ANNOUNCEMENT_TIME_ZONE).format('YYYY-MM-DD'),
    view: navigation?.view ?? (smUp ? 'dayGridMonth' : 'listWeek'),
  }));
  const [range, setRange] = useState<{ from: string; to: string }>();
  const calendar = useGetSchoolScheduleCalendarQuery(
    academicYearId && range ? { academicYearId, ...range, scope, status: 'All' } : skipToken,
    {
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: 30_000,
      skipPollingIfUnfocused: true,
    }
  );
  const invalidResponse = useMemo(
    () => calendar.currentData !== undefined && !isCalendarResponse(calendar.currentData),
    [calendar.currentData]
  );
  const records = invalidResponse ? emptyRecords : (calendar.currentData ?? emptyRecords);
  const loading = Boolean(academicYearId) && (!range || calendar.isFetching);
  const filtered = status !== 'All' || Object.values(scope).some(Boolean);
  const counts = records.reduce<Partial<Record<CalendarStatus, number>>>(
    (result, item) => {
      result[item.state] = (result[item.state] ?? 0) + 1;
      return result;
    },
    { All: records.length }
  );

  // FullCalendar receives stable normalized event objects and occurrence identities for each range.
  const events = useMemo<EventInput[]>(
    () =>
      records
        .filter((item) => status === 'All' || item.state === status)
        .map((item) => {
          const semanticColor: LabelColor = scheduleStatusColors[item.state];
          const color =
            semanticColor === 'default'
              ? theme.palette.grey[500]
              : theme.palette[semanticColor].main;
          return {
            id: calendarOccurrenceId(item),
            title: item.title,
            ...calendarEventDates(item),
            allDay: item.allDay,
            backgroundColor: alpha(color, 0.12),
            borderColor: color,
            textColor: (theme.vars?.palette ?? theme.palette).text.primary,
            extendedProps: { item },
          };
        }),
    [records, status, theme]
  );

  const datesSet = (arg: DatesSetArg) => {
    const next = calendarVisibleRange(arg.startStr, arg.endStr);
    setRange((previous) =>
      previous?.from === next.from && previous?.to === next.to ? previous : next
    );
    onNavigation({
      date: dayjs(arg.view.calendar.getDate()).format('YYYY-MM-DD'),
      view: arg.view.type as ICalendarView,
    });
  };

  const renderEvent = (arg: EventContentArg) => {
    const item = arg.event.extendedProps.item as ScheduleCalendarItem;
    const actions = scheduleActions(item, onRecordAction, loadingPhotoId, item.date.key);
    const agenda = arg.view.type === 'listWeek';
    const label = calendarEventLabel(item);
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: agenda ? 'row' : 'column',
          alignItems: agenda ? 'center' : 'stretch',
          gap: 0.25,
          minWidth: 0,
          width: 1,
        }}
      >
        <Tooltip
          describeChild
          title={`${item.title} · ${item.kind} · ${item.state}${item.recurring ? ' · Repeats' : ''}`}
        >
          <Box
            component="button"
            type="button"
            aria-label={label}
            onClick={(event) => {
              event.stopPropagation();
              onOpen(item.id, item.date.key);
            }}
            sx={{
              border: 0,
              p: 0,
              bgcolor: 'transparent',
              color: 'inherit',
              textAlign: 'left',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              flex: 1,
              minWidth: 0,
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: -2,
              },
            }}
          >
            <Typography
              component="span"
              variant="caption"
              fontWeight={600}
              noWrap
              sx={{ minWidth: 0, flex: 1 }}
            >
              {item.title}
            </Typography>
            {item.recurring && <Iconify icon="mdi:repeat" width={14} aria-hidden />}
          </Box>
        </Tooltip>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 0.25,
            minWidth: 0,
          }}
        >
          {!agenda && (
            <Typography
              component="span"
              variant="caption"
              noWrap
              sx={{ color: 'text.secondary', minWidth: 0 }}
            >
              {item.allDay ? 'All day' : arg.timeText}
            </Typography>
          )}
          <AdaptiveThreeDotsActions
            actions={actions}
            moreLabel={`More actions for ${item.title}`}
            sx={{
              flexShrink: 0,
              gap: 0,
              display: agenda ? 'flex' : { xs: 'none', sm: 'flex' },
              '& .MuiIconButton-root': {
                width: agenda ? { xs: 44, sm: 30 } : 24,
                height: agenda ? { xs: 44, sm: 30 } : 24,
              },
            }}
          />
        </Box>
      </Box>
    );
  };

  return (
    <Box
      sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}
    >
      <CommunicationStatusTabs
        label="Calendar schedule status"
        value={status}
        onChange={onStatusChange}
        loadingCounts={loading && !calendar.currentData}
        options={calendarStatuses.map((value) => ({
          value,
          label: value,
          color: value === 'All' ? 'default' : scheduleStatusColors[value],
          count: calendar.currentData && !invalidResponse ? (counts[value] ?? 0) : undefined,
        }))}
      />
      {!academicYearId && <Alert severity="info">Select an academic year.</Alert>}
      {calendar.isError && (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={() => calendar.refetch()}>
              Retry
            </Button>
          }
        >
          {scheduleError(calendar.error)}
        </Alert>
      )}
      {!calendar.isError && invalidResponse && (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={() => calendar.refetch()}>
              Retry
            </Button>
          }
        >
          Unable to display the calendar because schedule details are incomplete.
        </Alert>
      )}
      {!loading &&
        !calendar.isError &&
        !invalidResponse &&
        academicYearId &&
        events.length === 0 && (
          <Alert
            severity="info"
            action={
              filtered ? (
                <Button size="small" color="inherit" onClick={onClearFilters}>
                  Clear filters
                </Button>
              ) : canManage ? (
                <CommunicationCreateButton label="Meeting/Event" onClick={onCreate} />
              ) : undefined
            }
          >
            {filtered
              ? 'No meetings or events match the selected filters.'
              : 'No meetings or events in this date range.'}
          </Alert>
        )}
      <CommonCalender
        data={events}
        isLoading={loading}
        loadingVariant="skeleton"
        initialDate={initialNavigation.date}
        initialView={smUp ? initialNavigation.view : 'listWeek'}
        now={dayjs().tz(ANNOUNCEMENT_TIME_ZONE).format('YYYY-MM-DDTHH:mm:ss')}
        showCalendarToolbar
        datesSet={datesSet}
        height="100%"
        editable={false}
        droppable={false}
        selectable={false}
        eventResizableFromStart={false}
        eventMinHeight={52}
        eventContent={renderEvent}
        onDateClick={({ event, jsEvent }) => {
          if (jsEvent.target instanceof Element && jsEvent.target.closest('button')) return;
          const item = event.extendedProps.item as ScheduleCalendarItem;
          onOpen(item.id, item.date.key);
        }}
        containerProps={{
          sx: {
            flexGrow: 1,
            minHeight: 0,
            minWidth: 0,
            height: '100%',
            border: 1,
            borderColor: 'divider',
            display: 'flex',
            flexDirection: 'column',
          },
        }}
      />
    </Box>
  );
}
