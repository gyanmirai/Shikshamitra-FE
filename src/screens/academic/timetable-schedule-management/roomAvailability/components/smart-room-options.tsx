import dayjs from 'dayjs';
import { alpha } from '@mui/material/styles';
import { Box, Typography } from '@mui/material';

import type { RoomReservation, ReservationRequirements } from '../types';

export const MatchScoreBadge = ({ score }: { score: number }) => {
  const isHigh = score >= 80;
  const isMedium = score >= 60;
  const color = isHigh ? 'success.main' : isMedium ? 'warning.main' : 'text.secondary';

  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.25,
        py: 0.5,
        borderRadius: 1,
        bgcolor: (theme) => {
          if (isHigh) return alpha(theme.palette.success.main, 0.08);
          if (isMedium) return alpha(theme.palette.warning.main, 0.08);
          return alpha(theme.palette.text.secondary, 0.08);
        },
        border: 1,
        borderColor: (theme) => {
          if (isHigh) return alpha(theme.palette.success.main, 0.16);
          if (isMedium) return alpha(theme.palette.warning.main, 0.16);
          return alpha(theme.palette.text.secondary, 0.16);
        },
      }}
    >
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: color }} />
      <Typography sx={{ fontSize: 11, fontWeight: 700, color, lineHeight: 1 }}>
        {score}% Match
      </Typography>
    </Box>
  );
};

export const defaultRequirements: ReservationRequirements = {
  reservationType: 'class',
  purpose: '',
  date: dayjs().format('YYYY-MM-DD'),
  startTime: '09:00',
  endTime: '09:45',
  lectureSlot: '',
  requiredCapacity: 0,
  preferredBuilding: 'all',
  roomType: 'all',
  requiredFacilities: [],
  reservedFor: '',
  subject: '',
  teacherName: '',
  priority: 'normal',
  isRecurring: false,
  recurringConfig: {
    repeatType: 'daily',
    repeatDays: [],
    untilDate: dayjs().add(1, 'month').format('YYYY-MM-DD'),
    excludeHolidays: true,
    excludeExamDays: false,
    skipConflictDates: false,
  },
  remarks: '',
  aiCommand: '',
};

export const CAPACITY_FILTER_OPTIONS = [
  { value: 0, label: 'Any capacity' },
  { value: 20, label: '20+ seats' },
  { value: 40, label: '40+ seats' },
  { value: 60, label: '60+ seats' },
  { value: 100, label: '100+ seats' },
];

export const MATCH_SCORE_FILTER_OPTIONS = [
  { value: 0, label: 'Any match score' },
  { value: 60, label: '60%+ match' },
  { value: 80, label: '80%+ match' },
  { value: 90, label: '90%+ match' },
  { value: 100, label: '100% match' },
];

export interface SmartRoomReservationDrawerProps {
  open: boolean;
  prefilledRoom?: { roomId: string; roomName: string } | null;
  prefillDate?: string;
  onClose: () => void;
  onSuccess?: (reservation: RoomReservation) => void;
}
