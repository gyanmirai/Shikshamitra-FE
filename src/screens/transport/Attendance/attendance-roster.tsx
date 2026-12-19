import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  AttendanceMark,
  AttendanceStop,
  AttendanceRider,
} from 'src/redux/transport/attendance-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { SearchNotFound } from 'src/components/search-not-found';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionHeader } from 'src/components/form-section-card';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { TableSearch } from 'src/components/customizabaleTable/components/TableSearch';
import {
  Box,
  Card,
  Stack,
  Button,
  Divider,
  Skeleton,
  Typography,
  useMediaQuery,
} from '@mui/material';

import {
  eventTime,
  riderStatus,
  attendanceTime,
  riderStatusColors,
  attendanceTimeZone,
  attendanceRowActions,
} from './attendance-model';

const studentSearchFields = ['name', 'className', 'divisionName'];
const noStudents = 'No students are assigned to this stop.';
const attendanceOptions = Object.keys(riderStatusColors).map((status) => ({
  label: status,
  value: status,
}));
const stopActionSx = {
  minHeight: { xs: 44, lg: 30 },
  '@media (any-pointer: coarse)': { minHeight: 44 },
};
const rowActionSx = {
  justifyContent: 'flex-start',
  flexShrink: 0,
  gap: 0.5,
  '& .MuiIconButton-root': { width: { xs: 44, lg: 30 }, height: { xs: 44, lg: 30 } },
  '@media (any-pointer: coarse)': {
    '& .MuiIconButton-root': { width: 44, height: 44 },
  },
};
const actionPresentation: Record<AttendanceMark, { label: string; icon: string }> = {
  Board: { label: 'Board', icon: 'mdi:check-circle-outline' },
  DropOff: { label: 'Drop off', icon: GlobalIcons.exit },
  UndoBoarding: { label: 'Undo boarding', icon: 'mdi:undo-variant' },
  UndoDropOff: { label: 'Undo drop-off', icon: 'mdi:undo-variant' },
  DidNotRide: { label: 'Mark absent', icon: 'mdi:close-circle-outline' },
  UndoDidNotRide: { label: 'Undo absence', icon: 'mdi:undo-variant' },
  Flag: { label: 'Flag for review', icon: 'mdi:flag-outline' },
  ClearFlag: { label: 'Clear flag', icon: 'mdi:flag-outline' },
};

type RosterProps = {
  loading?: false;
  stop: AttendanceStop;
  riders: AttendanceRider[];
  timeZone: string;
  tripContext: string;
  position: string;
  canMark: boolean;
  showActions: boolean;
  readOnlyReason: string;
  busy: boolean;
  refreshing: boolean;
  focusStop?: boolean;
  errorContent?: ReactNode;
  next: { label: string; run: () => void } | null;
  onMark: (rider: AttendanceRider, action: AttendanceMark) => Promise<boolean>;
  onException: (rider: AttendanceRider, action: AttendanceMark) => void;
};
type Props =
  | RosterProps
  | {
      loading?: boolean;
      stop?: undefined;
      canMark: boolean;
      showActions: boolean;
      errorContent?: ReactNode;
    };

function StudentStatus({ rider, boarding }: { rider: AttendanceRider; boarding: boolean }) {
  const status = riderStatus(rider, boarding);
  return (
    <Stack spacing={0.5} alignItems="flex-start">
      {status === 'Absent' && rider.didNotRideReason ? (
        <CustomTooltip title={rider.didNotRideReason} arrow describeChild>
          <Label color={riderStatusColors[status]} tabIndex={0}>
            {status}
          </Label>
        </CustomTooltip>
      ) : (
        <Label color={riderStatusColors[status]}>{status}</Label>
      )}
      {rider.flagReason && (
        <CustomTooltip title={rider.flagReason} arrow describeChild>
          <Label color="warning" tabIndex={0}>
            Flagged for review
          </Label>
        </CustomTooltip>
      )}
    </Stack>
  );
}

export default function AttendanceRoster(props: Props) {
  const { canMark, showActions, loading, errorContent, stop } = props;
  const roster = 'riders' in props ? props : undefined;
  const riders = roster?.riders ?? [];
  const timeZone = attendanceTimeZone(roster?.timeZone ?? 'UTC');
  const next = roster?.next;
  const busy = loading || roster?.busy;
  const boardingStop = stop?.isBoarding ?? true;
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('lg'));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const markFocus = useRef<{ row: Element; trigger: Element } | null>(null);
  const [search, setSearch] = useState('');
  const focusStop = roster?.focusStop;

  useEffect(() => {
    if (focusStop) headingRef.current?.focus();
  }, [focusStop]);

  useEffect(() => {
    if (busy || !markFocus.current) return;
    const { row, trigger } = markFocus.current;
    markFocus.current = null;
    if (document.activeElement !== trigger && document.activeElement !== document.body) return;
    const target = trigger.isConnected
      ? (trigger as HTMLElement)
      : row.querySelector<HTMLButtonElement>('[data-testid="table-action-attendance-exceptions"]');
    (row.isConnected && target ? target : (headingRef.current ?? searchRef.current))?.focus();
  }, [busy]);

  const query = search.trim().toLowerCase();
  const visible = riders.filter((rider) =>
    [rider.name, rider.className, rider.divisionName].some((part) =>
      part?.toLowerCase().includes(query)
    )
  );

  function markRider(rider: AttendanceRider, action: AttendanceMark) {
    const trigger = document.activeElement;
    const row =
      trigger?.matches(':focus-visible') && trigger.closest('tr, [data-attendance-rider]');
    if (row && trigger) markFocus.current = { row, trigger };
    roster?.onMark(rider, action);
  }

  function riderActions(rider: AttendanceRider) {
    return attendanceRowActions(rider, boardingStop).map(({ id, mark, disabledReason }) => {
      const { label, icon } = actionPresentation[mark];
      return {
        id,
        label,
        ariaLabel: `${label} ${rider.name}`,
        icon,
        tooltip: !canMark
          ? roster?.readOnlyReason
          : disabledReason || (busy ? 'Saving attendance…' : label),
        disabled: Boolean(!canMark || disabledReason || busy),
        onClick: () => {
          if (!canMark || busy || disabledReason) return;
          if (mark === 'Board' || mark === 'DropOff') markRider(rider, mark);
          else roster?.onException(rider, mark);
        },
      };
    });
  }

  function rowActions(rider: AttendanceRider) {
    if (!showActions) return null;
    return (
      <AdaptiveThreeDotsActions
        actions={riderActions(rider)}
        moreLabel={`More actions for ${rider.name}`}
        sx={rowActionSx}
      />
    );
  }

  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Student',
      rowHeader: true,
      isFilter: true,
      filterType: 'string',
      minWidth: 140,
      render: (_, rider) => <StudentName rider={rider as AttendanceRider} />,
      exportValue: (_, rider) =>
        [rider.name, rider.className, rider.divisionName].filter(Boolean).join(' · '),
    },
    {
      id: 'lastMarkedAt',
      label: 'Last mark',
      isFilter: true,
      filterType: 'dateTime',
      dateTimeZone: timeZone,
      minWidth: 144,
      render: (_, rider) => eventTime(rider.lastMarkedAt, timeZone) ?? '—',
      exportValue: (_, rider) => eventTime(rider.lastMarkedAt, timeZone),
    },
    {
      id: 'status',
      label: 'Attendance',
      isSort: false,
      isFilter: true,
      filterType: 'enum',
      enumOptions: attendanceOptions,
      sticky: true,
      stickyPosition: 'right',
      width: 156,
      exportValue: (status, rider) =>
        [status, rider.flagReason && 'Flagged for review'].filter(Boolean).join(' · '),
      render: (_, rider) => (
        <StudentStatus rider={rider as AttendanceRider} boarding={boardingStop} />
      ),
    },
    ...(showActions
      ? [
          {
            id: 'actions',
            label: 'Actions',
            isFilter: false,
            isSort: false,
            disableRowAction: true,
            excludeFromExport: true,
            align: 'left' as const,
            sticky: true,
            stickyPosition: 'right' as const,
            width: 168,
            render: (_: unknown, rider: unknown) => rowActions(rider as AttendanceRider),
          },
        ]
      : []),
  ];
  const desktopRows = riders.map((rider) => ({
    ...rider,
    status: riderStatus(rider, boardingStop),
  }));

  const heading = (
    <Box sx={{ px: 1, pt: 1, minWidth: 0 }}>
      <FormSectionHeader
        icon={GlobalIcons.prerequisites}
        title={stop?.name ?? 'Stop Roster'}
        titleTypographyProps={{ ref: headingRef, tabIndex: -1, sx: { overflowWrap: 'anywhere' } }}
        description={
          stop
            ? [roster?.position, boardingStop ? 'Boarding' : 'Drop-off', attendanceTime(stop.time)]
                .filter(Boolean)
                .join(' · ')
            : undefined
        }
        descriptionTooltip={
          canMark
            ? 'Use the row actions to record attendance or handle an exception for a student.'
            : 'Shows the boarding or drop-off outcome for each student at this stop.'
        }
        descriptionTooltipLabel="Stop Roster information"
      />
    </Box>
  );
  const footer = (
    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
      <Typography variant="caption" color="text.secondary">
        {riders.length} {riders.length === 1 ? 'student' : 'students'} at this stop
      </Typography>
      {next && (
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          onClick={next.run}
          disabled={busy}
          endIcon={<Iconify icon={GlobalIcons.arrowRight} />}
          sx={stopActionSx}
        >
          {next.label}
        </Button>
      )}
    </Stack>
  );

  return desktop ? (
    <Box
      component="section"
      aria-label="Stop Roster"
      sx={{ display: 'flex', minHeight: 0, minWidth: 0, overflow: 'hidden' }}
    >
      <CustomizableTable
        tableId="transport-attendance-roster"
        tableTitle={stop ? `Stop Roster · ${stop.name}` : 'Stop Roster'}
        headerContent={heading}
        columns={columns.map((column) => ({ ...column, headerSx: { animation: 'none' } }))}
        data={desktopRows}
        isLoading={loading}
        isRefreshing={roster?.refreshing}
        refreshIndicator="linear"
        errorContent={errorContent}
        getRowKey={(row) => row.memberId}
        showCheckbox={false}
        searchTerm={search}
        onSearchInputChange={setSearch}
        searchFieldProps={{
          placeholder: 'Search students',
          disabled: loading,
          inputRef: searchRef,
          inputProps: { 'aria-label': 'Search students' },
        }}
        searchableFields={studentSearchFields}
        exportDisabled={Boolean(loading || errorContent || !riders.length)}
        exportScope="all"
        exportContext={roster ? [roster.tripContext, `School time zone: ${timeZone}`] : undefined}
        rowsPerPageOptions={[10, 25, 50]}
        noDataText={noStudents}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
      />
    </Box>
  ) : (
    <Card
      component="section"
      aria-label="Stop Roster"
      variant="outlined"
      sx={{ minWidth: 0, borderRadius: 2 }}
    >
      {heading}
      <Box sx={{ p: 1, borderBottom: 1, borderColor: 'divider' }}>
        <TableSearch
          searchValue={search}
          onSearch={(event) => setSearch(event.target.value)}
          onClear={() => setSearch('')}
          searchFieldProps={{
            label: 'Search students',
            placeholder: '',
            sx: { width: 1 },
            disabled: loading,
            inputProps: { 'aria-label': 'Search students' },
          }}
        />
      </Box>
      {errorContent ? (
        <Box sx={{ p: 1 }}>{errorContent}</Box>
      ) : (
        <>
          <Stack divider={<Divider />}>
            {visible.map((rider) => (
              <Stack
                key={rider.memberId}
                data-attendance-rider=""
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                gap={1}
                sx={{ p: 1 }}
              >
                <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                  <StudentName rider={rider} />
                  <StudentStatus rider={rider} boarding={boardingStop} />
                  {rider.lastMarkedAt && (
                    <Typography variant="caption" color="text.secondary">
                      {eventTime(rider.lastMarkedAt, timeZone)}
                    </Typography>
                  )}
                </Stack>
                {rowActions(rider)}
              </Stack>
            ))}
          </Stack>
          {!loading &&
            !visible.length &&
            (query ? (
              <Stack alignItems="center" spacing={1} sx={{ p: 1 }}>
                <SearchNotFound
                  query={search.trim()}
                  sx={{ maxWidth: 1, overflowWrap: 'anywhere' }}
                />
                <Button
                  color="inherit"
                  size="small"
                  variant="outlined"
                  onClick={() => setSearch('')}
                  sx={{ minHeight: 44 }}
                >
                  Clear search
                </Button>
              </Stack>
            ) : (
              <EmptyContent title={noStudents} sx={{ p: 1 }} />
            ))}
          {loading ? (
            <Stack aria-hidden spacing={1} sx={{ p: 1 }}>
              <Skeleton width="70%" />
              <Skeleton width="55%" />
              <Skeleton width="60%" />
            </Stack>
          ) : (
            <Box sx={{ p: 1, borderTop: 1, borderColor: 'divider' }}>{footer}</Box>
          )}
        </>
      )}
    </Card>
  );
}

function StudentName({ rider }: { rider: AttendanceRider }) {
  const classroom = [rider.className, rider.divisionName].filter(Boolean).join(' · ');
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
        {rider.name}
      </Typography>
      {classroom && (
        <Typography variant="caption" color="text.secondary">
          {classroom}
        </Typography>
      )}
    </Box>
  );
}
