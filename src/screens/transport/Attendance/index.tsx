'use client';

import type { Dayjs } from 'dayjs';
import type { RootState, AppDispatch } from 'src/redux/store';
import type { DateValidationError } from '@mui/x-date-pickers/models';
import type {
  AttendanceDay,
  AttendanceMark,
  AttendanceStop,
  AttendanceScope,
  AttendanceRider,
  AttendanceDetail,
} from 'src/redux/transport/attendance-api';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { Scrollbar } from 'src/components/scrollbar';
import { useDispatch, useSelector } from 'react-redux';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { formatWallClockTime } from 'src/utils/time-of-day';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionHeader } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRef, useState, Suspense, useEffect, useCallback } from 'react';
import { transportPaths, transportAttendancePermissions } from 'src/constants/transport-menu';
import { useStaffSessionOwner } from 'src/screens/hr/staff-self-service/use-staff-session-owner';
import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Skeleton,
  Typography,
  ListItemText,
  ListItemButton,
} from '@mui/material';
import {
  attendanceApi,
  useGetAttendanceDayQuery,
  useGetAttendanceTripQuery,
  useGetAttendanceYearsQuery,
  useUpdateAttendanceTripMutation,
} from 'src/redux/transport/attendance-api';

import AttendanceRoster from './attendance-roster';
import { AttendanceExceptionDialog, AttendanceCompletionDialog } from './attendance-dialogs';
import {
  attendanceTime,
  attendanceError,
  attendanceCounts,
  attendanceTripLabels,
} from './attendance-model';

const refreshAttendance = {
  refetchOnFocus: true,
  refetchOnReconnect: true,
  refetchOnMountOrArgChange: true,
};
const directionOptions = [
  { value: 'Pickup', label: 'Pickup' },
  { value: 'Drop', label: 'Drop-off' },
];
const stopWorkspaceSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(170px, 1fr) minmax(0, 3fr)' },
  alignItems: 'stretch',
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  gap: 1,
};

export default function TransportAttendanceScreen() {
  return (
    <Suspense fallback={<AttendanceHeading />}>
      <Screen />
    </Suspense>
  );
}

function AttendanceHeading() {
  return (
    <CustomBreadcrumbs
      heading="Transport Attendance"
      headingComponent="h1"
      description="Record boarding and drop-off by trip and stop."
      links={[
        { name: 'Transport', href: transportPaths.dashboard },
        { name: 'Transport Attendance' },
      ]}
    />
  );
}

function Screen() {
  const params = useSearchParams();
  const owner = useStaffSessionOwner();
  const requestedDate = params.get('date');
  const initialDate =
    requestedDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) &&
    dayjs(requestedDate).format('YYYY-MM-DD') === requestedDate
      ? requestedDate
      : undefined;
  const initialTripId = params.get('tripId') ?? '';
  const directionParam = params.get('direction');
  const initialDirection =
    directionParam === 'Drop' || directionParam === 'Pickup' ? directionParam : undefined;
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const writable = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportAttendancePermissions.write)
  );
  const years = useGetAttendanceYearsQuery(owner ?? '', { ...refreshAttendance, skip: !owner });
  const hasYear = !years.isError && years.currentData?.some((year) => year.id === academicYearId);
  const scope = owner && academicYearId && hasYear ? { owner, academicYearId } : undefined;
  return scope ? (
    <AttendanceWorkspace
      key={`${owner}:${academicYearId}:${params.toString()}`}
      scope={scope}
      writable={writable}
      initialDate={initialDate}
      initialTripId={initialTripId}
      initialDirection={initialDirection}
      initialAttention={params.get('attention') === 'unmarked' ? 'unmarked' : undefined}
      initialStopId={params.get('stopId') ?? undefined}
    />
  ) : (
    <Stack spacing={1}>
      <AttendanceHeading />
      {years.isError ? (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={() => years.refetch()}>
              Retry
            </Button>
          }
        >
          Attendance years could not be loaded.
        </Alert>
      ) : years.isLoading ? (
        <Skeleton aria-label="Loading attendance years" />
      ) : (
        <Alert severity="info">
          {years.currentData?.length === 0
            ? 'No attendance year is available. Check your assignment with the transport office.'
            : 'Select an academic year to view transport attendance.'}
        </Alert>
      )}
    </Stack>
  );
}

function AttendanceWorkspace({
  scope,
  writable,
  initialDate,
  initialTripId,
  initialDirection,
  initialAttention,
  initialStopId,
}: {
  scope: AttendanceScope;
  writable: boolean;
  initialDate?: string;
  initialTripId: string;
  initialDirection?: 'Pickup' | 'Drop';
  initialAttention?: 'unmarked';
  initialStopId?: string;
}) {
  const [date, setDate] = useState(initialDate);
  const [dateInput, setDateInput] = useState<Dayjs | null>();
  const [dateError, setDateError] = useState<DateValidationError>(null);
  const [directionChoice, setDirectionChoice] = useState(initialDirection);
  const [tripSelection, setTripSelection] = useState(initialTripId);
  const day = useGetAttendanceDayQuery({ ...scope, date }, refreshAttendance);
  const dayData = day.isError ? undefined : day.currentData;
  const today = dayData?.today ?? day.data?.today;
  const selectedDate = date ?? today;
  const dayTrips = dayData?.trips ?? [];
  const direction =
    directionChoice ??
    dayTrips.find((item) => item.scheduledTripId === tripSelection)?.direction ??
    (dayTrips.some((item) => item.direction === 'Pickup')
      ? 'Pickup'
      : (dayTrips[0]?.direction ?? 'Pickup'));
  const dateMismatch = Boolean(date && dayData && dayData.date !== date);
  const invalidDate = Boolean(dateError || dateInput === null || (date && today && date > today));
  const isToday = Boolean(dayData && dayData.date === dayData.today && !dateMismatch);
  const options = dayTrips.filter((item) => item.direction === direction);
  const tripId =
    options.find((trip) => trip.scheduledTripId === tripSelection)?.scheduledTripId ??
    (tripSelection ? undefined : options[0]?.scheduledTripId);
  const target = { ...scope, date: dayData?.date, tripId: tripId ?? '' };
  const trip = useGetAttendanceTripQuery(target, {
    ...refreshAttendance,
    skip: !tripId || !dayData || dateMismatch || invalidDate,
  });
  const detail =
    !dateMismatch && !invalidDate && tripId && dayData && !trip.isError
      ? trip.currentData
      : undefined;
  const [command, updating] = useUpdateAttendanceTripMutation();
  const busy = updating.isLoading;
  const inFlight = useRef(false);
  const dispatch = useDispatch<AppDispatch>();
  const [stopChoice, setStopChoice] = useState<{ tripId: string; id: string; focus: boolean }>();
  const [completionOpen, setCompletionOpen] = useState(false);
  const [exception, setException] = useState<{ memberId: string; action: AttendanceMark }>();
  const linkedTrip = tripId === initialTripId && (!initialDate || dayData?.date === initialDate);
  const linkedStop =
    linkedTrip && initialStopId
      ? detail?.stops.find((item) => item.id === initialStopId)
      : undefined;
  const firstAttentionStop =
    linkedStop ??
    (initialAttention && linkedTrip
      ? detail?.stops.find(
          (item) =>
            item.isBoarding &&
            detail.riders.some(
              (rider) =>
                rider.boardingStopId === item.id && !rider.boardedAt && !rider.didNotRideReason
            )
        )
      : undefined);
  useEffect(() => {
    if (tripId && firstAttentionStop && stopChoice?.tripId !== tripId) {
      setStopChoice({ tripId, id: firstAttentionStop.id, focus: false });
    }
  }, [firstAttentionStop, stopChoice?.tripId, tripId]);
  const stop =
    detail?.stops.find((item) => stopChoice?.tripId === tripId && stopChoice?.id === item.id) ??
    firstAttentionStop ??
    detail?.stops[0];
  const loadError = day.error ?? trip.error;
  const canMark =
    writable &&
    isToday &&
    !invalidDate &&
    !loadError &&
    Boolean(detail) &&
    (detail?.trip.status === 'Scheduled' || detail?.trip.status === 'InProgress');
  const selectedTrip = options.find((item) => item.scheduledTripId === tripId);
  const activeTrip = detail?.trip ?? selectedTrip;
  const loading = (day.isFetching && !dayData) || (trip.isFetching && !detail);
  const showComplete =
    writable &&
    isToday &&
    !invalidDate &&
    (activeTrip?.status === 'Scheduled' || activeTrip?.status === 'InProgress');
  const counts = detail ? attendanceCounts(detail.riders) : undefined;
  const completionBlocked = Boolean(!counts || counts.unmarked || counts.onBoard);
  const canComplete = Boolean(canMark && !completionBlocked);
  const readOnlyReason =
    detail?.trip.status === 'Completed'
      ? 'Attendance is completed.'
      : !isToday
        ? 'Previous dates are read-only.'
        : 'Attendance is unavailable to edit.';

  async function run(action: Parameters<typeof command>[0]['command'], success?: string) {
    if (!tripId || inFlight.current) return false;
    inFlight.current = true;
    try {
      const result = await command({ target, command: action }).unwrap();
      dispatch(attendanceApi.util.updateQueryData('getAttendanceTrip', target, () => result));
      if (success) shikshaMitraToast.success({ message: success });
      return true;
    } catch (error) {
      const feedback = attendanceError(error);
      shikshaMitraToast.error({ message: feedback.message });
      if (feedback.refresh) {
        trip.refetch();
        if (action.kind !== 'mark' || action.body.version === null) day.refetch();
      }
      return false;
    } finally {
      inFlight.current = false;
    }
  }

  const selectStop = useCallback(
    (id: string, focus = false) => {
      if (tripId) setStopChoice({ tripId, id, focus });
    },
    [tripId]
  );

  function mark(rider: AttendanceRider, action: AttendanceMark, reason?: string) {
    if (!canMark || !detail || !stop) return Promise.resolve(false);
    return run(
      {
        kind: 'mark',
        body: {
          version: detail.version,
          stopId: stop.id,
          memberId: rider.memberId,
          action,
          reason,
        },
      },
      action === 'Board' || action === 'DropOff' ? undefined : 'Attendance exception saved.'
    );
  }

  async function completeTrip() {
    if (!canComplete || !detail) return;
    if (
      await run(
        { kind: 'close', body: { version: detail.version, busChecked: true } },
        'Trip closed.'
      )
    ) {
      setCompletionOpen(false);
    }
  }

  function resetTripSelection(nextTripId = '') {
    setTripSelection(nextTripId);
    setStopChoice(undefined);
    setCompletionOpen(false);
    setException(undefined);
  }

  function selectToday() {
    setDirectionChoice(direction);
    setDate(undefined);
    setDateInput(undefined);
    setDateError(null);
    resetTripSelection();
  }

  const completeTooltip = !counts
    ? 'Load the route attendance before completing it.'
    : [
        counts.unmarked > 0 && `${counts.unmarked} unmarked`,
        counts.onBoard > 0 && `${counts.onBoard} still on board`,
      ]
        .filter(Boolean)
        .join(' · ');
  const routeLabel = (item: AttendanceDay['trips'][number]) => {
    const timing = item.startTime ? formatWallClockTime(item.startTime) : undefined;
    const duplicate = options.some(
      (other) =>
        other.scheduledTripId !== item.scheduledTripId &&
        other.routeName === item.routeName &&
        other.startTime === item.startTime
    );
    return [item.routeName, duplicate && item.tripName, duplicate && item.vehicle, timing]
      .filter(Boolean)
      .join(' · ');
  };

  const completeAction = showComplete ? (
    <CustomTooltip
      title={
        completionBlocked
          ? completeTooltip
          : 'Confirm everyone has left the bus and complete attendance.'
      }
      arrow
    >
      <Box component="span" sx={{ display: 'inline-flex' }}>
        <Button
          size="small"
          variant="contained"
          color="inherit"
          disabled={!canComplete || busy}
          startIcon={<Iconify icon="mdi:check-circle-outline" />}
          onClick={() => setCompletionOpen(true)}
        >
          Complete
        </Button>
      </Box>
    </CustomTooltip>
  ) : undefined;

  const showOverview = !invalidDate && !dateMismatch && (detail || loading);
  const selectView = (
    <Card
      component="section"
      aria-label="Route Selection"
      variant="outlined"
      sx={{
        p: 1,
        flexShrink: 0,
        minWidth: 0,
        borderRadius: 2,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <Stack spacing={1} sx={{ minWidth: 0 }}>
        <FormSectionHeader
          icon={GlobalIcons.transportSchedules}
          title="Route Selection"
          descriptionTooltip="Choose a date, direction and route. Mark the first student to begin attendance, or review saved attendance for earlier dates. Absent counts students marked as did not ride."
          action={completeAction}
        />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'minmax(145px, 1fr) minmax(120px, 1fr) minmax(0, 3fr)',
            },
            alignItems: 'start',
            gap: 1,
          }}
        >
          <DatePicker
            label="Date"
            disabled={busy}
            format="DD/MM/YYYY"
            value={dateInput !== undefined ? dateInput : selectedDate ? dayjs(selectedDate) : null}
            maxDate={today ? dayjs(today) : undefined}
            onError={setDateError}
            onChange={(value, context) => {
              setDateInput(value);
              setDateError(context.validationError);
              if (value?.isValid() && !context.validationError) {
                const nextDate = value.format('YYYY-MM-DD');
                if (nextDate !== selectedDate) {
                  setDirectionChoice(direction);
                  setDate(nextDate === today ? undefined : nextDate);
                  resetTripSelection();
                }
              }
            }}
            slotProps={{
              textField: {
                size: 'small',
                fullWidth: true,
                error: invalidDate,
                helperText:
                  dateError === 'maxDate' || (date && today && date > today)
                    ? 'Choose today or an earlier date.'
                    : dateError
                      ? 'Enter a valid date.'
                      : dateInput === null
                        ? 'Select a date.'
                        : undefined,
              },
            }}
          />
          <CustomSelect
            size="small"
            label="Direction"
            value={direction}
            disabled={busy || invalidDate}
            options={directionOptions}
            fullWidth
            onChange={(value) => {
              setDirectionChoice(value === 'Drop' ? 'Drop' : 'Pickup');
              resetTripSelection();
            }}
          />
          <CustomSelect
            size="small"
            label="Route"
            value={tripId ?? ''}
            fullWidth
            disabled={!options.length || busy || invalidDate || dateMismatch}
            formControlProps={{ sx: { minWidth: 0, gridColumn: { xs: '1 / -1', md: 'auto' } } }}
            options={options.map((item) => ({
              value: item.scheduledTripId,
              label: routeLabel(item),
            }))}
            onChange={(value) => resetTripSelection(String(value))}
          />
        </Box>
      </Stack>
      {showOverview && (
        <Box
          sx={{
            minWidth: 0,
            borderTop: 1,
            borderColor: 'divider',
            pt: 1,
          }}
        >
          {detail ? (
            <RouteOverview detail={detail} />
          ) : (
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1}
              alignItems={{ md: 'center' }}
              aria-hidden
            >
              <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1 }}>
                <Skeleton variant="rounded" width={36} height={36} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton width="55%" />
                  <Skeleton width="70%" />
                </Box>
              </Stack>
              <Skeleton sx={{ width: { xs: '100%', md: '40%' } }} height={44} />
            </Stack>
          )}
        </Box>
      )}
    </Card>
  );

  const activeException =
    canMark && detail?.riders.find((rider) => rider.memberId === exception?.memberId);
  const stopIndex = stop && detail ? detail.stops.findIndex((item) => item.id === stop.id) : -1;
  const nextStop = detail?.stops[stopIndex + 1];
  const next = nextStop ? { label: 'Next stop', run: () => selectStop(nextStop.id, true) } : null;
  const errorContent = loadError ? (
    <LoadError
      error={loadError}
      onRetry={() => {
        if (day.error) day.refetch();
        else trip.refetch();
      }}
    />
  ) : undefined;
  return (
    <Stack spacing={1} sx={{ height: { lg: 1 }, minHeight: 0, minWidth: 0 }}>
      <AttendanceHeading />
      <Stack
        role="region"
        aria-label="Transport attendance workspace"
        spacing={1}
        sx={{ flex: 1, minHeight: 0, minWidth: 0 }}
      >
        {selectView}
        {dateMismatch && !invalidDate && (
          <Card sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 1 }}>
            <EmptyContent
              title="Attendance for the selected date could not be loaded."
              description="Try again or choose another date."
              action={
                <Stack direction="row" spacing={1}>
                  <Button
                    color="inherit"
                    variant="outlined"
                    size="small"
                    onClick={() => day.refetch()}
                  >
                    Retry
                  </Button>
                  <Button
                    color="inherit"
                    variant="contained"
                    size="small"
                    onClick={() => selectToday()}
                  >
                    Today’s attendance
                  </Button>
                </Stack>
              }
            />
          </Card>
        )}
        {invalidDate && (
          <Card sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 1 }}>
            <EmptyContent
              title="Choose a valid date to view attendance."
              action={
                today && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    sx={{ mt: 1 }}
                    startIcon={<Iconify icon={GlobalIcons.calendar} />}
                    onClick={() => selectToday()}
                  >
                    Use today’s date
                  </Button>
                )
              }
            />
          </Card>
        )}
        {!dateMismatch && !invalidDate && !detail && (loading || errorContent) && (
          <AttendancePending loading={loading} errorContent={errorContent} showActions={writable} />
        )}
        {!dateMismatch &&
          !invalidDate &&
          dayData &&
          !loadError &&
          !tripSelection &&
          !options.length && (
            <Card sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 1 }}>
              <EmptyContent
                title={
                  isToday
                    ? 'No trips are available to you for this direction today.'
                    : 'No recorded attendance for this date and direction.'
                }
                description={
                  isToday
                    ? 'Check the direction or ask the transport office about your route assignment.'
                    : 'Choose another date or direction.'
                }
              />
            </Card>
          )}
        {!dateMismatch &&
          !invalidDate &&
          dayData &&
          !loadError &&
          Boolean(tripSelection) &&
          !tripId && (
            <Card sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 1 }}>
              <EmptyContent
                title="The selected route is no longer available."
                description="Choose another route to view attendance."
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => {
                      setDirectionChoice(undefined);
                      resetTripSelection();
                    }}
                  >
                    Choose another route
                  </Button>
                }
              />
            </Card>
          )}
        {detail && !stop && !loadError && (
          <Card sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 1 }}>
            <EmptyContent title="No stops are available for this route." />
          </Card>
        )}
        {!dateMismatch && !invalidDate && detail && stop && dayData && (
          <Box sx={stopWorkspaceSx}>
            <StopList detail={detail} stop={stop} selectStop={selectStop} next={next} busy={busy} />
            <AttendanceRoster
              key={`${dayData.date}:${tripId}:${stop.id}`}
              stop={stop}
              timeZone={dayData.timeZone}
              tripContext={`${detail.trip.routeName} · ${detail.trip.tripName} · ${dayjs(dayData.date).format('DD/MM/YYYY')}`}
              riders={detail.riders.filter(
                (rider) => (stop.isBoarding ? rider.boardingStopId : rider.dropStopId) === stop.id
              )}
              position={`Stop ${stopIndex + 1} of ${detail.stops.length}`}
              canMark={Boolean(canMark)}
              showActions={writable}
              readOnlyReason={readOnlyReason}
              busy={busy}
              refreshing={trip.isFetching}
              errorContent={errorContent}
              focusStop={
                stopChoice?.tripId === tripId && stopChoice?.id === stop.id && stopChoice?.focus
              }
              next={next}
              onMark={(rider, action) => mark(rider, action)}
              onException={(rider, action) => setException({ memberId: rider.memberId, action })}
            />
          </Box>
        )}
      </Stack>
      {canMark && detail && completionOpen && (
        <AttendanceCompletionDialog
          detail={detail}
          busy={busy}
          onClose={() => setCompletionOpen(false)}
          onComplete={() => {
            completeTrip();
          }}
        />
      )}
      {activeException && stop && exception && (
        <AttendanceExceptionDialog
          rider={activeException}
          boarding={stop.isBoarding}
          initialAction={exception.action}
          busy={busy}
          onClose={() => setException(undefined)}
          onSubmit={(action, reason) => mark(activeException, action, reason)}
        />
      )}
    </Stack>
  );
}

function AttendancePending({
  loading,
  errorContent,
  showActions,
}: {
  loading: boolean;
  errorContent?: React.ReactNode;
  showActions: boolean;
}) {
  return (
    <Stack
      role="region"
      aria-label={loading ? 'Loading transport attendance' : 'Transport attendance roster'}
      aria-busy={loading}
      spacing={2}
      sx={{ flex: 1, minHeight: 0, minWidth: 0 }}
    >
      <Box sx={loading ? stopWorkspaceSx : { flex: 1, minHeight: 0, display: 'grid' }}>
        {loading && (
          <Card aria-hidden variant="outlined" sx={{ p: 1, borderRadius: 2 }}>
            <FormSectionHeader icon={GlobalIcons.transportStops} title="Route Stops" />
            <Skeleton width="65%" />
            <Skeleton width="85%" />
          </Card>
        )}
        <AttendanceRoster
          loading={loading}
          errorContent={errorContent}
          canMark={false}
          showActions={showActions}
        />
      </Box>
    </Stack>
  );
}

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const forbidden =
    !!error && typeof error === 'object' && 'status' in error && error.status === 403;
  return (
    <Alert
      severity={forbidden ? 'warning' : 'error'}
      action={
        forbidden ? undefined : (
          <Button
            size="small"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.refresh} />}
            onClick={onRetry}
          >
            Retry
          </Button>
        )
      }
    >
      {forbidden
        ? 'You do not have access to this attendance selection. Check your assignment or contact the transport office.'
        : attendanceError(error, 'Transport attendance could not be loaded. Try again.').message}
    </Alert>
  );
}

function RouteOverview({ detail }: { detail: AttendanceDetail }) {
  const counts = attendanceCounts(detail.riders);
  const { trip } = detail;
  return (
    <Box
      component="section"
      aria-label="Route Overview"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
        alignItems: 'center',
        gap: 1,
        minWidth: 0,
      }}
    >
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <FormSectionHeader
          icon={GlobalIcons.transportVehicle}
          title={
            <Stack component="span" direction="row" alignItems="center" flexWrap="wrap" gap={1}>
              <Box component="span">{trip.routeName}</Box>
              <Label
                color={
                  trip.status === 'Completed'
                    ? 'success'
                    : trip.status === 'InProgress'
                      ? 'info'
                      : 'default'
                }
              >
                {attendanceTripLabels[trip.status]}
              </Label>
            </Stack>
          }
          titleTypographyProps={{ sx: { overflowWrap: 'anywhere' } }}
          description={[
            trip.vehicle,
            [
              trip.startTime && formatWallClockTime(trip.startTime),
              trip.endTime && formatWallClockTime(trip.endTime),
            ]
              .filter(Boolean)
              .join(' – '),
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      </Box>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
          gap: 1,
          flexShrink: 0,
        }}
      >
        {(
          [
            ['Expected', counts.expected],
            ['On board', counts.onBoard],
            ['Dropped off', counts.dropped],
            ['Absent', counts.skipped],
          ] as const
        ).map(([label, value]) => (
          <Box key={label} sx={{ px: { xs: 0.5, lg: 1.5 }, borderLeft: 1, borderColor: 'divider' }}>
            <Typography component="dt" variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd" variant="subtitle1" color="text.primary" sx={{ m: 0 }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
      {counts.expected === 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>
          No students are assigned to this trip.
        </Typography>
      )}
    </Box>
  );
}

function StopList({
  detail,
  stop,
  selectStop,
  next,
  busy,
}: {
  detail: AttendanceDetail;
  stop: AttendanceStop;
  selectStop: (id: string) => void;
  next: { label: string; run: () => void } | null;
  busy: boolean;
}) {
  const progress = new Map<string, { expected: number; marked: number }>();
  function add(id: string, marked: boolean) {
    const count = progress.get(id) ?? { expected: 0, marked: 0 };
    count.expected += 1;
    if (marked) count.marked += 1;
    progress.set(id, count);
  }
  detail.riders.forEach((rider) => {
    add(rider.boardingStopId, Boolean(rider.boardedAt || rider.didNotRideReason));
    if (rider.boardedAt) add(rider.dropStopId, Boolean(rider.droppedAt));
  });
  return (
    <Card
      component="section"
      aria-label="Route Stops"
      variant="outlined"
      sx={{
        p: 1,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        borderRadius: 2,
      }}
    >
      <FormSectionHeader
        icon={GlobalIcons.transportStops}
        title="Route Stops"
        descriptionTooltip="Select a stop to view its student roster and attendance."
      />
      <CustomSelect
        fullWidth
        size="small"
        label="Current stop"
        value={stop.id}
        disabled={busy}
        formControlProps={{
          sx: { display: { xs: 'flex', lg: 'none' }, '& .MuiInputBase-root': { minHeight: 44 } },
        }}
        options={detail.stops.map((item) => ({ value: item.id, label: item.name }))}
        onChange={(value) => selectStop(String(value))}
      />
      <Scrollbar sx={{ display: { xs: 'none', lg: 'flex' }, flex: 1, minHeight: 0 }}>
        <Box component="nav" aria-label="Route stops" sx={{ pr: 0.5 }}>
          {detail.stops.map((item) => {
            const count = progress.get(item.id);
            return (
              <ListItemButton
                key={item.id}
                selected={stop.id === item.id}
                aria-current={stop.id === item.id ? 'step' : undefined}
                disabled={busy}
                onClick={() => selectStop(item.id)}
                sx={{ borderRadius: 1, px: 1, py: 0.5 }}
              >
                <ListItemText
                  sx={{ my: 0.25 }}
                  primary={item.name}
                  secondary={[
                    attendanceTime(item.time),
                    count && `${count.marked}/${count.expected} marked`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
              </ListItemButton>
            );
          })}
        </Box>
      </Scrollbar>
      {next && (
        <Box
          sx={{
            display: { xs: 'none', lg: 'flex' },
            justifyContent: 'flex-end',
            p: 1,
            borderTop: 1,
            borderColor: 'divider',
            flexShrink: 0,
          }}
        >
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            disabled={busy}
            onClick={next.run}
            endIcon={<Iconify icon={GlobalIcons.arrowRight} />}
            sx={{ '@media (any-pointer: coarse)': { minHeight: 44 } }}
          >
            {next.label}
          </Button>
        </Box>
      )}
    </Card>
  );
}
