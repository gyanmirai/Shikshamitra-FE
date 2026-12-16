import {
  Box,
  Stack,
  Table,
  TableRow,
  TableCell,
  TableHead,
  TableBody,
  Typography,
  useMediaQuery,
  TableContainer,
} from '@mui/material';

import { timeKey, formatTimeRange } from './daily-timetable-model';
import { DailyTimetablePeriodCell } from './DailyTimetablePeriodCell';

import type { ScheduleRow, ScheduleEntry, DailyTimetableView } from './daily-timetable-model';

const byTime = (left: ScheduleEntry, right: ScheduleEntry) =>
  left.period.start.localeCompare(right.period.start) ||
  left.period.end.localeCompare(right.period.end);

const rowHeaderStyles = {
  position: 'sticky',
  left: 0,
  minWidth: 172,
  width: 172,
  bgcolor: 'background.paper',
  borderRight: 1,
  borderColor: 'divider',
  zIndex: 1,
} as const;

export function DailyTimetableSchedule({
  rows,
  view,
}: {
  rows: ScheduleRow[];
  view: DailyTimetableView;
}) {
  const compact = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const label = view === 'class' ? 'Daily timetable by class' : 'Daily timetable by teacher';

  if (compact) {
    return (
      <Stack component="ul" aria-label={label} spacing={1.25} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {rows.map((row) => (
          <Box component="li" key={row.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden' }}>
            <Box sx={{ px: 1.5, py: 0.75, bgcolor: 'background.neutral', overflowWrap: 'anywhere' }}>
              <Typography component="h3" variant="subtitle2">{row.name}</Typography>
              <RowNote note={row.note} />
            </Box>
            <Stack component="ul" spacing={0.75} sx={{ listStyle: 'none', m: 0, p: 1 }}>
              {[...row.entries].sort(byTime).map((entry) => (
                <Box component="li" key={entry.id} sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', alignItems: 'start', gap: 1 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ pt: 1, fontVariantNumeric: 'tabular-nums' }}>
                    {formatTimeRange(entry.period.start, entry.period.end)}
                  </Typography>
                  <DailyTimetablePeriodCell entry={entry} />
                </Box>
              ))}
            </Stack>
          </Box>
        ))}
      </Stack>
    );
  }

  const columns = Array.from(
    new Map(
      rows.flatMap((row) => row.entries).map((entry) => [timeKey(entry.period), entry] as const)
    ).entries()
  ).sort((left, right) => byTime(left[1], right[1]));
  const columnKeys = columns.map(([key]) => key);

  return (
    <TableContainer
      tabIndex={0}
      role="region"
      aria-label={`${label} grid`}
      sx={{
        flex: 1, minHeight: 0, minWidth: 0, overflow: 'auto', scrollbarGutter: 'stable',
        border: 1, borderColor: 'divider', borderRadius: 1.5,
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
      }}
    >
      <Table stickyHeader size="small" aria-label={label}>
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ ...rowHeaderStyles, bgcolor: 'background.neutral', zIndex: 3 }}>
              {view === 'class' ? 'Class and division' : 'Teacher'}
            </TableCell>
            {columns.map(([key, { period }]) => (
              <TableCell key={key} scope="col" sx={{ minWidth: 145, px: 1, bgcolor: 'background.neutral', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimeRange(period.start, period.end)}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <GridRow key={row.id} row={row} columnKeys={columnKeys} />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function GridRow({ row, columnKeys }: { row: ScheduleRow; columnKeys: string[] }) {
  const entriesByTime = new Map<string, ScheduleEntry[]>();
  row.entries.forEach((entry) => {
    const key = timeKey(entry.period);
    const entries = entriesByTime.get(key) ?? [];
    entries.push(entry);
    entriesByTime.set(key, entries);
  });

  return (
    <TableRow>
      <TableCell component="th" scope="row" sx={{ ...rowHeaderStyles, verticalAlign: 'top', overflowWrap: 'anywhere' }}>
        <Typography variant="subtitle2">{row.name}</Typography>
        <RowNote note={row.note} />
      </TableCell>
      {columnKeys.map((key) => {
        const entries = entriesByTime.get(key);
        return (
          <TableCell key={key} aria-label={entries ? undefined : 'No scheduled period'} sx={{ p: 0.5, verticalAlign: entries ? 'top' : 'middle' }}>
            {entries ? (
              <Stack spacing={0.5}>
                {entries.map((entry) => <DailyTimetablePeriodCell key={entry.id} entry={entry} />)}
              </Stack>
            ) : (
              <Box aria-hidden="true" sx={{ mx: 'auto', width: 12, borderTop: 2, borderColor: 'divider' }} />
            )}
          </TableCell>
        );
      })}
    </TableRow>
  );
}

function RowNote({ note }: { note?: string }) {
  return note ? (
    <Typography variant="caption" color="text.secondary">
      {note}
    </Typography>
  ) : null;
}
