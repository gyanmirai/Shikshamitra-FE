import type { Dayjs } from 'dayjs';

import { Box, Typography } from '@mui/material';
import DocumentCard from 'src/components/preview-document/DocumentCard';
import { formatLearningTaskDateTime } from 'src/utils/learning-task-date-time';

type Attachment = {
  id?: string;
  filePath?: string;
  url?: string;
  fileName?: string;
  name?: string;
  fileSize?: number;
  createdAt?: string;
  fileType?: string;
  type?: string;
};

export function TaskDocuments({
  task,
}: {
  task: { attachment?: unknown; attachments?: Attachment[] };
}) {
  const { attachment: singleAttachment, attachments: attachmentsArray } = task;
  if (Array.isArray(attachmentsArray) && attachmentsArray.length > 0) {
    return attachmentsArray.map((att, idx) => (
      <DocumentCard
        key={att.id || idx}
        file={{
          path: att.filePath || att.url || '',
          relativePath: att.filePath || att.url || '',
          name: att.fileName || att.name || `Document ${idx + 1}`,
          size: att.fileSize ? `${(att.fileSize / (1024 * 1024)).toFixed(1)} MB` : '',
          uploadDate: att.createdAt || '',
          type: att.fileType || att.type || 'file',
          url: att.filePath || att.url || '',
        }}
      />
    ));
  }
  if (singleAttachment && typeof singleAttachment === 'string') {
    const fileName = singleAttachment.split('/').pop() || 'Attachment';
    return (
      <DocumentCard
        file={{
          path: singleAttachment,
          relativePath: singleAttachment,
          name: fileName,
          size: '',
          uploadDate: '',
          type: fileName.split('.').pop() || 'file',
          url: singleAttachment,
        }}
      />
    );
  }
  return (
    <Typography variant="body2" color="text.secondary">
      No documents attached.
    </Typography>
  );
}

type TaskDate = Dayjs | string | null | undefined;
type Schedule = { publishAt?: TaskDate; dueAt?: TaskDate };
type Task = {
  createdAt?: TaskDate;
  divisionMeta?: Schedule & { publishDate?: TaskDate; dueDate?: TaskDate };
  divisionSchedules?: (Schedule & { divisionId?: string })[];
};

function formatInstant(date: TaskDate, pattern: string) {
  return formatLearningTaskDateTime(typeof date === 'string' ? date : date?.toISOString(), pattern);
}

export function TaskTimeline({ task }: { task: Task }) {
  const { createdAt, divisionMeta, divisionSchedules } = task;
  const publishDate =
    divisionMeta?.publishDate || divisionMeta?.publishAt || divisionSchedules?.[0]?.publishAt;
  const dueDate = divisionMeta?.dueDate || divisionMeta?.dueAt || divisionSchedules?.[0]?.dueAt;
  const formatDate = (date: TaskDate) => (date ? formatInstant(date, 'DD MMM YYYY') : 'N/A');
  const formatTime = (date: TaskDate) => (date ? formatInstant(date, 'hh:mm A') : '');

  const timelineItems = [
    { label: 'Created', date: createdAt, color: 'text.disabled', variant: 'outlined' as const },
    {
      label: 'Publish date (IST)',
      date: publishDate,
      color: 'info.main',
      variant: 'outlined' as const,
    },
    { label: 'Due', date: dueDate, color: 'warning.main', variant: 'filled' as const },
  ];
  return (
    <Box sx={{ mb: 3 }}>
      <Typography
        variant="overline"
        sx={{ color: 'text.secondary', letterSpacing: 1.5, display: 'block', mb: 2 }}
      >
        Timeline
      </Typography>

      <Box sx={{ position: 'relative', pl: 3 }}>
        {/* Connecting line */}
        <Box
          sx={{
            position: 'absolute',
            left: 5,
            top: 8,
            bottom: 8,
            width: 2,
            bgcolor: 'text.disabled',
            opacity: 0.3,
            zIndex: 0,
          }}
        />

        {timelineItems.map((item, idx) => (
          <Box
            key={item.label}
            sx={{ position: 'relative', mb: idx < timelineItems.length - 1 ? 2.5 : 0 }}
          >
            {/* Dot */}
            <Box
              sx={{
                position: 'absolute',
                left: -22,
                top: 4,
                width: 12,
                height: 12,
                borderRadius: '50%',
                zIndex: 1,
                ...(item.variant === 'outlined'
                  ? {
                      border: '2px solid',
                      borderColor: 'text.disabled',
                      bgcolor: 'background.paper',
                    }
                  : {
                      bgcolor: item.color,
                    }),
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                textTransform: 'uppercase',
                letterSpacing: 1,
                fontWeight: 600,
                display: 'block',
              }}
            >
              {item.label}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {formatDate(item.date)}
            </Typography>
            {item.date && (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {formatTime(item.date)}
              </Typography>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
