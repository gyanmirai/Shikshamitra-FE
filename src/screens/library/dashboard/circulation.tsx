import type { LibraryDashboardOverview } from 'src/redux/library/library-adapters';

import { lazy, useState, Suspense } from 'react';
import { fNumber } from 'src/utils/format-number';
import { formatDateOnly } from 'src/utils/date-only';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Stack,
  Table,
  Button,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  Typography,
} from '@mui/material';

import { metric, hasSchoolDay, hasOverdueDay } from './dashboard-date-values';

type Point = LibraryDashboardOverview['weeklyCirculation'][number];

const WeeklyChart = lazy(() => import('./weekly-chart'));

function DailyFigures({ points }: { points: Point[] }) {
  return (
    <Table size="small" aria-label="Daily circulation" sx={{ '& th, & td': { px: 1, py: 0.5 } }}>
      <TableHead>
        <TableRow>
          <TableCell>Date</TableCell>
          <TableCell align="right">Issued</TableCell>
          <TableCell align="right">Returned</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {points.map((day) => (
          <TableRow key={day.date}>
            <TableCell component="th" scope="row">
              {formatDateOnly(day.date, 'ddd, DD MMM')}
            </TableCell>
            <TableCell align="right">{metric(day.issued)}</TableCell>
            <TableCell align="right">{metric(day.returned)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Circulation({ overview }: { overview: LibraryDashboardOverview }) {
  const [showChart, setShowChart] = useState(false);
  const { circulation, weeklyCirculation, unknownIssueDateCount, unknownReturnDateCount } =
    overview;
  const dated = hasSchoolDay(overview);
  const points = dated ? weeklyCirculation : [];
  const active =
    points.every((point: Point) => point.issued != null && point.returned != null) &&
    points.some((point: Point) => point.issued || point.returned);
  const partial = unknownIssueDateCount !== 0 || unknownReturnDateCount !== 0;
  const missing = [
    unknownIssueDateCount &&
      `${fNumber(unknownIssueDateCount)} issue date${unknownIssueDateCount === 1 ? '' : 's'}`,
    unknownReturnDateCount &&
      `${fNumber(unknownReturnDateCount)} return date${unknownReturnDateCount === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(' and ');
  return (
    <FormSectionCard
      title="Circulation Overview"
      description="Last 7 days"
      sx={{ minWidth: 0, boxShadow: 'none' }}
      action={
        active && (
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            onClick={() => setShowChart(!showChart)}
          >
            {showChart ? 'Daily figures' : 'Show chart'}
          </Button>
        )
      }
    >
      <Stack spacing={1}>
        {dated && (
          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            <Typography variant="body2">
              <strong>{metric(circulation.issuesThisWeek)}</strong> issued
            </Typography>
            <Typography variant="body2">
              <strong>{metric(circulation.returnsThisWeek)}</strong> returned
            </Typography>
            <Typography variant="body2">
              <strong>{metric(circulation.activeIssues)}</strong> active loans
            </Typography>
          </Stack>
        )}
        {dated && partial && (
          <Typography variant="caption" color="text.secondary">
            Confirmed movements only.{' '}
            {missing ? `Dates to review include ${missing}.` : 'Some date evidence is unavailable.'}
          </Typography>
        )}
        {!hasOverdueDay(circulation) ? (
          <Typography variant="body2">Overdue classification unavailable.</Typography>
        ) : (
          <Typography variant="caption" color="text.secondary">
            Overdue as of {formatDateOnly(circulation.overdueAsOfDate, 'DD MMM YYYY')}
            {circulation.unknownDueDateCount
              ? ` · Due dates to review ${metric(circulation.unknownDueDateCount)}`
              : ''}
          </Typography>
        )}
        {!points.length ? (
          <Typography variant="body2" color="text.secondary">
            {dated
              ? 'No daily circulation data available.'
              : 'A confirmed school date is required for daily totals.'}
          </Typography>
        ) : !showChart || !active ? (
          <DailyFigures points={points} />
        ) : (
          <Suspense fallback={<DailyFigures points={points} />}>
            <WeeklyChart points={points} />
          </Suspense>
        )}
      </Stack>
    </FormSectionCard>
  );
}
