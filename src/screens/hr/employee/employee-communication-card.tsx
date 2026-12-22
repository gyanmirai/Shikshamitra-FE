import type { LabelColor } from 'src/components/label';

import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Chip, Stack, Button, Avatar, Divider, Typography } from '@mui/material';

export type FilterType = 'all' | 'announcements' | 'events' | 'notices' | 'urgent' | 'unread';

interface Attachment {
  type: 'PDF' | 'DOC' | 'IMG';
  name: string;
}

export interface CommunicationItem {
  id: string;
  title: string;
  category: string;
  priority: 'URGENT' | 'NORMAL' | 'LOW';
  type: 'GENERAL' | 'EVENT' | 'NOTICE';
  by: string;
  forGroup: string;
  time: string;
  preview: string;
  attachments?: Attachment[];
  isRead: boolean;
  requiresAck?: boolean;
  eventDate?: string;
  eventTime?: string;
  venue?: string;
}

export const CommunicationCard = ({ item }: { item: CommunicationItem }) => {
  const [expanded, setExpanded] = useState(false);

  const typeConfig = useMemo(() => {
    switch (item.type) {
      case 'EVENT':
        return {
          icon: 'solar:calendar-linear',
          color: 'warning.main',
          bgcolor: (t: any) => varAlpha(t.vars.palette.warning.mainChannel, 0.16),
          borderColor: '#f5a623',
        };
      case 'NOTICE':
        return {
          icon: 'solar:document-text-linear',
          color: 'info.main',
          bgcolor: (t) => varAlpha(t.vars.palette.info.mainChannel, 0.16),
          borderColor: '#2196f3',
        };
      default:
        return {
          icon: 'solar:user-speak-linear',
          color: 'primary.main',
          bgcolor: (t) => varAlpha(t.vars.palette.primary.mainChannel, 0.16),
          borderColor: '#7c4dff',
        };
    }
  }, [item.type]);

  const priorityConfig = useMemo(() => {
    if (item.priority === 'URGENT')
      return { color: 'error' as LabelColor, icon: 'solar:danger-bold' };
    if (item.priority === 'NORMAL') return { color: 'default' as LabelColor, icon: undefined };
    return { color: 'success' as LabelColor, icon: undefined };
  }, [item.priority]);

  const attachmentIconMap: Record<string, string> = {
    PDF: 'solar:file-text-bold',
    DOC: 'solar:file-text-bold',
    IMG: 'solar:gallery-bold',
  };

  return (
    <Card
      sx={{
        mb: 2,
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        borderLeft: `4px solid ${typeConfig.borderColor}`,
        backgroundColor: 'background.paper',
        overflow: 'visible',
        transition: 'all 0.2s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: (theme) => theme.customShadows.z12,
        },
      }}
    >
      <Box sx={{ p: 2.5 }}>
        <Stack direction="row" alignItems="flex-start" spacing={2}>
          <Avatar
            variant="rounded"
            sx={{
              width: 44,
              height: 44,
              bgcolor: typeConfig.bgcolor,
              color: typeConfig.color,
              borderRadius: 1.5,
              flexShrink: 0,
            }}
          >
            <Iconify icon={typeConfig.icon} width={22} />
          </Avatar>

          <Box flex={1}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.75}>
              <Stack direction="row" spacing={1} alignItems="center">
                {!item.isRead && (
                  <Box
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: 'primary.main',
                    }}
                  />
                )}
                <Label variant="soft" color="default" sx={{ fontSize: '0.65rem', fontWeight: 700 }}>
                  {item.type}
                </Label>
                {item.priority !== 'NORMAL' && (
                  <Label
                    variant="soft"
                    color={priorityConfig.color}
                    startIcon={
                      priorityConfig.icon ? (
                        <Iconify icon={priorityConfig.icon} width={12} />
                      ) : undefined
                    }
                    sx={{ fontSize: '0.65rem', fontWeight: 700 }}
                  >
                    {item.priority}
                  </Label>
                )}
              </Stack>
              <Typography variant="caption" color="text.disabled">
                {item.time}
              </Typography>
            </Stack>

            <Typography variant="subtitle1" fontWeight={700} color="text.primary" mb={0.5}>
              {item.title}
            </Typography>

            <Stack direction="row" spacing={1.5} alignItems="center" mb={1}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}
              >
                <Iconify icon="solar:user-bold" width={12} />
                By {item.by}
              </Typography>
              <Box sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled' }} />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}
              >
                <Iconify icon="solar:add-circle-bold" width={12} />
                For: {item.forGroup}
              </Typography>
            </Stack>

            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                lineHeight: 1.65,
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: expanded ? 'unset' : 2,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {item.preview}
            </Typography>

            {item.type === 'EVENT' && item.eventDate && (
              <Stack direction="row" spacing={2} mt={1.5}>
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Iconify
                    icon="solar:calendar-date-bold"
                    width={14}
                    sx={{ color: 'primary.main' }}
                  />
                  <Typography variant="caption" fontWeight={600}>
                    {dayjs(item.eventDate).format('DD MMM YYYY')}
                  </Typography>
                </Stack>
                {item.eventTime && (
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <Iconify
                      icon="solar:clock-circle-bold"
                      width={14}
                      sx={{ color: 'warning.main' }}
                    />
                    <Typography variant="caption" fontWeight={600}>
                      {item.eventTime}
                    </Typography>
                  </Stack>
                )}
                {item.venue && (
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <Iconify icon="solar:map-point-bold" width={14} sx={{ color: 'error.main' }} />
                    <Typography variant="caption" fontWeight={600}>
                      {item.venue}
                    </Typography>
                  </Stack>
                )}
              </Stack>
            )}

            <Button
              size="small"
              sx={{ mt: 0.75, p: 0, minWidth: 0, fontWeight: 600, fontSize: '0.75rem' }}
              endIcon={
                <Iconify icon={expanded ? 'eva:arrow-up-fill' : 'eva:arrow-down-fill'} width={14} />
              }
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded ? 'Show less' : 'Read more'}
            </Button>

            {item.attachments && item.attachments.length > 0 && (
              <Stack direction="row" spacing={1} mt={1.5} flexWrap="wrap">
                {item.attachments.map((att, idx) => (
                  <Chip
                    key={idx}
                    label={att.name}
                    size="small"
                    icon={
                      <Iconify icon={attachmentIconMap[att.type] || 'solar:file-bold'} width={14} />
                    }
                    variant="outlined"
                    sx={{ fontSize: '0.7rem' }}
                  />
                ))}
              </Stack>
            )}
          </Box>
        </Stack>

        {(item.requiresAck || true) && (
          <>
            <Divider sx={{ borderStyle: 'dashed', mt: 2, mb: 1.5 }} />
            <Stack direction="row" justifyContent="flex-end" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Iconify icon="solar:arrow-right-bold" width={14} />}
                sx={{ fontWeight: 600, borderRadius: 1, fontSize: '0.75rem' }}
              >
                Details
              </Button>
              {item.requiresAck && (
                <Button
                  size="small"
                  variant="soft"
                  color="error"
                  startIcon={<Iconify icon="solar:check-circle-bold" width={14} />}
                  sx={{ fontWeight: 700, borderRadius: 1, fontSize: '0.75rem' }}
                >
                  Acknowledge
                </Button>
              )}
            </Stack>
          </>
        )}
      </Box>
    </Card>
  );
};
