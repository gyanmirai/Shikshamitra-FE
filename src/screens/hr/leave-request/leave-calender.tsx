import type { RootState } from 'src/redux/store';
import type { DatesSetArg, EventClickArg } from '@fullcalendar/core';

import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import CommonCalender from 'src/components/calender';
import CustomDialog from 'src/components/customDialog';
import CustomTooltip from 'src/components/custom-tooltip';
import { SearchableMenuList } from 'src/components/custom-select/searchable-menu-list';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useLazyGetLeaveCalendarQuery } from 'src/redux/hr/leaveApi';
import { usePopover, CustomPopover } from 'src/components/custom-popover';
import { Box, Stack, Button, MenuItem, Typography } from '@mui/material';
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
import type { LeaveRequestItem } from './leave-request-row';

import { LeaveRequestForm } from './leave-calendar-details';

// FullCalendar excludes the end date. Both leave and academic year dates are inclusive.
function calendarRange(startDate: string, endDate: string) {
  return {
    start: parseApiDateWithoutTimezoneShift(startDate).format('YYYY-MM-DD'),
    end: parseApiDateWithoutTimezoneShift(endDate).add(1, 'day').format('YYYY-MM-DD'),
  };
}

const LeaveCalender = () => {
  const [currentDateClick, setCurrentDateClick] = useState<EventClickArg | null>(null);
  const popover = usePopover();
  const { employee } = useSelector((state: RootState) => state.auth);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { options: organizationOptions, isLoading: organizationOptionsLoading } =
    useAcademicOrganizationOptions(currentYear?.id);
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

    const loadCalendarData = async () => {
      setCalendarLoadFailed(false);
      if (!currentYear?.id || !calendarVisibleRange) {
        setCalendarItems([]);
        setCalendarTotalCount(0);
        setCalendarCapReached(false);
        setIsCalendarLoading(false);
        return;
      }

      setIsCalendarLoading(true);
      setCalendarCapReached(false);

      try {
        const allItems: LeaveRequestItem[] = [];

        const loadPageRecursively = async (
          page: number,
          knownTotalCount: number
        ): Promise<{ totalCount: number; reachedPageLimit: boolean }> => {
          const response = await triggerCalendarQuery(
            {
              academicYearId: currentYear.id,
              rangeStart: calendarVisibleRange.rangeStart,
              rangeEnd: calendarVisibleRange.rangeEnd,
              page,
              pageSize: CALENDAR_PAGE_SIZE,
            },
            false
          ).unwrap();

          const totalCount = page === 1 ? (response?.totalCount ?? 0) : knownTotalCount;

          const pageItems = Array.isArray(response?.items) ? response.items : [];
          allItems.push(...pageItems);

          const shouldStop =
            allItems.length >= totalCount ||
            pageItems.length === 0 ||
            pageItems.length < CALENDAR_PAGE_SIZE;

          if (shouldStop) {
            return { totalCount, reachedPageLimit: false };
          }

          if (page >= CALENDAR_MAX_PAGES) {
            return { totalCount, reachedPageLimit: true };
          }

          return loadPageRecursively(page + 1, totalCount);
        };

        const { totalCount, reachedPageLimit } = await loadPageRecursively(1, 0);

        if (!isActive) {
          return;
        }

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
        setCalendarItems([]);
        setCalendarTotalCount(0);
        setCalendarCapReached(false);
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
    };
  }, [calendarVisibleRange, currentYear?.id, triggerCalendarQuery, calendarAttempt]);

  useEffect(() => {
    if (
      shouldClearSelectedOrganization(
        selectedMediumStageId,
        organizationOptions,
        organizationOptionsLoading
      )
    ) {
      setSelectedMediumStageId('');
    }
  }, [organizationOptions, organizationOptionsLoading, selectedMediumStageId]);

  const calendarData = useMemo(
    () =>
      calendarItems
        .filter((i) =>
          selectedMediumStageId ? String(i?.mediumStageId ?? '') === selectedMediumStageId : true
        )
        .map((i) => {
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
    [calendarItems, employee?.id, selectedMediumStageId]
  );
  const editData = useMemo(() => {
    if (currentDateClick) {
      return calendarData.find((i) => i.id === currentDateClick.event.id);
    }
    return null;
  }, [calendarData, currentDateClick]);

  return (
    <Stack spacing={1} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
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
          {selectedMediumStageId
            ? `Showing ${calendarData.length} filtered events from ${calendarItems.length} loaded of ${calendarTotalCount} total leave events for this view. Refine filters or date range to load remaining events.`
            : `Showing ${calendarData.length} of ${calendarTotalCount} leave events for this view. Refine filters or date range to load remaining events.`}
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
        <SearchableMenuList aria-label="Medium stages">
          <MenuItem
            selected={!selectedMediumStageId}
            onClick={() => {
              setSelectedMediumStageId('');
              popover.onClose();
            }}
          >
            All Medium Stages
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
