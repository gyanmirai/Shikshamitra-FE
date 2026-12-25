import type { DailyTimetableCoverage } from 'src/redux/academicAPI/timetableApi/dailyTimetableContracts';

import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { Stack, Typography } from '@mui/material';

import { formatTimeRange } from './daily-timetable-model';

import type { ScheduleEntry } from './daily-timetable-model';

const coverLabels: Record<Exclude<DailyTimetableCoverage, 'scheduled'>, [string, 'info' | 'warning' | 'error']> = {
  substituted: ['Confirmed substitute', 'info'],
  awaitingAcknowledgement: ['Awaiting acknowledgement', 'warning'],
  partialCover: ['Partial cover', 'warning'],
  uncovered: ['Uncovered', 'error'],
};
const coverReviewLabel: [string, 'error'] = ['Cover needs review', 'error'];

export function DailyTimetablePeriodCell({ entry }: { entry: ScheduleEntry }) {
  const { period, divisionName, teacherRole } = entry;
  if (period.kind === 'break')
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 1, py: 0.75, border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 1 }}>
        Break
      </Typography>
    );

  const { coverageStatus, originalTeacherName, effectiveTeacherName } = period;
  const status = period.coverNeedsReview
    ? coverReviewLabel
    : coverageStatus === 'scheduled'
      ? null
      : coverLabels[coverageStatus];
  const isSubstitution = coverageStatus === 'substituted';
  const staffName = isSubstitution ? effectiveTeacherName : originalTeacherName;
  const coverageDetail =
    teacherRole === 'original' && isSubstitution && effectiveTeacherName
      ? `Covered by ${effectiveTeacherName}`
      : teacherRole !== 'original' && isSubstitution && originalTeacherName
        ? `Covering for ${originalTeacherName}`
        : null;

  return (
    <Stack
      spacing={0.25}
      alignItems="flex-start"
      sx={(theme) => {
        const channel = theme.vars.palette[status?.[1] ?? 'primary'].mainChannel;
        return {
          px: 1, py: 0.75, borderRadius: 1, overflowWrap: 'anywhere',
          borderInlineStart: '3px solid',
          borderInlineStartColor: varAlpha(channel, status ? 0.85 : 0.45),
          bgcolor: varAlpha(channel, status ? 0.11 : 0.06),
        };
      }}
    >
      <Typography component="span" variant="subtitle2">{period.subjectName || 'Subject unavailable'}</Typography>
      <Stack direction="row" columnGap={1} useFlexGap flexWrap="wrap">
        <Typography variant="caption" color="text.secondary">
          {teacherRole ? divisionName : staffName || 'Teacher unassigned'}
        </Typography>
        {period.roomName && <Typography variant="caption" color="text.secondary">{period.roomName}</Typography>}
      </Stack>
      {coverageDetail && <Typography variant="caption">{coverageDetail}</Typography>}
      {status && (
        <Label color={status[1]} sx={{ whiteSpace: 'normal', height: 'auto', minHeight: 22 }}>
          {status[0]}
        </Label>
      )}
      {coverageStatus === 'partialCover' &&
        period.cover
          .filter((cover) => cover.status === 'confirmed')
          .map((cover) => (
            <Typography key={cover.id} variant="caption">
              {formatTimeRange(cover.start, cover.end)}
            </Typography>
          ))}
    </Stack>
  );
}
