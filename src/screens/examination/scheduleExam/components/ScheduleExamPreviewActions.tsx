import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { examScheduledStatus } from 'src/enums/exam-scheduled-status';

import type { ExamPreview } from '../type';

type ScheduleExamPreviewActionsProps = {
  canEdit?: boolean;
  exam: ExamPreview;
  onEdit?: (exam: ExamPreview) => void;
  onPublish?: (exam: ExamPreview) => void;
  onViewTimetable?: (exam: ExamPreview) => void;
};

export function ScheduleExamPreviewActions({
  canEdit,
  exam,
  onEdit,
  onPublish,
  onViewTimetable,
}: ScheduleExamPreviewActionsProps) {
  const isPending = Number(exam?.status) === examScheduledStatus.Pending;
  if (!onViewTimetable && !(isPending && ((canEdit && onEdit) || onPublish))) return null;

  return (
    <Box
      component="footer"
      sx={{
        px: { xs: 2, sm: 3 },
        py: 1.75,
        flexShrink: 0,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 1,
        borderTop: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      {onViewTimetable && (
        <Button
          size="small"
          variant={isPending && onPublish ? 'outlined' : 'contained'}
          startIcon={<Iconify icon={GlobalIcons.eye} />}
          onClick={() => onViewTimetable(exam)}
        >
          View timetable
        </Button>
      )}
      {canEdit && onEdit && isPending && (
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.edit} />}
          onClick={() => onEdit(exam)}
        >
          Edit
        </Button>
      )}
      {onPublish && isPending && (
        <Button
          size="small"
          color="inherit"
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.publish} />}
          onClick={() => onPublish(exam)}
        >
          Publish exam
        </Button>
      )}
    </Box>
  );
}
