import { Typography } from '@mui/material';
import { formatDateOnly } from 'src/utils/date-only';

type Props = {
  id: string;
  enrollmentDate: string;
};

export function GradeEntryLateAdmission({ id, enrollmentDate }: Props) {
  return (
    <Typography id={id} variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
      Enrolled on {formatDateOnly(enrollmentDate)}, after this exam. Marks and attendance are disabled.
    </Typography>
  );
}
