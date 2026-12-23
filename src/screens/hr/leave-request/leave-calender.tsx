import type { RootState } from 'src/redux/store';
import type { DatesSetArg, EventClickArg } from '@fullcalendar/core';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import CommonCalender from 'src/components/calender';
import CustomDialog from 'src/components/customDialog';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Stack, Button, Typography } from '@mui/material';
import { useTheme, getContrastRatio } from '@mui/material/styles';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useLazyGetLeaveCalendarQuery } from 'src/redux/hr/leaveApi';
import { shouldClearSelectedOrganization } from 'src/screens/hr/leave-request/leave-calender.utils';
import { parseApiDateWithoutTimezoneShift } from 'src/screens/hr/leave-request/leave-request.utils';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  loadCalendarPages,
  CALENDAR_PAGE_SIZE,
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
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  if (!currentYear?.id) return <HrNotice>Select an academic year to view leave.</HrNotice>;

  // Discard the previous year's range, selection, open detail and pending page loads together.
  return <YearCalendar key={currentYear.id} currentYear={currentYear} />;
};

function YearCalendar({
  currentYear,
}: {
  currentYear: { id: string; startDate?: string; endDate?: string };
}) {
  const [currentDateClick, setCurrentDateClick] = useState<EventClickArg | null>(null);
  const { employee } = useSelector((state: RootState) => state.auth);
  const { palette } = useTheme();
  const validRange =
    currentYear.startDate && currentYear.endDate
      ? calendarRange(currentYear.startDate, currentYear.endDate)
      : undefined;
  const today = dayjs().format('YYYY-MM-DD');
  const initialDate =
    validRange && (today < validRange.start || today >= validRange.end)
      ? validRange.start
      : undefined;
  const {
    options: organizationOptions,
    isLoading: organizationOptionsLoading,
    isError: stagesFailed,
    refetch: retryStages,
  } = useAcademicOrganizationOptions(currentYear.id);
  const [selectedMediumStageId, setSelectedMediumStageId] = useState<string>('');
  const [calendarVisibleRange, setCalendarVisibleRange] = useState<{
    rangeStart: string;
    rangeEnd: string;
  } | null>(null);
  const [calendarItems, setCalendarItems] = useState<LeaveRequestItem[]>([]);
  const [calendarTotalCount, setCalendarTotalCount] = useState(0);
  const [isCalendarLoading, setIsCalendarLoading] = useState(true);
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
    if (!calendarVisibleRange) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    const loadCalendarData = async () => {
      setCalendarLoadFailed(false);
      setIsCalendarLoading(true);
      setCalendarItems([]);
      setCalendarTotalCount(0);

      try {
        const result = await loadCalendarPages<LeaveRequestItem>(
          (page) =>
            triggerCalendarQuery(
              {
                academicYearId: currentYear.id,
                ...calendarVisibleRange,
                page,
                pageSize: CALENDAR_PAGE_SIZE,
              },
              false
            ).unwrap(),
          signal
        );
        if (!result || signal.aborted) return;
        setCalendarItems(result.items);
        setCalendarTotalCount(result.totalCount);
      } catch {
        if (!signal.aborted) setCalendarLoadFailed(true);
      } finally {
        if (!signal.aborted) setIsCalendarLoading(false);
      }
    };

    loadCalendarData();

    return () => controller.abort();
  }, [calendarVisibleRange, currentYear.id, triggerCalendarQuery, calendarAttempt]);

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
          const color = paidType === 'Unpaid' ? palette.warning.main : palette.success.main;
          const { white, black } = palette.common;
          const desc = String(i.description ?? '');
          const plainDesc = desc.replace(/<[^>]+>/g, '');
          return {
            ...i,
            ...calendarRange(i.startDate, i.endDate),
            color,
            allDay: true,
            employeeCode: i.employeeCode,
            textColor: getContrastRatio(color, white) >= 4.5 ? white : black,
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
    [calendarItems, employee?.id, selectedMediumStageId, palette]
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
      {stagesFailed && (
        <HrNotice
          severity="warning"
          action={
            <Button
              color="inherit"
              size="small"
              disabled={organizationOptionsLoading}
              onClick={() => retryStages()}
            >
              Retry stages
            </Button>
          }
        >
          Medium stages could not be loaded.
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
        validRange={validRange}
        initialDate={initialDate}
        renderCompToHeader={
          (organizationOptionsLoading || organizationOptions.length > 0) && (
            <CustomSelect
              size="small"
              label="Medium stage"
              formControlProps={{ sx: { width: { xs: '100%', sm: 240 }, maxWidth: '100%' } }}
              isLoading={organizationOptionsLoading && !organizationOptions.length}
              value={selectedMediumStageId || 'all'}
              options={[
                { value: 'all', label: 'All medium stages' },
                ...organizationOptions.map(({ id, name }) => ({ value: id, label: name })),
              ]}
              onChange={(value) => setSelectedMediumStageId(value === 'all' ? '' : String(value))}
            />
          )
        }
      />
      {calendarItems.length < calendarTotalCount ? (
        <HrNotice severity="warning">
          Loaded {calendarItems.length} of {calendarTotalCount} leave events.
          {selectedMediumStageId && ` ${calendarData.length} loaded events match this stage.`}{' '}
          Switch to a shorter date range to check for more events.
        </HrNotice>
      ) : (
        calendarVisibleRange &&
        !calendarLoadFailed &&
        !isCalendarLoading &&
        !calendarData.length && (
          <HrNotice>
            {selectedMediumStageId
              ? 'No leave events for this stage in the selected dates.'
              : 'No leave events in the selected dates.'}
          </HrNotice>
        )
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
    </Stack>
  );
}

export default LeaveCalender;

export { LeaveRequestForm } from './leave-calendar-details';
