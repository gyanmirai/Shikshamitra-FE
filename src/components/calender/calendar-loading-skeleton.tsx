import type { ICalendarView } from 'src/types/calendar';

import { Box, Stack, Skeleton } from '@mui/material';

export function CalendarLoadingSkeleton({ view }: { view: ICalendarView }) {
  const agenda = view.startsWith('list');
  const month = view === 'dayGridMonth';
  const columns = view === 'timeGridDay' ? 1 : 7;
  const rows = month ? 6 : 8;

  return (
    <Box
      role="status"
      aria-label="Loading calendar events"
      aria-busy="true"
      sx={{
        position: 'absolute',
        inset: 0,
        bgcolor: 'background.paper',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {agenda ? (
        <Stack aria-hidden spacing={0}>
          {Array.from({ length: 6 }, (_, index) => (
            <Box key={index}>
              <Box sx={{ px: 2, py: 1, bgcolor: 'background.neutral' }}>
                <Skeleton width={112} />
              </Box>
              <Stack direction="row" alignItems="center" spacing={2} sx={{ px: 2, py: 1.5 }}>
                <Skeleton width={64} />
                <Skeleton variant="circular" width={10} height={10} />
                <Skeleton width="38%" />
              </Stack>
            </Box>
          ))}
        </Stack>
      ) : (
        <>
          <Box
            aria-hidden
            sx={{
              display: 'grid',
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              bgcolor: 'background.neutral',
              borderBottom: 1,
              borderColor: 'divider',
              py: 1.25,
            }}
          >
            {Array.from({ length: columns }, (_, index) => (
              <Skeleton key={index} width={36} sx={{ mx: 'auto' }} />
            ))}
          </Box>
          <Box
            aria-hidden
            sx={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${rows}, minmax(${month ? 96 : 44}px, 1fr))`,
            }}
          >
            {Array.from({ length: columns * rows }, (_, index) => (
              <Stack
                key={index}
                spacing={0.75}
                sx={{ p: 1, borderRight: 1, borderBottom: 1, borderColor: 'divider' }}
              >
                {month && <Skeleton width={22} />}
                {(month || index % 3 === 0) && (
                  <Skeleton variant="rounded" width="100%" height={month ? 32 : 24} />
                )}
                {month && index % 3 !== 1 && <Skeleton variant="rounded" width="85%" height={32} />}
              </Stack>
            ))}
          </Box>
        </>
      )}
    </Box>
  );
}
