'use client';

import { Box, Tooltip, ButtonBase, Typography } from '@mui/material';

import { segmentTone } from './dashboard-tones';
import { formatWeekday, formatDayMonth } from './format';
import { type Segment, describeSegments } from './segment-bar';

export type StripDay = {
  date: string;
  segments: Segment[];
  /** Shown instead of a column when the day has nothing to plot. */
  note?: string;
};

type DayStripProps = {
  label: string;
  days: StripDay[];
  selected?: string;
  onSelect?: (date: string) => void;
  /** Columns share one scale, so a taller column always means more staff. */
  max: number;
  height?: number;
};

/** Compact per-day columns. With onSelect it doubles as the date picker for the region above it. */
export function DayStrip({ label, days, selected, onSelect, max, height = 72 }: DayStripProps) {
  return (
    <Box
      component="ul"
      aria-label={label}
      sx={{
        p: 0,
        m: 0,
        gap: 0.5,
        display: 'grid',
        listStyle: 'none',
        gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
      }}
    >
      {days.map((day) => {
        const active = day.date === selected;
        const summary = day.note ?? (describeSegments(day.segments) || 'None');
        const name = `${formatWeekday(day.date)} ${formatDayMonth(day.date)}: ${summary}`;
        const column = (
          <>
            <Box
              aria-hidden="true"
              sx={{
                height,
                gap: '2px',
                width: 1,
                maxWidth: 24,
                mx: 'auto',
                display: 'flex',
                overflow: 'hidden',
                flexDirection: 'column-reverse',
              }}
            >
              {day.note ? (
                <Box sx={{ height: 2, borderRadius: 1, bgcolor: 'divider' }} />
              ) : (
                day.segments
                  .filter((segment) => segment.value > 0)
                  .map((segment, index, visible) => (
                    <Box
                      key={segment.key}
                      sx={[
                        {
                          minHeight: 3,
                          flexShrink: 1,
                          height: `${(segment.value / Math.max(1, max)) * 100}%`,
                          ...(index === visible.length - 1 && { borderRadius: '4px 4px 0 0' }),
                        },
                        segmentTone[segment.tone],
                      ]}
                    />
                  ))
              )}
            </Box>
            <Typography
              component="span"
              variant="caption"
              color={active ? 'text.primary' : 'text.secondary'}
              sx={{
                mt: 0.5,
                width: 1,
                display: 'block',
                textAlign: 'center',
                fontWeight: active ? 'fontWeightBold' : undefined,
              }}
            >
              {formatWeekday(day.date).slice(0, days.length > 7 ? 1 : 3)}
              <br />
              {day.date.slice(8).replace(/^0/, '')}
            </Typography>
          </>
        );
        return (
          <li key={day.date}>
            <Tooltip title={name}>
              {onSelect ? (
                <ButtonBase
                  aria-label={name}
                  aria-pressed={active}
                  onClick={() => onSelect(day.date)}
                  sx={{
                    p: 0.5,
                    width: 1,
                    borderRadius: 1,
                    flexDirection: 'column',
                    bgcolor: active ? 'action.selected' : undefined,
                    '&:hover': { bgcolor: active ? 'action.selected' : 'action.hover' },
                    '&.Mui-focusVisible': {
                      outline: '2px solid',
                      outlineOffset: -2,
                      outlineColor: 'primary.main',
                    },
                  }}
                >
                  {column}
                </ButtonBase>
              ) : (
                <Box role="img" aria-label={name} sx={{ p: 0.5 }}>
                  {column}
                </Box>
              )}
            </Tooltip>
          </li>
        );
      })}
    </Box>
  );
}
