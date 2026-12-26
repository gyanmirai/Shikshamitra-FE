'use client';

import { RouterLink } from 'src/routes/components';
import { Box, Link, Stack, Typography } from '@mui/material';

import { describeSegments } from './segment-bar';
import { formatWeekday, formatDayMonth } from './format';

import type { StripDay } from './day-strip';

/** The numbers behind a day strip, for anyone who cannot hover over its columns. */
export function DayCounts({
  days,
  dayHref,
}: {
  days: StripDay[];
  dayHref?: (date: string) => string;
}) {
  return (
    <Box component="details">
      <Typography
        component="summary"
        variant="body2"
        sx={{ py: 1, width: 'fit-content', cursor: 'pointer' }}
      >
        View daily counts
      </Typography>
      <Stack component="ul" spacing={0.75} sx={{ pl: 2.5, my: 0.5 }}>
        {days.map((day) => {
          const name = `${formatWeekday(day.date)} ${formatDayMonth(day.date)}`;
          return (
            <Typography component="li" variant="body2" key={day.date}>
              {dayHref ? (
                <Link
                  component={RouterLink}
                  href={dayHref(day.date)}
                  color="inherit"
                  underline="always"
                >
                  {name}
                </Link>
              ) : (
                name
              )}
              : {day.note ?? describeSegments(day.segments)}
            </Typography>
          );
        })}
      </Stack>
    </Box>
  );
}
