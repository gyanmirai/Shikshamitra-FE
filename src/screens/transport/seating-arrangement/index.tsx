'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  SeatChange,
  SeatOccupancy,
  SeatingTiming,
  SeatingStudent,
  SeatCoordinate,
} from 'src/redux/transport/seating-api';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useState, Suspense } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { skipToken } from '@reduxjs/toolkit/query';
import { Scrollbar } from 'src/components/scrollbar';
import CustomDialog from 'src/components/customDialog';
import useMediaQuery from '@mui/material/useMediaQuery';
import { shikshaMitraToast } from 'src/components/toast';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { EmptyContent } from 'src/components/empty-content';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { transportPaths } from 'src/constants/transport-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionHeader } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useChangeSeatMutation,
  useGetSeatingRoutesQuery,
  useGetSeatingHistoryQuery,
  useGetSeatingWorkspaceQuery,
} from 'src/redux/transport/seating-api';
import {
  Box,
  Card,
  Grid,
  Alert,
  Stack,
  Table,
  Button,
  TableRow,
  MenuItem,
  Skeleton,
  TableBody,
  TableCell,
  TableHead,
  TextField,
  Typography,
  TableContainer,
} from '@mui/material';

import { memberCodeColumn } from '../components/member-code-column';
import { TransportDrawer } from '../components/transport-form-drawer';
import { settingsActionColumn } from '../settings/settings-action-column';
import WorkspaceSeatPanel, { SeatDirectionControl } from './workspace-seat-panel';
import { seatLayoutRows, seatLayoutCapacity } from '../seat-layouts/seat-layout-model';
import {
  ownSeat,
  seatLabel,
  sameVehicle,
  seatingError,
  timingsForScope,
  buildSeatChange,
  buildSwapOptions,
  scopedSeatChoices,
} from './seating-model';

import type { SeatScope, SwapDirection, SeatSelectionDraft } from './seating-model';

type SwapDecision = {
  student: SeatingStudent;
  other: SeatingStudent;
  scope: SeatScope;
  options: Partial<Record<SeatScope, SwapDirection[]>>;
};

function Heading() {
  return (
    <CustomBreadcrumbs
      heading="Seating Arrangement"
      description="Assign and manage individual seats for approved transport students."
      links={[
        { name: 'Transport', href: transportPaths.dashboard },
        { name: 'Seating Arrangement' },
      ]}
    />
  );
}

function HistoryDrawer({
  academicYearId,
  student,
  onClose,
}: {
  academicYearId: string;
  student: SeatingStudent;
  onClose: () => void;
}) {
  const history = useGetSeatingHistoryQuery({ academicYearId, assignmentId: student.assignmentId });
  return (
    <TransportDrawer
      title="Seat Assignment History"
      description={`Seat assignments for ${student.name}.`}
      onClose={onClose}
      wide
    >
      <Box sx={{ flex: 1, minHeight: 0, p: 2 }}>
        <CustomizableTable
          tableId="transport-seat-history"
          tableTitle="Seat assignment history"
          data={(history.currentData ?? []).map((row) => ({
            ...row,
            seat:
              seatLayoutRows(row.definition)
                .flat()
                .find((cell) => cell.row === row.row && cell.position === row.position)?.label ??
              '—',
            from: dayjs(row.effectiveFrom).format('DD-MM-YYYY'),
            to: row.effectiveTo ? dayjs(row.effectiveTo).format('DD-MM-YYYY') : 'Current',
          }))}
          columns={[
            { id: 'routeName', label: 'Route' },
            { id: 'direction', label: 'Direction' },
            { id: 'vehicleName', label: 'Vehicle' },
            { id: 'seat', label: 'Seat' },
            { id: 'from', label: 'From' },
            { id: 'to', label: 'To' },
          ]}
          getRowKey={(row) => row.id}
          isLoading={history.isFetching && !history.currentData}
          isPagination
          isSearch
          showColumns
          errorContent={
            history.isError ? (
              <Alert
                severity="error"
                action={<Button onClick={() => history.refetch()}>Retry</Button>}
              >
                Could not load seat history.
              </Alert>
            ) : undefined
          }
          noDataText="No seat assignment history."
        />
      </Box>
    </TransportDrawer>
  );
}

function Workspace({
  academicYearId,
  startDate,
  endDate,
}: {
  academicYearId: string;
  startDate?: string;
  endDate?: string;
}) {
  const params = useSearchParams();
  const theme = useTheme();
  const compactWorkspace = useMediaQuery(theme.breakpoints.down('xl'));
  const [routeId, setRouteId] = useState(params.get('routeId') ?? '');
  const [tripId, setTripId] = useState(params.get('tripId') ?? '');
  const requestedDirection = params.get('direction');
  const [date, setDate] = useState(() => {
    const requested = params.get('date');
    const today = dayjs().format('YYYY-MM-DD');
    return requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) && dayjs(requested).isValid()
      ? requested
      : startDate && today < startDate
        ? startDate
        : endDate && today > endDate
          ? endDate
          : today;
  });
  const [studentId, setStudentId] = useState(params.get('assignmentId') ?? '');
  const [selections, setSelections] = useState<SeatSelectionDraft[]>([]);
  const [scope, setScope] = useState<SeatScope>(
    requestedDirection === 'Drop' ? 'Drop' : requestedDirection === 'Both' ? 'Both' : 'Pickup'
  );
  const [linked, setLinked] = useState(false);
  const [candidate, setCandidate] = useState<SeatCoordinate>();
  const [expanded, setExpanded] = useState(false);
  const [swapOnly, setSwapOnly] = useState(false);
  const [swapDecision, setSwapDecision] = useState<SwapDecision>();
  const [filter, setFilter] = useState('all');
  const [history, setHistory] = useState<SeatingStudent>();
  const [confirm, setConfirm] = useState<{ title: string; message: string; body: SeatChange }>();
  const [discard, setDiscard] = useState<() => void>();
  const [changeSeat, mutation] = useChangeSeatMutation();
  const routes = useGetSeatingRoutesQuery({ academicYearId });
  const actualRoute = routes.currentData?.some((route) => route.routeId === routeId)
    ? routeId
    : (routes.currentData?.[0]?.routeId ?? '');
  const validDate = !!date && (!startDate || date >= startDate) && (!endDate || date <= endDate);
  const query = useGetSeatingWorkspaceQuery(
    actualRoute && validDate
      ? { academicYearId, routeId: actualRoute, effectiveDate: date }
      : skipToken,
    { refetchOnFocus: true, refetchOnReconnect: true, refetchOnMountOrArgChange: true }
  );
  const workspace = query.currentData;
  const primary =
    workspace?.timings.find((timing) => timing.tripId === tripId) ??
    workspace?.timings.find((timing) => timing.direction === requestedDirection) ??
    workspace?.timings[0];
  const students =
    workspace?.students.filter(
      (student) => primary && student.eligibleTripIds.includes(primary.tripId)
    ) ?? [];
  const selected = students.find((student) => student.assignmentId === studentId);
  const writable = Boolean(
    workspace?.canEdit && !query.isFetching && !query.isError && !mutation.isLoading
  );
  const eligibleTimings =
    workspace?.timings.filter((timing) => selected?.eligibleTripIds.includes(timing.tripId)) ?? [];
  const readyTimings = eligibleTimings.filter((timing) => timing.layout && !timing.setupIssue);
  const scopedTimings = timingsForScope(readyTimings, scope);
  const validScope = scopedTimings.length === (scope === 'Both' ? 2 : 1);
  const changeSelections =
    selected && validScope
      ? buildSeatChange(scopedTimings, selections, selected.assignmentId)
      : null;
  const isMoving = Boolean(
    selected && scopedTimings.some((timing) => ownSeat(timing, selected.assignmentId))
  );
  const selectionDirty = Boolean(selections.length || candidate);
  const nextStudent =
    primary && selected
      ? [
          ...students.slice(students.indexOf(selected) + 1),
          ...students.slice(0, students.indexOf(selected)),
        ].find((student) => !ownSeat(primary, student.assignmentId))
      : undefined;
  const currentRows = students.map((student) => {
    const allocation = primary ? ownSeat(primary, student.assignmentId) : undefined;
    return {
      ...student,
      classDivision: [student.className, student.divisionName].filter(Boolean).join('-') || '—',
      stop: (primary?.direction === 'Drop' ? student.dropStop : student.pickupStop) ?? '—',
      seat: allocation && primary ? seatLabel(primary, allocation) : 'Unassigned',
    };
  });
  const rows = currentRows.filter(
    (row) =>
      filter === 'all' ||
      (filter === 'assigned' ? row.seat !== 'Unassigned' : row.seat === 'Unassigned')
  );

  const resetSelection = () => {
    setStudentId('');
    setSelections([]);
    setCandidate(undefined);
    setSwapOnly(false);
    setExpanded(false);
  };
  const navigation = useUnsavedNavigation(selectionDirty, {
    guardContextChanges: true,
    blockNavigation: mutation.isLoading,
    onNavigationApproved: resetSelection,
  });
  const scopeChange = (action: () => void) => {
    if (mutation.isLoading) return;
    if (selectionDirty)
      setDiscard(() => () => {
        setSelections([]);
        setCandidate(undefined);
        action();
      });
    else action();
  };
  const updateUrl = (values: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    Object.entries(values).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key)
    );
    window.history.replaceState(
      null,
      '',
      `${transportPaths.seatingArrangement}?${next.toString()}`
    );
  };
  const startSelection = (student: SeatingStudent, firstSeat?: SeatCoordinate) => {
    if (!primary) return;
    const eligible = (workspace?.timings ?? []).filter(
      (timing) =>
        student.eligibleTripIds.includes(timing.tripId) && timing.layout && !timing.setupIssue
    );
    const current = ownSeat(primary, student.assignmentId);
    let nextScope: SeatScope =
      !eligible.some((timing) => ownSeat(timing, student.assignmentId)) && sameVehicle(eligible)
        ? 'Both'
        : (eligible.find((timing) => timing.tripId === primary.tripId) ?? eligible[0] ?? primary)
            .direction;
    let nextLinked = nextScope === 'Both' && sameVehicle(eligible);
    let nextDrafts: SeatSelectionDraft[] = [];
    if (firstSeat && !current) {
      nextDrafts = scopedSeatChoices(
        timingsForScope(eligible, nextScope),
        [],
        primary,
        firstSeat,
        student.assignmentId,
        nextLinked
      );
      if (!nextDrafts.length && nextScope === 'Both') {
        nextScope = primary.direction;
        nextLinked = false;
        nextDrafts = scopedSeatChoices(
          [primary],
          [],
          primary,
          firstSeat,
          student.assignmentId,
          false
        );
      }
    }
    setStudentId(student.assignmentId);
    setScope(nextScope);
    setLinked(nextLinked);
    setSelections(nextDrafts);
    setCandidate(undefined);
    setSwapOnly(false);
    if (compactWorkspace && eligible.length) setExpanded(true);
  };
  const selectStudent = (student: SeatingStudent) => {
    if (student.assignmentId === studentId || mutation.isLoading) return;
    if (candidate && !selected && primary && !ownSeat(primary, student.assignmentId)) {
      startSelection(student, candidate);
      return;
    }
    scopeChange(() => startSelection(student));
  };
  const changeScope = (next: SeatScope) =>
    scopeChange(() => {
      setScope(next);
      setLinked(next === 'Both' && sameVehicle(readyTimings));
      setSelections([]);
    });

  const save = async (body: SeatChange, advance = false) => {
    if (!writable) return;
    try {
      await changeSeat({ academicYearId, body }).unwrap();
      shikshaMitraToast.success({
        avoidBottomActions: true,
        message:
          body.operation === 'Release'
            ? 'Seat released.'
            : body.operation === 'Swap'
              ? 'Seats swapped.'
              : body.selections.some((seat) => seat.expectedAllocationId)
                ? 'Seat moved.'
                : 'Seat assignment saved.',
      });
      setSelections([]);
      setCandidate(undefined);
      setConfirm(undefined);
      setSwapDecision(undefined);
      setSwapOnly(false);
      if (advance && nextStudent) startSelection(nextStudent);
    } catch (error) {
      shikshaMitraToast.error({ message: seatingError(error), avoidBottomActions: true });
      if ((error as { data?: { errorCode?: string } })?.data?.errorCode === 'TR:Seating:120002') {
        setSwapDecision(undefined);
        setConfirm(undefined);
      }
      query.refetch();
    }
  };
  const release = (student: SeatingStudent) => {
    const layout = primary?.layout;
    if (!primary || !layout) return;
    const allocation = ownSeat(primary, student.assignmentId);
    if (!allocation) return;
    scopeChange(() =>
      setConfirm({
        title: 'Release Seat',
        message: `Release ${seatLabel(primary, allocation)} for ${student.name}? Transport remains active.`,
        body: {
          assignmentId: student.assignmentId,
          effectiveDate: date,
          operation: 'Release',
          selections: [
            {
              ...allocation,
              tripId: primary.tripId,
              layoutId: layout.id,
              expectedAllocationId: allocation.allocationId,
            },
          ],
        },
      })
    );
  };
  const swap = (timing: SeatingTiming, target: SeatOccupancy) => {
    if (!selected || !target.allocationId) return;
    const other = workspace?.students.find(
      (student) => student.assignmentId === target.assignmentId
    );
    if (!other) return;
    const options = buildSwapOptions(workspace?.timings ?? [], selected, other);
    if (!options[timing.direction]) return;
    scopeChange(() =>
      setSwapDecision({
        student: selected,
        other,
        options,
        scope: scope === 'Both' && options.Both ? 'Both' : timing.direction,
      })
    );
  };
  const handleSeatClick = (timing: SeatingTiming, seat: SeatCoordinate) => {
    if (!writable) return;
    const occupied = timing.occupied.find(
      (item) => item.row === seat.row && item.position === seat.position
    );
    if (!selected) {
      if (occupied) {
        const owner = workspace?.students.find(
          (student) => student.assignmentId === occupied.assignmentId
        );
        if (owner) selectStudent(owner);
      } else setCandidate(seat);
      return;
    }
    if (occupied && occupied.assignmentId !== selected.assignmentId) {
      swap(timing, occupied);
      return;
    }
    if (swapOnly) return;
    setSelections((previous) =>
      scopedSeatChoices(
        scopedTimings,
        previous,
        timing,
        seat,
        selected.assignmentId,
        linked && scope === 'Both' && sameVehicle(scopedTimings)
      )
    );
  };
  const columns: IColumn[] = [
    { id: 'name', label: 'Student', rowHeader: true, minWidth: 140 },
    memberCodeColumn,
    { id: 'classDivision', label: 'Class', minWidth: 75 },
    { id: 'stop', label: 'Stop', minWidth: 100 },
    {
      id: 'seat',
      label: 'Seat',
      width: 120,
      minWidth: 120,
      sticky: true,
      stickyPosition: 'right',
      render: (value) => (
        <Label color={value === 'Unassigned' ? 'default' : 'success'}>{value}</Label>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      ...settingsActionColumn(3),
      sticky: true,
      stickyPosition: 'right',
      render: (_, row) => {
        const student = row as unknown as SeatingStudent;
        const assigned = primary && ownSeat(primary, student.assignmentId);
        return (
          <AdaptiveThreeDotsActions
            moreLabel={`Seat actions for ${student.name}`}
            actions={[
              ...(writable && primary?.layout && !primary.setupIssue
                ? [
                    {
                      id: 'edit',
                      label: assigned ? 'Move seat' : 'Assign seat',
                      icon: assigned ? 'mdi:arrow-right-bold-outline' : GlobalIcons.addIcon,
                      onClick: () => selectStudent(student),
                    },
                  ]
                : []),
              ...(writable && assigned
                ? [
                    {
                      id: 'release',
                      label: 'Release seat',
                      icon: GlobalIcons.cancel,
                      onClick: () => release(student),
                    },
                  ]
                : []),
              {
                id: 'history',
                label: 'Seat history',
                icon: GlobalIcons.clock,
                onClick: () => setHistory(student),
              },
            ]}
          />
        );
      },
    },
  ];
  const assignedCount = primary?.occupied.length ?? 0;
  const physicalCapacity =
    primary?.layout && seatLayoutCapacity(primary.layout.definition).physical;
  const seatPanel = primary && (
    <Stack spacing={1.5}>
      {!workspace?.canEdit && (
        <Typography variant="body2" color="text.secondary">
          Read-only seating arrangement.
        </Typography>
      )}
      <WorkspaceSeatPanel
        primary={primary}
        timings={eligibleTimings}
        students={workspace?.students ?? []}
        student={selected}
        scope={scope}
        linked={linked}
        drafts={selections}
        candidate={candidate}
        writable={writable}
        expanded={expanded}
        swapOnly={swapOnly}
        onSwapModeChange={(next) => scopeChange(() => setSwapOnly(next))}
        onScopeChange={changeScope}
        onLinkedChange={(next) => {
          if (next) scopeChange(() => setLinked(true));
          else setLinked(false);
        }}
        onSeatClick={handleSeatClick}
      />
    </Stack>
  );
  const submitSeat = (advance = false) => {
    if (!selected || !changeSelections) return;
    save(
      {
        assignmentId: selected.assignmentId,
        effectiveDate: date,
        operation: 'Assign',
        selections: changeSelections,
      },
      advance
    );
  };
  const seatFooter = (selected || candidate) && (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      flexWrap="wrap"
      justifyContent="flex-end"
      sx={{ p: 1.5, borderTop: 1, borderColor: 'divider', flexShrink: 0 }}
    >
      {!!selected && !!selections.length && !changeSelections && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ mr: 'auto', alignSelf: 'center' }}
        >
          Choose a valid changed seat for the selected direction or directions.
        </Typography>
      )}
      <Button
        color="inherit"
        variant="outlined"
        disabled={mutation.isLoading}
        startIcon={<Iconify icon={GlobalIcons.cancel} />}
        onClick={() => scopeChange(resetSelection)}
      >
        Cancel
      </Button>
      {selected && !isMoving && !swapOnly && (
        <Button
          color="inherit"
          variant="outlined"
          disabled={
            !writable ||
            !changeSelections ||
            !nextStudent ||
            !changeSelections.some((seat) => seat.tripId === primary?.tripId)
          }
          onClick={() => submitSeat(true)}
        >
          Assign &amp; next
        </Button>
      )}
      {selected && !swapOnly && (
        <Button
          variant="contained"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.tick} />}
          loading={mutation.isLoading}
          disabled={!writable || !changeSelections}
          onClick={() => submitSeat()}
        >
          {isMoving ? 'Move seat' : 'Assign seat'}
        </Button>
      )}
      {candidate && !selected && expanded && (
        <Button variant="contained" color="inherit" onClick={() => setExpanded(false)}>
          Choose student
        </Button>
      )}
    </Stack>
  );
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: { xs: 'auto', xl: 1 },
        minHeight: 0,
        gap: 1.5,
        minWidth: 0,
      }}
    >
      <Heading />
      <Card sx={{ p: 1.5, flexShrink: 0 }}>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <TextField
              select
              fullWidth
              size="small"
              required
              label="Route"
              value={actualRoute}
              disabled={routes.isFetching || routes.isError || mutation.isLoading}
              onChange={(event) =>
                scopeChange(() => {
                  setRouteId(event.target.value);
                  setTripId('');
                  resetSelection();
                  updateUrl({ routeId: event.target.value, tripId: '' });
                })
              }
            >
              {(routes.currentData ?? []).map((route) => (
                <MenuItem key={route.routeId} value={route.routeId}>
                  {route.routeName}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <TextField
              select
              fullWidth
              size="small"
              required
              label="Direction"
              value={primary?.tripId ?? ''}
              disabled={!workspace || query.isFetching || mutation.isLoading}
              onChange={(event) =>
                scopeChange(() => {
                  setTripId(event.target.value);
                  resetSelection();
                  updateUrl({ tripId: event.target.value });
                })
              }
            >
              {(workspace?.timings ?? []).map((timing) => (
                <MenuItem key={timing.tripId} value={timing.tripId}>
                  {timing.direction}
                  {workspace!.timings.filter((item) => item.direction === timing.direction).length >
                  1
                    ? ` · ${timing.name}`
                    : ''}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <TextField
              fullWidth
              size="small"
              label="Vehicle"
              value={primary?.vehicleName ?? ''}
              disabled
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <DatePicker
              label="Effective date"
              disabled={mutation.isLoading}
              format="DD-MM-YYYY"
              value={date ? dayjs(date) : null}
              minDate={startDate ? dayjs(startDate) : undefined}
              maxDate={endDate ? dayjs(endDate) : undefined}
              onChange={(value, context) => {
                if (value && !context.validationError)
                  scopeChange(() => {
                    const next = value.format('YYYY-MM-DD');
                    setDate(next);
                    resetSelection();
                    updateUrl({ date: next });
                  });
              }}
              slotProps={{
                textField: { fullWidth: true, size: 'small', required: true, error: !validDate },
              }}
            />{' '}
          </Grid>
        </Grid>
      </Card>
      {routes.isError || query.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => (routes.isError ? routes.refetch() : query.refetch())}
            >
              Retry
            </Button>
          }
        >
          Could not load seating arrangement.
        </Alert>
      ) : validDate &&
        ((routes.isFetching && !routes.currentData) || (query.isFetching && !workspace)) ? (
        <Skeleton variant="rounded" sx={{ flex: 1, minHeight: 200 }} />
      ) : !primary ? (
        <Card sx={{ flex: 1 }}>
          <EmptyContent
            title={
              !actualRoute ? 'No published routes available' : 'No published timings available'
            }
            description="Complete Routes & Stops setup to manage seats."
          />
        </Card>
      ) : (
        <>
          <Card sx={{ p: 1.5, flexShrink: 0 }}>
            <Grid container spacing={1.5}>
              {[
                ['Student capacity', primary.studentCapacity],
                ['Assigned', assignedCount],
                ['Available', Math.max(0, primary.studentCapacity - assignedCount)],
                ['Unassigned students', Math.max(0, primary.approvedStudentCount - assignedCount)],
              ].map(([label, count], index) => (
                <Grid
                  key={label}
                  size={{ xs: 6, sm: 3 }}
                  sx={{ borderLeft: { sm: index ? 1 : 0 }, borderColor: 'divider', pl: 1.5 }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {label}
                  </Typography>
                  <Typography variant="h5">{count}</Typography>
                </Grid>
              ))}
            </Grid>
          </Card>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                xl: 'minmax(0, 1fr) minmax(0, 1fr)',
              },
              gap: 1.5,
              flex: { xs: '1 0 auto', xl: 1 },
              minHeight: 0,
            }}
          >
            <Card
              sx={{
                display: 'flex',
                flexDirection: 'column',
                minHeight: { xs: 440, xl: 0 },
                minWidth: 0,
                overflow: 'hidden',
              }}
            >
              <Box sx={{ p: 1.5 }}>
                <FormSectionHeader
                  title="Students"
                  icon="mdi:account-group-outline"
                  descriptionTooltip="Select an approved student to assign or move a seat."
                  action={
                    <TextField
                      select
                      size="small"
                      label="Status"
                      value={filter}
                      sx={{ minWidth: 130 }}
                      onChange={(event) => setFilter(event.target.value)}
                    >
                      <MenuItem value="all">All students</MenuItem>
                      <MenuItem value="assigned">Assigned</MenuItem>
                      <MenuItem value="unassigned">Unassigned</MenuItem>
                    </TextField>
                  }
                />
              </Box>
              <Box
                sx={{
                  flex: 1,
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
              >
                <CustomizableTable
                  tableId="transport-seating-students"
                  tableTitle="Transport students"
                  data={rows}
                  columns={columns}
                  getRowKey={(row) => row.assignmentId}
                  getRowAction={(row) => ({
                    label: `Select ${row.name}`,
                    onClick: () => selectStudent(row as unknown as SeatingStudent),
                  })}
                  rowProps={(row) => ({ selected: row.assignmentId === studentId })}
                  isSearch
                  searchableFields={['name', 'memberCode', 'classDivision', 'stop', 'seat']}
                  isPagination
                  showColumns
                  showExport
                  showFullScreen
                  isRefreshing={query.isFetching && !!workspace}
                  noDataText="No approved students for this timing."
                  wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
                  tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
                />
              </Box>
            </Card>
            <Card
              sx={{
                minHeight: { xs: 440, xl: 0 },
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <Box sx={{ p: 1.5 }}>
                <FormSectionHeader
                  title="Seat Layout"
                  icon="mdi:bus"
                  descriptionTooltip="Choose an available student seat. Staff and unavailable positions cannot be assigned to students."
                  action={
                    primary.layout && (
                      <Button
                        size="small"
                        color="inherit"
                        variant="outlined"
                        startIcon={<Iconify icon={GlobalIcons.fullPreview} />}
                        onClick={() => setExpanded(true)}
                      >
                        Expand map
                      </Button>
                    )
                  }
                />
                {physicalCapacity != null && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.5 }}
                  >
                    {physicalCapacity} physical seats · {primary.studentCapacity} student capacity
                  </Typography>
                )}
              </Box>
              <Scrollbar
                sx={{ flex: 1, minHeight: 0, p: 1.5, borderTop: 1, borderColor: 'divider' }}
              >
                {!expanded && seatPanel}
              </Scrollbar>
              {!expanded && seatFooter}
            </Card>
          </Box>
        </>
      )}
      {expanded && primary && (
        <CustomDialog
          fullScreen
          open
          hasForm={false}
          guardUnsavedChanges={false}
          title="Seat Layout"
          titleIcon={<Iconify icon="mdi:bus" />}
          closeButtonLabel="Exit full screen"
          disableClose={mutation.isLoading}
          handleClose={() => setExpanded(false)}
        >
          <Box sx={{ maxWidth: 1050, width: '100%', mx: 'auto', p: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {primary.vehicleName} · {dayjs(date).format('DD-MM-YYYY')}
            </Typography>
            {seatPanel}
            {seatFooter}
          </Box>
        </CustomDialog>
      )}
      {navigation.confirmation}
      {confirm && (
        <ConfirmDialog
          open
          title={confirm.title}
          content={confirm.message}
          icon="warning"
          onClose={() => setConfirm(undefined)}
          action={
            <Button
              color="inherit"
              variant="contained"
              loading={mutation.isLoading}
              onClick={() => save(confirm.body)}
            >
              Release seat
            </Button>
          }
        />
      )}
      {swapDecision && (
        <ConfirmDialog
          open
          maxWidth="sm"
          title="Swap Seats"
          icon="warning"
          onClose={() => setSwapDecision(undefined)}
          content={
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                {routes.currentData?.find((item) => item.routeId === actualRoute)?.routeName}
                {' · '}
                {(swapDecision.options[swapDecision.scope] ?? [])[0]?.timing.vehicleName}
                {' · Effective date '}
                {dayjs(date).format('DD-MM-YYYY')}
              </Typography>
              <SeatDirectionControl
                value={swapDecision.scope}
                allowed={(['Pickup', 'Drop', 'Both'] as const).filter(
                  (item) => !!swapDecision.options[item]
                )}
                onChange={(next) => setSwapDecision({ ...swapDecision, scope: next })}
                disabled={mutation.isLoading}
              />
              {!swapDecision.options.Both && (
                <Typography variant="caption" color="text.secondary">
                  Both requires assigned seats for the two students on both directions of the same
                  vehicle.
                </Typography>
              )}
              <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Student</TableCell>
                      {(swapDecision.options[swapDecision.scope] ?? []).map((row) => (
                        <TableCell key={row.timing.tripId}>{row.timing.direction} seat</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {[swapDecision.student, swapDecision.other].map((student, index) => (
                      <TableRow key={student.assignmentId}>
                        <TableCell>{student.name}</TableCell>
                        {(swapDecision.options[swapDecision.scope] ?? []).map((row) => (
                          <TableCell key={row.timing.tripId}>
                            {seatLabel(row.timing, index === 0 ? row.source : row.target)}
                            {' → '}
                            {seatLabel(row.timing, index === 0 ? row.target : row.source)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Typography variant="body2">
                {swapDecision.scope === 'Both'
                  ? 'Both directions will be updated together.'
                  : `Only the ${swapDecision.scope.toLowerCase()} seats will be exchanged.`}
              </Typography>
            </Stack>
          }
          action={
            <Button
              variant="contained"
              color="inherit"
              loading={mutation.isLoading}
              disabled={!writable || !swapDecision.options[swapDecision.scope]}
              startIcon={<Iconify icon="mdi:swap-horizontal" />}
              onClick={() =>
                save({
                  assignmentId: swapDecision.student.assignmentId,
                  effectiveDate: date,
                  operation: 'Swap',
                  selections: (swapDecision.options[swapDecision.scope] ?? []).map(
                    (row) => row.selection
                  ),
                })
              }
            >
              Swap seats
            </Button>
          }
        />
      )}
      {discard && (
        <ConfirmDialog
          open
          title="Discard unsaved seat selection?"
          content="Your seat selection has not been saved."
          icon="warning"
          onClose={() => setDiscard(undefined)}
          action={
            <Button
              color="inherit"
              variant="contained"
              onClick={() => {
                discard();
                setDiscard(undefined);
              }}
            >
              Discard changes
            </Button>
          }
        />
      )}
      {history && (
        <HistoryDrawer
          academicYearId={academicYearId}
          student={history}
          onClose={() => setHistory(undefined)}
        />
      )}
    </Box>
  );
}

export default function SeatingArrangementScreen() {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  return (
    <Suspense fallback={<Heading />}>
      {year?.id ? (
        <Workspace
          key={year.id}
          academicYearId={year.id}
          startDate={year.startDate?.slice(0, 10)}
          endDate={year.endDate?.slice(0, 10)}
        />
      ) : (
        <Stack spacing={2}>
          <Heading />
          <Alert severity="info">Select an academic year to manage seating.</Alert>
        </Stack>
      )}
    </Suspense>
  );
}
