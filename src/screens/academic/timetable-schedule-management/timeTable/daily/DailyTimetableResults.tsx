import type { DailyTimetableScope, DailyTimetableDivision } from 'src/redux/academicAPI/timetableApi/dailyTimetableContracts';

import { useId } from 'react';
import { EmptyContent } from 'src/components/empty-content';
import { usePopover, CustomPopover } from 'src/components/custom-popover';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetDailyTimetableInfiniteQuery } from 'src/redux/academicAPI/timetableApi/timetableManagementApi';

import { DailyTimetableSchedule } from './DailyTimetableSchedule';
import { dayNote, divisionName, scheduleRows } from './daily-timetable-model';

import type { DailyTimetableView } from './daily-timetable-model';

function DivisionDetails({
  title,
  divisions,
  showNotes = false,
}: {
  title: string;
  divisions: DailyTimetableDivision[];
  showNotes?: boolean;
}) {
  const id = useId();
  const popover = usePopover();

  return (
    <>
      <Button size="small" variant="outlined" color="inherit" onClick={popover.onOpen}
        aria-haspopup="dialog" aria-expanded={popover.open} aria-controls={popover.open ? id : undefined}
      >
        {title} ({divisions.length})
      </Button>
      <CustomPopover
        open={popover.open}
        anchorEl={popover.anchorEl}
        onClose={popover.onClose}
        slotProps={{
          arrow: { placement: 'bottom-left' },
          paper: { id, role: 'dialog', 'aria-labelledby': `${id}-title`, sx: { p: 1.5, width: 300 } },
        }}
      >
        <Typography id={`${id}-title`} component="h3" variant="subtitle2">{title}</Typography>
        <Box component="ul" tabIndex={0} aria-labelledby={`${id}-title`} sx={{
          listStyle: 'none', m: 0, mt: 0.75, p: 0, maxHeight: 'min(50dvh, 320px)', overflow: 'auto',
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
        }}>
          {divisions.map((row) => (
            <Box component="li" key={row.divisionId} sx={{ py: 0.75, borderBottom: 1, borderColor: 'divider', '&:last-child': { border: 0 }, overflowWrap: 'anywhere' }}>
              <Typography variant="body2">{divisionName(row)}</Typography>
              {showNotes && <Typography variant="caption" color="text.secondary">{dayNote(row)}</Typography>}
            </Box>
          ))}
        </Box>
      </CustomPopover>
    </>
  );
}

export function DailyTimetableResults({
  scope,
  view,
}: {
  scope: DailyTimetableScope;
  view: DailyTimetableView;
}) {
  const query = useGetDailyTimetableInfiniteQuery(scope, { refetchOnMountOrArgChange: true });
  const pages = query.currentData?.pages;

  if (query.isError && !query.isFetchNextPageError) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      >
        The daily timetable could not be loaded.
      </Alert>
    );
  }

  if (!pages) {
    return (
      <Stack spacing={1} aria-label="Loading daily timetable" role="status" aria-busy="true">
        <Skeleton variant="rounded" height={42} />
        <Skeleton variant="rounded" height={132} />
      </Stack>
    );
  }

  const divisions = Array.from(
    new Map(pages.flatMap((page) => page.items).map((row) => [row.divisionId, row])).values()
  );
  const rows = scheduleRows(divisions.filter((row) => row.periods.length > 0), view);
  const unpublished = divisions.filter((row) => row.dayType === 'noPublishedTimetable');
  const notices = divisions.filter((row) =>
    row.dayType !== 'noPublishedTimetable' && (view === 'teacher' || !row.periods.length) && dayNote(row)
  );
  const sharedNotice = notices[0] && dayNote(notices[0]);
  const hasSharedNotice = sharedNotice && notices.every((row) => dayNote(row) === sharedNotice);
  const allUnpublished = divisions.length > 0 && unpublished.length === divisions.length;
  const total = pages[0]?.totalCount ?? 0;

  return (
    <Stack spacing={1.25} aria-busy={query.isFetching} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
      {(unpublished.length > 0 || notices.length > 1) && (
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ flexShrink: 0 }}>
          {unpublished.length > 0 && <DivisionDetails title="Unpublished timetables" divisions={unpublished} />}
          {notices.length > 1 && <DivisionDetails title="Calendar notices" divisions={notices} showNotes />}
        </Stack>
      )}
      {hasSharedNotice && (
        <Alert severity="info" sx={{ flexShrink: 0 }}>
          {notices.length === 1 ? divisionName(notices[0]) : `${notices.length} divisions`} · {sharedNotice}
        </Alert>
      )}
      {rows.length > 0 ? (
        <DailyTimetableSchedule rows={rows} view={view} />
      ) : (
        <EmptyContent
          title={query.hasNextPage ? 'No Scheduled Periods in Loaded Divisions' : allUnpublished ? 'No Published Timetable' : 'No Scheduled Periods'}
          description={query.hasNextPage
            ? 'Load more divisions to continue checking this date.'
            : allUnpublished
              ? 'Published periods will appear here. Open Unpublished timetables to review the divisions.'
            : divisions.length
              ? 'Try another date or class to see scheduled periods.'
              : 'No divisions match the current selection.'}
          slotProps={{ img: { display: 'none' } }}
          sx={{ minHeight: 0, py: 3, bgcolor: 'background.neutral', borderRadius: 1.5 }}
        />
      )}
      {query.isFetchNextPageError && <Alert severity="error">More divisions could not be loaded.</Alert>}
      {query.hasNextPage && (
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" alignItems="center" justifyContent="flex-end" sx={{ flexShrink: 0 }}>
          <Typography variant="caption" color="text.secondary">
            Showing {divisions.length} of {total} divisions
          </Typography>
          <Button size="small" variant="outlined" onClick={() => query.fetchNextPage()} disabled={query.isFetching}>
            {query.isFetchingNextPage ? 'Loading divisions…' : 'Load more divisions'}
          </Button>
        </Stack>
      )}
    </Stack>
  );
}
