import type { LabelColor } from 'src/components/label';

import { Label } from 'src/components/label';
import { Box, Typography } from '@mui/material';
import { Iconify } from 'src/components/iconify';

import type {
  Academic360Response,
  Academic360Achievement,
  Academic360UpcomingItem,
} from '../types';

export type SuccessOverviewProps = {
  data?: Academic360Response;
};

export const severityColor = (severity?: string): 'error' | 'warning' | 'info' => {
  const s = (severity || '').toLowerCase();
  if (s.includes('urgent') || s.includes('critical') || s.includes('high')) return 'error';
  if (s.includes('important') || s.includes('attention') || s.includes('warn')) return 'warning';
  return 'info';
};

export const trendColor = (trend?: string) => {
  const normalized = (trend || '').toLowerCase();
  if (normalized.includes('improv') || normalized.includes('up')) return 'success.main';
  if (normalized.includes('declin') || normalized.includes('down') || normalized.includes('drop'))
    return 'error.main';
  return 'text.secondary';
};

const achievementIcon = (source?: string) => {
  const s = (source || '').toLowerCase();
  if (s.includes('attend')) return 'mdi:calendar-check';
  if (s.includes('exam') || s.includes('result') || s.includes('score')) return 'mdi:trophy';
  if (s.includes('homework') || s.includes('assignment')) return 'mdi:clipboard-check';
  if (s.includes('math')) return 'mdi:calculator-variant';
  if (s.includes('eng')) return 'mdi:book-open-page-variant';
  return 'mdi:star-circle';
};

export const activityTypeIcon = (type?: string) => {
  const t = (type || '').toLowerCase();
  if (t.includes('exam') || t.includes('test')) return 'mdi:file-document-edit-outline';
  if (t.includes('assign')) return 'mdi:clipboard-text-outline';
  if (t.includes('home')) return 'mdi:home-edit-outline';
  if (t.includes('proj')) return 'mdi:folder-star-outline';
  return 'mdi:calendar-clock';
};

export const formatActivityDate = (dateStr?: string) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

export const activityStatusColor = (item: Academic360UpcomingItem): LabelColor => {
  if (
    item.isOverdue ||
    (item.status || '').toLowerCase().includes('late') ||
    (item.status || '').toLowerCase().includes('overdue')
  ) {
    return 'error';
  }
  if ((item.status || '').toLowerCase().includes('today')) return 'warning';
  if ((item.status || '').toLowerCase().includes('complete')) return 'success';
  if (
    (item.status || '').toLowerCase().includes('upcom') ||
    (item.status || '').toLowerCase().includes('avail')
  )
    return 'info';
  return 'default';
};

export function AchievementCard({ item }: { item: Academic360Achievement }) {
  const icon = achievementIcon(item.source);
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.25,
        p: 1.15,
        borderRadius: 1.25,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        transition: 'all 0.15s ease',
        '&:hover': {
          bgcolor: (theme) => `${theme.palette.success.main}0A`,
          borderColor: 'success.light',
        },
      }}
    >
      <Box
        sx={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          bgcolor: (theme) => `${theme.palette.success.main}18`,
          color: 'success.main',
        }}
      >
        <Iconify icon={icon} width={15} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="subtitle2" fontWeight={600} noWrap sx={{ fontSize: 12 }}>
          {item.title}
        </Typography>
        {item.description && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: 11, mt: 0.25, display: 'block', lineHeight: 1.3 }}
          >
            {item.description}
          </Typography>
        )}
        {item.source && (
          <Box sx={{ mt: 0.5 }}>
            <Label
              color="success"
              variant="soft"
              sx={{ height: 18, fontSize: 10, fontWeight: 600 }}
            >
              {item.source}
            </Label>
          </Box>
        )}
      </Box>
    </Box>
  );
}
