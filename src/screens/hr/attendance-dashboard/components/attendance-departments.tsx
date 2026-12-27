'use client';

import type { AttendanceGroup } from 'src/redux/hr/hrOperationalDashboardApi';

import { useMemo, useState } from 'react';
import { Box, Stack, Button, Typography } from '@mui/material';
import {
  SegmentBar,
  formatShare,
  formatCount,
  attendedStaff,
  expectedStaff,
  DashboardSection,
  hasScheduledStaff,
  attendanceDayState,
  attendanceSegments,
} from 'src/screens/hr/components/dashboard';

const VISIBLE_GROUPS = 8;

const describeDepartment = (group: AttendanceGroup) => {
  const state = attendanceDayState(group);
  if (state === 'all-away') return 'All on leave';
  if (state === 'not-started') return `${formatCount(group.notMarked)} not marked yet`;
  const [attended, expected] = [attendedStaff(group), expectedStaff(group)];
  return `${formatCount(attended)} of ${formatCount(expected)} present, ${formatShare(attended, expected)}`;
};
const missing = (group: AttendanceGroup) => group.absent + group.notMarked;

/** Lists the departments missing the most staff first, because those need cover soonest. */
export function AttendanceDepartments({ groups }: { groups: AttendanceGroup[] }) {
  const [showAll, setShowAll] = useState(false);
  const ranked = useMemo(
    () =>
      groups
        .filter(hasScheduledStaff)
        .sort(
          (a, b) => missing(b) - missing(a) || (a.name ?? '').localeCompare(b.name ?? '', 'en-IN')
        ),
    [groups]
  );
  const visible = showAll ? ranked : ranked.slice(0, VISIBLE_GROUPS);

  return (
    <DashboardSection
      icon="mdi:office-building-outline"
      title="By Department"
      description="Most absent or unmarked first"
      action={
        ranked.length > VISIBLE_GROUPS ? (
          <Button
            size="small"
            color="inherit"
            aria-expanded={showAll}
            onClick={() => setShowAll((value) => !value)}
          >
            {showAll ? 'Show fewer' : `Show all ${formatCount(ranked.length)}`}
          </Button>
        ) : undefined
      }
    >
      {ranked.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No department has scheduled staff on this date.
        </Typography>
      ) : (
        <Box
          component="ul"
          sx={{
            p: 0,
            m: 0,
            rowGap: 1.75,
            columnGap: 4,
            display: 'grid',
            listStyle: 'none',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          {visible.map((group) => {
            const name = group.name ?? 'No department';
            return (
              <Box component="li" key={group.name ?? ''}>
                <Stack
                  direction="row"
                  columnGap={1}
                  flexWrap="wrap"
                  justifyContent="space-between"
                  sx={{ mb: 0.75 }}
                >
                  <Typography variant="subtitle2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    {name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {describeDepartment(group)}
                  </Typography>
                </Stack>
                <SegmentBar label={name} height={8} segments={attendanceSegments(group)} />
              </Box>
            );
          })}
        </Box>
      )}
    </DashboardSection>
  );
}
