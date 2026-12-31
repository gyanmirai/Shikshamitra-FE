'use client';

import { Box, Tooltip, Typography } from '@mui/material';

import { formatCount } from './format';
import { segmentTone, type SegmentTone } from './dashboard-tones';

export type Segment = { key: string; label: string; value: number; tone: SegmentTone };

export const describeSegments = (segments: Segment[], format = formatCount) =>
  segments
    .filter((segment) => segment.value > 0)
    .map((segment) => `${segment.label} ${format(segment.value)}`)
    .join(', ');

/** Shows how a whole splits into parts. Pair it with SegmentLegend, which carries the numbers. */
export function SegmentBar({
  segments,
  label,
  height = 12,
  format = formatCount,
}: {
  segments: Segment[];
  label: string;
  height?: number;
  format?: (value: number) => string;
}) {
  const visible = segments.filter((segment) => segment.value > 0);
  return (
    <Box
      role="img"
      aria-label={`${label}: ${describeSegments(segments, format) || 'no records'}`}
      sx={{
        height,
        gap: '2px',
        display: 'flex',
        overflow: 'hidden',
        borderRadius: 1,
        bgcolor: visible.length ? 'transparent' : 'background.neutral',
      }}
    >
      {visible.map((segment) => (
        <Tooltip key={segment.key} title={`${segment.label}: ${format(segment.value)}`}>
          <Box
            aria-hidden="true"
            sx={[{ minWidth: 4, flexBasis: 0, flexGrow: segment.value }, segmentTone[segment.tone]]}
          />
        </Tooltip>
      ))}
    </Box>
  );
}

export function SegmentLegend({
  segments,
  columns = 3,
}: {
  segments: Segment[];
  columns?: number;
}) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        rowGap: 0.75,
        columnGap: 2.5,
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: `repeat(${columns}, minmax(0, 1fr))`,
        },
      }}
    >
      {segments.map((segment) => (
        <Box
          key={segment.key}
          sx={{
            gap: 0.75,
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            py: 0.5,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box
            aria-hidden="true"
            sx={[
              { width: 9, height: 9, flexShrink: 0, borderRadius: '50%' },
              segmentTone[segment.tone],
            ]}
          />
          <Typography component="dt" variant="body2" color="text.secondary" sx={{ minWidth: 0 }}>
            {segment.label}
          </Typography>
          <Typography component="dd" variant="subtitle1" sx={{ m: 0, ml: 'auto' }}>
            {formatCount(segment.value)}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
