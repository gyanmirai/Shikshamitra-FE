import type { StudentSummary } from 'src/redux/feeCollection/feeCollection';

import { alpha } from '@mui/material/styles';
import { Stack, Avatar, Typography } from '@mui/material';

export function StudentFeesSummaryView({ student }: { student: StudentSummary }) {
  const name = student.name?.trim() || 'Student';
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => [...part][0])
    .join('')
    .toUpperCase();
  const contact = student.mobileNo?.replace(/\d(?=(?:\D*\d){4})/g, '•');
  const classAndDivision = [student.standardName, student.divisionName].filter(Boolean).join(' / ');

  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
      <Avatar
        aria-hidden
        sx={(theme) => ({
          width: 40,
          height: 40,
          flexShrink: 0,
          bgcolor: alpha(theme.palette.success.main, 0.12),
          color: 'success.dark',
          fontWeight: 700,
          ...theme.applyStyles('dark', { color: 'success.light' }),
        })}
      >
        {initials}
      </Avatar>
      <Stack spacing={0.25} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography component="h2" variant="subtitle1">
          {name}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {classAndDivision || '—'} · GR {student.grNo || '—'} · Roll {student.rollNo || '—'}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Contact {contact || '—'}
        </Typography>
      </Stack>
    </Stack>
  );
}
