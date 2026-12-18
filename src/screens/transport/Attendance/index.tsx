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
import Link from 'next/link';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { EmptyContent } from 'src/components/empty-content';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRef, useState, Suspense, useCallback } from 'react';
import { FormSectionHeader } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { transportPaths, transportAttendancePermissions } from 'src/constants/transport-menu';
import {
  Box,
  Tab,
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
  useUpdateAttendanceTripMutation,
} from 'src/redux/transport/attendance-api';

import AttendanceRoster from './attendance-roster';
import { AttendanceReviewDrawer, AttendanceExceptionDialog } from './attendance-dialogs';
import {
  attendanceTime,
  attendanceError,
  attendanceCounts,
  attendanceTripLabels,
} from './attendance-model';

const attendanceTabs = [
  { value: 'live', label: 'Live attendance', icon: GlobalIcons.prerequisites },
  { value: 'history', label: 'Trip history', icon: GlobalIcons.history },
] as const;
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
  gap: 2,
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
  const history = useSearchParams().get('view') === 'history';
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const writable = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportAttendancePermissions.write)
  );
  const scope =
    academicMediumId && academicYearId ? { academicMediumId, academicYearId } : undefined;
  return scope ? (
    <AttendanceWorkspace
      key={`${academicYearId}:${academicMediumId}`}
      scope={scope}
      history={history}
      writable={writable}
    />
  ) : (
    <Stack spacing={1}>
      <AttendanceHeading />
      <Alert severity="info">
        Select an academic year and medium to view transport attendance.
      </Alert>
    </Stack>
  );
}

function AttendanceWorkspace({
  scope,
  history,
  writable,
}: {
  scope: AttendanceScope;
  history: boolean;
  writable: boolean;
}) {
  const [date, setDate] = useState<string>();
  const [dateInput, setDateInput] = useState<Dayjs | null>();
  const [dateError, setDateError] = useState<DateValidationError>(null);
  const [direction, setDirection] = useState<'Pickup' | 'Drop'>('Pickup');
  const [tripSelection, setTripSelection] = useState('');
  const day = useGetAttendanceDayQuery({ ...scope, date: history ? date : undefined });
  const dayData = day.currentData;
  const today = day.data?.today;
  const historyDate = date ?? today;
  const dayTrips = dayData?.trips ?? [];
  const options = history
    ? dayTrips.filter((trip) => trip.status !== 'Scheduled')
    : dayTrips.filter((trip) => trip.direction === direction);
  const tripId =
    options.find((trip) => trip.scheduledTripId === tripSelection)?.scheduledTripId ??
    options[0]?.scheduledTripId;
  const target = { ...scope, date: dayData?.date, tripId: tripId ?? '' };
  const trip = useGetAttendanceTripQuery(target, { skip: !tripId || !dayData });
  const detail = trip.currentData;
  const [command, updating] = useUpdateAttendanceTripMutation();
  const busy = updating.isLoading;
  const inFlight = useRef(false);
  const dispatch = useDispatch<AppDispatch>();
  const [stopChoice, setStopChoice] = useState<{ tripId: string; id: string; focus: boolean }>();
  const [review, setReview] = useState('');
  const [exception, setException] = useState<string>();
  const stop =
    detail?.stops.find((item) => stopChoice?.tripId === tripId && stopChoice?.id === item.id) ??
    detail?.stops[0];
  const canMark = writable && !history && detail?.trip.status === 'InProgress';
  const canStart = writable && !history && detail?.trip.status === 'Scheduled';
  const reviewOpen = Boolean(detail && review && review === tripId);
  const view = history ? 'history' : 'live';
  const invalidHistoryDate = history && (Boolean(dateError) || dateInput === null);
  const selectedTrip = options.find((item) => item.scheduledTripId === tripId);
  const activeTrip = detail?.trip ?? selectedTrip;
  const loading = (day.isFetching && !dayData) || (trip.isFetching && !detail);
  const showStart =
    writable && !history && (activeTrip ? activeTrip.status === 'Scheduled' : loading);
  const showReview = writable && !history && activeTrip?.status === 'InProgress';
  const showTripAction = showStart || Boolean(activeTrip && activeTrip.status !== 'Scheduled');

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
        if (action.kind !== 'mark') day.refetch();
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
    if (!detail?.version || !stop) return Promise.resolve(false);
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
    if (!detail?.version) return;
    if (
      await run(
        { kind: 'close', body: { version: detail.version, busChecked: true } },
        'Trip closed.'
      )
    ) {
      setReview('');
    }
  }

  const selectView = (
    <Card
      component="section"
      aria-label="Trip Selection"
      variant="outlined"
      sx={{ p: 1, flexShrink: 0, minWidth: 0, borderRadius: 2 }}
    >
      <Stack spacing={2}>
        <FormSectionHeader
          icon={GlobalIcons.transportSchedules}
          title="Trip Selection"
          descriptionTooltip={
            history
              ? 'Choose a date and trip to view its recorded attendance.'
              : 'Choose pickup or drop-off, then select the trip you want to work on.'
          }
        />
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ sm: 'flex-start' }}
          spacing={1}
        >
          {history ? (
            <DatePicker
              label="Trip date"
              disabled={busy}
              format="DD/MM/YYYY"
              value={dateInput !== undefined ? dateInput : historyDate ? dayjs(historyDate) : null}
              maxDate={today ? dayjs(today) : undefined}
              onError={setDateError}
              onChange={(value, context) => {
                setDateInput(value);
                if (value?.isValid() && !context.validationError)
                  setDate(value.format('YYYY-MM-DD'));
              }}
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  sx: { width: { xs: 1, sm: 'auto' }, minWidth: 0 },
                  error: invalidHistoryDate,
                  helperText:
                    dateError === 'maxDate'
                      ? 'Choose today or an earlier date.'
                      : dateError
                        ? 'Enter a valid date.'
                        : dateInput === null
                          ? 'Select a trip date.'
                          : undefined,
                },
              }}
            />
          ) : (
            <CustomSelect
              size="small"
              label="Direction"
              value={direction}
              disabled={busy}
              options={directionOptions}
              formControlProps={{ sx: { width: { xs: 1, sm: 144 }, flexShrink: 0 } }}
              onChange={(value) => setDirection(value === 'Drop' ? 'Drop' : 'Pickup')}
            />
          )}
          <CustomSelect
            size="small"
            label="Trip"
            value={tripId ?? ''}
            fullWidth
            disabled={!options.length || busy || invalidHistoryDate}
            formControlProps={{ sx: { flex: 1, minWidth: 0 } }}
            options={options.map((item) => ({
              value: item.scheduledTripId,
              label: [item.routeName, item.tripName, attendanceTime(item.startTime)]
                .filter(Boolean)
                .join(' · '),
            }))}
            onChange={(value) => setTripSelection(String(value))}
          />
          {showTripAction && !invalidHistoryDate && (
            <Button
              size="small"
              variant={showStart ? 'contained' : 'outlined'}
              color="inherit"
              disabled={!detail || busy}
              loading={showStart && busy}
              startIcon={
                <Iconify
                  icon={
                    showStart
                      ? GlobalIcons.transportVehicle
                      : showReview
                        ? GlobalIcons.prerequisites
                        : GlobalIcons.eye
                  }
                />
              }
              sx={{
                alignSelf: { xs: 'flex-end', sm: 'center' },
                flexShrink: 0,
                ml: 'auto',
                whiteSpace: 'nowrap',
              }}
              onClick={() => {
                if (canStart) run({ kind: 'start' }, 'Trip started.');
                else if (tripId) setReview(tripId);
              }}
            >
              {showStart ? 'Start trip' : showReview ? 'Review trip' : 'View summary'}
            </Button>
          )}
        </Stack>
      </Stack>
    </Card>
  );

  const activeException = canMark && detail?.riders.find((rider) => rider.memberId === exception);
  const stopIndex = stop && detail ? detail.stops.findIndex((item) => item.id === stop.id) : -1;
  const nextStop = detail?.stops[stopIndex + 1];
  const next = nextStop ? { label: 'Next stop', run: () => selectStop(nextStop.id, true) } : null;
  const loadError = day.error ?? trip.error;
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
      <Card sx={{ flexShrink: 0, minWidth: 0 }}>
        <CustomTabs
          density="compact"
          value={view}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Transport attendance views"
          sx={{ '& .MuiTabs-indicator': { display: 'none' } }}
          slotProps={{
            flexContainer: { gap: 1 },
            tab: { gap: 0.75, px: 1, minWidth: 'auto', borderRadius: 1, color: 'text.secondary' },
            selected: { color: 'text.primary', bgcolor: 'action.selected' },
          }}
        >
          {attendanceTabs.map((tab) => (
            <Tab
              key={tab.value}
              id={`transport-attendance-${tab.value}-tab`}
              aria-controls={`transport-attendance-${tab.value}-panel`}
              value={tab.value}
              label={tab.label}
              iconPosition="start"
              icon={<Iconify icon={tab.icon} width={20} aria-hidden />}
              component={Link}
              href={
                tab.value === 'history'
                  ? `${transportPaths.attendance}?view=history`
                  : transportPaths.attendance
              }
              scroll={false}
            />
          ))}
        </CustomTabs>
      </Card>
      <Box
        hidden
        role="tabpanel"
        id={`transport-attendance-${history ? 'live' : 'history'}-panel`}
        aria-labelledby={`transport-attendance-${history ? 'live' : 'history'}-tab`}
      />
      <Stack
        role="tabpanel"
        id={`transport-attendance-${view}-panel`}
        aria-labelledby={`transport-attendance-${view}-tab`}
        spacing={2}
        sx={{ flex: 1, minHeight: 0, minWidth: 0 }}
      >
        {selectView}
        {invalidHistoryDate && (
          <Card sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 1 }}>
            <EmptyContent
              title="Choose a valid trip date to view attendance."
              action={
                today && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    sx={{ mt: 1 }}
                    startIcon={<Iconify icon={GlobalIcons.calendar} />}
                    onClick={() => {
                      setDate(undefined);
                      setDateInput(undefined);
                      setDateError(null);
                    }}
                  >
                    Use today’s date
                  </Button>
                )
              }
            />
          </Card>
        )}
        {!invalidHistoryDate && !detail && (loading || errorContent) && (
          <AttendancePending loading={loading} errorContent={errorContent} canMark={showReview} />
        )}
        {!invalidHistoryDate && dayData && !loadError && !options.length && (
          <Card sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 1 }}>
            <EmptyContent
              title={
                history
                  ? 'No recorded trips for this date.'
                  : 'No published trips for this direction today.'
              }
              description={
                history
                  ? 'Choose another trip date.'
                  : 'Choose another direction or check the route schedule.'
              }
            />
          </Card>
        )}
        {!invalidHistoryDate && detail && stop && dayData && (
          <>
            <TripStrip detail={detail} date={dayData.date} />
            <Box sx={stopWorkspaceSx}>
              <StopList
                detail={detail}
                stop={stop}
                selectStop={selectStop}
                next={next}
                busy={busy}
              />
              <AttendanceRoster
                key={`${tripId}:${stop.id}`}
                stop={stop}
                timeZone={dayData.timeZone}
                tripContext={`${detail.trip.routeName} · ${detail.trip.tripName} · ${dayjs(dayData.date).format('DD/MM/YYYY')}`}
                riders={detail.riders.filter(
                  (rider) => (stop.isBoarding ? rider.boardingStopId : rider.dropStopId) === stop.id
                )}
                position={`Stop ${stopIndex + 1} of ${detail.stops.length}`}
                canMark={Boolean(canMark)}
                busy={busy}
                refreshing={trip.isFetching}
                errorContent={errorContent}
                focusStop={
                  stopChoice?.tripId === tripId && stopChoice?.id === stop.id && stopChoice?.focus
                }
                next={next}
                onMark={(rider, action) => mark(rider, action)}
                onException={(rider) => setException(rider.memberId)}
              />
            </Box>
          </>
        )}
      </Stack>
      {detail && reviewOpen && (
        <AttendanceReviewDrawer
          detail={detail}
          date={dayData?.date}
          canClose={Boolean(canMark)}
          busy={busy}
          onClose={() => setReview('')}
          onComplete={() => {
            completeTrip();
          }}
        />
      )}
      {activeException && stop && (
        <AttendanceExceptionDialog
          rider={activeException}
          boarding={stop.isBoarding}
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
  canMark,
}: {
  loading: boolean;
  errorContent?: React.ReactNode;
  canMark: boolean;
}) {
  return (
    <Stack
      role="region"
      aria-label={loading ? 'Loading transport attendance' : 'Transport attendance roster'}
      aria-busy={loading}
      spacing={2}
      sx={{ flex: 1, minHeight: 0, minWidth: 0 }}
    >
      {loading && (
        <Card aria-hidden variant="outlined" sx={{ p: 1, borderRadius: 2 }}>
          <FormSectionHeader icon={GlobalIcons.transportVehicle} title="Trip Overview" />
          <Skeleton width="35%" />
          <Skeleton width="55%" />
        </Card>
      )}
      <Box sx={loading ? stopWorkspaceSx : { flex: 1, minHeight: 0, display: 'grid' }}>
        {loading && (
          <Card aria-hidden variant="outlined" sx={{ p: 1, borderRadius: 2 }}>
            <FormSectionHeader icon={GlobalIcons.transportStops} title="Route Stops" />
            <Skeleton width="65%" />
            <Skeleton width="85%" />
          </Card>
        )}
        <AttendanceRoster loading={loading} errorContent={errorContent} canMark={canMark} />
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
        ? 'You need attendance access and scope covering the selected medium to view these trips.'
        : attendanceError(error, 'Transport attendance could not be loaded. Try again.').message}
    </Alert>
  );
}

function TripStrip({ detail, date }: { detail: AttendanceDetail; date: AttendanceDay['date'] }) {
  const counts = attendanceCounts(detail.riders);
  const { trip } = detail;
  return (
    <Card
      component="section"
      aria-label="Trip Overview"
      variant="outlined"
      sx={{ p: 1, borderRadius: 2, minWidth: 0 }}
    >
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        alignItems={{ lg: 'center' }}
        justifyContent="space-between"
        gap={1.5}
      >
        <Box sx={{ minWidth: 0 }}>
          <FormSectionHeader
            icon={GlobalIcons.transportVehicle}
            title={trip.routeName}
            titleTypographyProps={{ sx: { overflowWrap: 'anywhere' } }}
            descriptionTooltip="Totals cover the entire trip. On board counts students still on the bus."
            descriptionTooltipLabel="Trip Overview information"
            action={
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
            }
            description={[
              trip.tripName,
              trip.vehicle,
              dayjs(date).format('ddd, D MMM YYYY'),
              [attendanceTime(trip.startTime), attendanceTime(trip.endTime)]
                .filter(Boolean)
                .join('–'),
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        </Box>
        <Box
          component="dl"
          sx={{ m: 0, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1 }}
        >
          {(
            [
              ['Expected', counts.expected],
              ['On board', counts.onBoard],
              ['Dropped off', counts.dropped],
              ['Flagged', counts.flagged],
            ] as const
          ).map(([label, value]) => (
            <Box
              key={label}
              sx={{ px: { xs: 0.5, lg: 1.5 }, borderLeft: 1, borderColor: 'divider' }}
            >
              <Typography component="dt" variant="caption" color="text.secondary">
                {label}
              </Typography>
              <Typography
                component="dd"
                variant="subtitle1"
                color={label === 'Flagged' && value ? 'warning.dark' : 'text.primary'}
                sx={{ m: 0 }}
              >
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Stack>
    </Card>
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
        gap: 2,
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
      <Box
        component="nav"
        aria-label="Route stops"
        sx={{ display: { xs: 'none', lg: 'block' }, flex: 1, minHeight: 0, overflowY: 'auto' }}
      >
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
