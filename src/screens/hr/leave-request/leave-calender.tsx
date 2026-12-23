import type { RootState } from 'src/redux/store';
import type { DatesSetArg, EventClickArg } from '@fullcalendar/core';

import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import CommonCalender from 'src/components/calender';
import CustomDialog from 'src/components/customDialog';
import CustomTooltip from 'src/components/custom-tooltip';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useLazyGetLeaveCalendarQuery } from 'src/redux/hr/leaveApi';
import { Box, Stack, Button, MenuItem, Typography } from '@mui/material';
import { usePopover, CustomPopover } from 'src/components/custom-popover';
import { SearchableMenuList } from 'src/components/custom-select/searchable-menu-list';
import { shouldClearSelectedOrganization } from 'src/screens/hr/leave-request/leave-calender.utils';
import { parseApiDateWithoutTimezoneShift } from 'src/screens/hr/leave-request/leave-request.utils';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  CALENDAR_MAX_PAGES,
  CALENDAR_PAGE_SIZE,
  dedupeCalendarItemsById,
  shouldMarkCalendarCapReached,
  buildCalendarVisibleRangePayload,
} from 'src/screens/hr/leave-request/leave-calendar.utils';

import { LeaveRequestForm } from './leave-calendar-details';

import type { LeaveRequestItem } from './leave-request-row';

// FullCalendar excludes the end date. Both leave and academic year dates are inclusive.
function calendarRange(startDate: string, endDate: string) {
  return {
    start: parseApiDateWithoutTimezoneShift(startDate).format('YYYY-MM-DD'),
    end: parseApiDateWithoutTimezoneShift(endDate).add(1, 'day').format('YYYY-MM-DD'),
  };
}

const LeaveCalender = () => {
  const yearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  return <LeaveCalendarForYear key={yearId} />;
};

const LeaveCalendarForYear = () => {
  const [currentDateClick, setCurrentDateClick] = useState<EventClickArg | null>(null);
  const popover = usePopover();
  const { employee } = useSelector((state: RootState) => state.auth);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const {
    options: organizationOptions,
    isLoading: organizationOptionsLoading,
    isError: stagesFailed,
    refetch: retryStages,
  } = useAcademicOrganizationOptions(currentYear?.id);
  const [selectedMediumStageId, setSelectedMediumStageId] = useState<string>('');
  const [calendarVisibleRange, setCalendarVisibleRange] = useState<{
    rangeStart: string;
    rangeEnd: string;
  } | null>(null);
  const [calendarItems, setCalendarItems] = useState<LeaveRequestItem[]>([]);
  const [calendarTotalCount, setCalendarTotalCount] = useState(0);
  const [isCalendarLoading, setIsCalendarLoading] = useState(false);
  const [calendarCapReached, setCalendarCapReached] = useState(false);
  const [calendarLoadFailed, setCalendarLoadFailed] = useState(false);
  const [calendarAttempt, setCalendarAttempt] = useState(0);
  const [triggerCalendarQuery] = useLazyGetLeaveCalendarQuery();

  const onDatesSet = useCallback((arg: DatesSetArg) => {
    const newRange = buildCalendarVisibleRangePayload(arg.start, arg.end);
    setCalendarVisibleRange((prev) => {
      if (prev && prev.rangeStart === newRange.rangeStart && prev.rangeEnd === newRange.rangeEnd) {
        return prev;
      }
      return newRange;
    });
  }, []);

  useEffect(() => {
    let isActive = true;
    let pending: ReturnType<typeof triggerCalendarQuery> | undefined;

    const loadCalendarData = async () => {
      setCalendarLoadFailed(false);
      setCalendarItems([]);
      setCalendarTotalCount(0);
      setCalendarCapReached(false);
      if (!currentYear?.id || !calendarVisibleRange) {
        setIsCalendarLoading(false);
        return;
      }

      setIsCalendarLoading(true);
      try {
        const allItems: LeaveRequestItem[] = [];
        let totalCount = 0;
        let reachedPageLimit = false;
        const loadPage = async (page: number): Promise<void> => {
          pending = triggerCalendarQuery(
            {
              academicYearId: currentYear.id,
              ...calendarVisibleRange,
              mediumStageId: selectedMediumStageId || undefined,
              page,
              pageSize: CALENDAR_PAGE_SIZE,
            },
            false
          );
          // Fetch in order so changing the view can stop the remaining pages.
          const { items, totalCount: count } = await pending.unwrap();
          pending = undefined;
          if (!isActive) return;
          if (page === 1) totalCount = count;
          allItems.push(...items);
          if (allItems.length >= totalCount || items.length < CALENDAR_PAGE_SIZE) return;
          if (page === CALENDAR_MAX_PAGES) {
            reachedPageLimit = true;
            return;
          }
          await loadPage(page + 1);
        };

        await loadPage(1);
        if (!isActive) return;
        const deduped = dedupeCalendarItemsById(allItems);
        setCalendarItems(deduped);
        setCalendarTotalCount(totalCount);
        setCalendarCapReached(
          shouldMarkCalendarCapReached(reachedPageLimit, totalCount, deduped.length)
        );
      } catch {
        if (!isActive) {
          return;
        }
        setCalendarLoadFailed(true);
      } finally {
        if (isActive) {
          setIsCalendarLoading(false);
        }
      }
    };

    loadCalendarData();

    return () => {
      isActive = false;
      pending?.abort?.();
    };
  }, [
    calendarVisibleRange,
    currentYear?.id,
    triggerCalendarQuery,
    calendarAttempt,
    selectedMediumStageId,
  ]);

  useEffect(() => {
    if (
      !stagesFailed &&
      shouldClearSelectedOrganization(
        selectedMediumStageId,
        organizationOptions,
        organizationOptionsLoading
      )
    ) {
      setSelectedMediumStageId('');
    }
  }, [organizationOptions, organizationOptionsLoading, selectedMediumStageId, stagesFailed]);

  const calendarData = useMemo(
    () =>
      calendarItems.map((i) => {
        const paidType = i.paidType ?? i.leaveTypeName ?? i.leaveType ?? '';
        const color = paidType === 'Unpaid' ? '#ED6C02' : '#2E7D32';
        const desc = String(i.description ?? '');
        const plainDesc = desc.replace(/<[^>]+>/g, '');
        return {
          ...i,
          ...calendarRange(i.startDate, i.endDate),
          color,
          allDay: true,
          employeeCode: i.employeeCode,
          textColor: color,
          title: `${paidType} [${i.employeeName ?? i.name ?? ''}] ${i.status ?? ''}`,
          reason: i.reason ?? plainDesc,
          description: plainDesc,
          paidType,
          name: i.employeeName ?? i.name,
          viewStartDate: i.startDate,
          viewEndDate: i.endDate,
          ...(i.employeeId === employee?.id ? { className: 'ownEvent' } : {}),
        };
      }) || [],
    [calendarItems, employee?.id]
  );
  const stageLabel =
    organizationOptions.find((option) => option.id === selectedMediumStageId)?.name ??
    'All medium stages';
  const editData = useMemo(() => {
    if (currentDateClick) {
      return calendarData.find((i) => i.id === currentDateClick.event.id);
    }
    return null;
  }, [calendarData, currentDateClick]);

  return (
    <Stack spacing={1} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
      {stagesFailed && (
        <HrNotice
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={() => retryStages()}>
              Retry stages
            </Button>
          }
        >
          Medium stages could not be loaded.
        </HrNotice>
      )}
      {calendarLoadFailed && (
        <HrNotice
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setCalendarAttempt((attempt) => attempt + 1)}
            >
              Retry
            </Button>
          }
        >
          Leave calendar could not be loaded.
        </HrNotice>
      )}
      <CommonCalender
        data={calendarData}
        renderCompToHeader={
          organizationOptions.length > 0 && (
            <Button
              aria-haspopup="menu"
              aria-expanded={popover.open}
              aria-label={`Filter by medium stage: ${stageLabel}`}
              size="small"
              variant="outlined"
              endIcon={<Iconify icon="eva:arrow-ios-downward-fill" />}
              onClick={popover.onOpen}
              sx={{ maxWidth: '100%' }}
            >
              <Box
                component="span"
                sx={{
                  maxWidth: 220,
                  typography: 'inherit',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {stageLabel}
              </Box>
            </Button>
          )
        }
        isLoading={isCalendarLoading}
        datesSet={onDatesSet}
        onDateClick={(arg) => {
          setCurrentDateClick(arg);
        }}
        initialView="dayGridMonth"
        formate="MMM YYYY"
        height="100%"
        containerProps={{
          sx: {
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
          },
        }}
        views={{
          timeGridWeek: {
            dayHeaderFormat: { weekday: 'short', day: '2-digit' },
          },
          dayGridMonth: {
            titleFormat: { year: 'numeric', month: 'long' },
          },
          dayGridDay: {
            titleFormat: { day: '2-digit', month: 'long', year: 'numeric' },
          },
        }}
        editable={false}
        droppable={false}
        selectable={false}
        eventResizableFromStart={false}
        eventInteractive
        viewOptions={[
          { value: 'dayGridMonth', label: 'Month', icon: 'mingcute:calendar-month-line' },
          { value: 'timeGridWeek', label: 'Week', icon: 'mingcute:calendar-week-line' },
          { value: 'listWeek', label: 'Agenda', icon: 'fluent:calendar-agenda-24-regular' },
        ]}
        validRange={
          currentYear?.startDate && currentYear.endDate
            ? calendarRange(currentYear.startDate, currentYear.endDate)
            : undefined
        }
      />
      {calendarCapReached && (
        <Typography variant="caption" color="warning.main">
          Showing {calendarItems.length} of {calendarTotalCount} leave events for this view. Select
          a narrower date range to see more.
        </Typography>
      )}
      <CustomDialog
        open={!!currentDateClick}
        handleClose={() => setCurrentDateClick(null)}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">Leave Request Details</Typography>
            <CustomTooltip
              arrow
              placement="right"
              title="View staff leave dates, reason, and approval status."
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
      >
        <LeaveRequestForm editData={editData} />
      </CustomDialog>

      <CustomPopover
        open={popover.open}
        anchorEl={popover.anchorEl}
        onClose={popover.onClose}
        slotProps={{ arrow: { placement: 'top-left' } }}
      >
        <SearchableMenuList aria-label="Medium stages" autoFocusItem>
          <MenuItem
            selected={!selectedMediumStageId}
            onClick={() => {
              setSelectedMediumStageId('');
              popover.onClose();
            }}
          >
            All medium stages
          </MenuItem>
          {organizationOptions.map((org) => (
            <MenuItem
              key={org.id}
              selected={selectedMediumStageId === String(org.id)}
              value={org.id}
              onClick={() => {
                setSelectedMediumStageId(String(org.id));
                popover.onClose();
              }}
            >
              {org.name}
            </MenuItem>
          ))}
        </SearchableMenuList>
      </CustomPopover>
    </Stack>
  );
};

export default LeaveCalender;

export { LeaveRequestForm } from './leave-calendar-details';
