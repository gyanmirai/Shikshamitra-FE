import type { Theme } from '@mui/material/styles';

import { Box } from '@mui/material';
import { Iconify } from 'src/components/iconify';

type IconTone = 'primary' | 'secondary' | 'info' | 'warning' | 'success' | 'error' | 'neutral';

const iconTones: Partial<Record<string, IconTone>> = {
  'mdi:comment-question-outline': 'info',
  'mdi:message-question-outline': 'info',
  'mdi:account-search-outline': 'secondary',
  'mdi:layers-triple-outline': 'secondary',
  'mdi:layers-outline': 'secondary',
  'mdi:cake-variant-outline': 'secondary',
  'mdi:book-open-variant-outline': 'secondary',
  'mdi:filter-outline': 'secondary',
  'mdi:clipboard-check-outline': 'warning',
  'mdi:clipboard-clock-outline': 'warning',
  'mdi:clipboard-alert-outline': 'warning',
  'mdi:alert-circle-outline': 'warning',
  'mdi:alert-outline': 'warning',
  'mdi:calendar-alert-outline': 'warning',
  'mdi:book-alert-outline': 'warning',
  'mdi:account-alert-outline': 'warning',
  'mdi:account-cog-outline': 'info',
  'mdi:calendar-edit-outline': 'info',
  'mdi:calendar-arrow-right': 'info',
  'mdi:calendar-account-outline': 'info',
  'mdi:account-group-outline': 'success',
  'mdi:account-check-outline': 'success',
  'mdi:account-off-outline': 'error',
};

export function studentDashboardIconSx(icon: string, tone = iconTones[icon] ?? 'primary') {
  return (theme: Theme) => ({
    bgcolor: 'transparent',
    ...(tone === 'neutral'
      ? { color: 'text.secondary' }
      : {
          color: theme.palette[tone].dark,
          ...theme.applyStyles('dark', { color: theme.palette[tone].light }),
        }),
  });
}

export function StudentDashboardIcon({
  icon,
  tone,
  size = 28,
  containerSize = size,
}: {
  icon: string;
  tone?: IconTone;
  size?: number;
  containerSize?: number;
}) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={[
        {
          display: 'grid',
          placeItems: 'center',
          width: containerSize,
          height: containerSize,
          flexShrink: 0,
        },
        studentDashboardIconSx(icon, tone),
      ]}
    >
      <Iconify icon={icon} width={size} />
    </Box>
  );
}
