import { Box, Stack, Divider, Typography } from '@mui/material';

import type { SubjectCapacityRow } from '../types';

interface ReviewAndLockSummaryProps {
  total: number;
  assigned: number;
  unassigned: number;
  subjectCapacity: SubjectCapacityRow[];
  preferenceMatchPct: number | null;
}

export function ReviewAndLockSummary({
  total,
  assigned,
  unassigned,
  subjectCapacity,
  preferenceMatchPct,
}: ReviewAndLockSummaryProps) {
  const summaryItems = [
    { label: 'Total students', value: total },
    { label: 'Assigned', value: assigned },
    { label: 'Unassigned', value: unassigned },
    {
      label: 'Preference match',
      value: preferenceMatchPct === null ? 'N/A' : `${preferenceMatchPct}%`,
    },
  ];

  return (
    <Stack spacing={2} divider={<Divider flexItem />}>
      <Box component="section" aria-labelledby="assignment-summary-heading">
        <Typography id="assignment-summary-heading" variant="subtitle2" sx={{ mb: 1 }}>
          Assignment summary
        </Typography>
        <Stack spacing={0.75}>
          {summaryItems.map(({ label, value }) => (
            <Stack
              key={label}
              component="article"
              aria-label={`${label}: ${value}`}
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              spacing={2}
            >
              <Typography variant="body2" color="text.secondary">
                {label}
              </Typography>
              <Typography
                variant="body2"
                fontWeight={600}
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {value}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Box>

      <Box component="section" aria-labelledby="subject-counts-heading">
        <Typography id="subject-counts-heading" variant="subtitle2" sx={{ mb: 1 }}>
          Students by elective subject
        </Typography>
        {subjectCapacity.length > 0 ? (
          <Stack spacing={0.75}>
            {subjectCapacity.map((subject) => (
              <Stack
                key={subject.subjectId}
                component="article"
                aria-label={`${subject.subjectName}: ${subject.assignedCount} ${
                  subject.assignedCount === 1 ? 'student' : 'students'
                }`}
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                spacing={2}
              >
                <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  {subject.subjectName}
                </Typography>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
                >
                  {subject.assignedCount}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No elective subject assignments are available.
          </Typography>
        )}
      </Box>
    </Stack>
  );
}
