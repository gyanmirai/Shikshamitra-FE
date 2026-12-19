import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, IconButton, Typography } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

type ScheduleExamPreviewHeaderProps = {
  dateRange: string;
  examName: string;
  onClose: () => void;
  statusColor: 'default' | 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error';
  statusLabel: string;
};

export function ScheduleExamPreviewHeader({
  dateRange,
  examName,
  onClose,
  statusColor,
  statusLabel,
}: ScheduleExamPreviewHeaderProps) {
  return (
    <Box
      component="header"
      sx={{
        px: { xs: 2, sm: 3 },
        py: 2,
        flexShrink: 0,
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <Typography
              id="exam-preview-title"
              variant="h6"
              component="h2"
              sx={{ overflowWrap: 'anywhere' }}
            >
              {examName}
            </Typography>
            <Label color={statusColor} variant="soft">
              {statusLabel}
            </Label>
            <InfoTooltipIcon
              nearIcon
              label="Exam details information"
              title="Review scheduled subjects, timing, room assignments, and student seating status."
            />
          </Stack>

          {dateRange && (
            <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
              <Iconify icon={GlobalIcons.calendar} width={16} height={16} />
              <Typography
                variant="body2"
                sx={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}
              >
                {dateRange}
              </Typography>
            </Stack>
          )}
        </Stack>

        <IconButton
          aria-label="Close exam details"
          onClick={onClose}
          sx={{ width: 44, height: 44, color: 'text.secondary', flexShrink: 0 }}
        >
          <Iconify icon={GlobalIcons.cancel} width={20} />
        </IconButton>
      </Stack>
    </Box>
  );
}
