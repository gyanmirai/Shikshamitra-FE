import { Label } from 'src/components/label';
import { reportDateTimeFormat } from 'src/utils/report-display';
import { Stack, Typography, CircularProgress } from '@mui/material';
import { fDate, fDateTime, formatStr } from 'src/utils/format-time';

const statusPresentation = {
  Queued: { label: 'Queued', color: 'default' },
  Generating: { label: 'Generating', color: 'info' },
  Completed: { label: 'Report ready', color: 'success' },
  Failed: { label: 'Failed', color: 'error' },
  Expired: { label: 'Expired', color: 'default' },
  Cancelled: { label: 'Cancelled', color: 'default' },
} as const;

type ReportHistoryJob = {
  status: keyof typeof statusPresentation;
  fileName?: string | null;
  creationTime: string;
};

export function formatReportHistoryDate(value?: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? fDateTime(value, reportDateTimeFormat)
    : '—';
}

export default function ReportHistoryFile({
  job,
  reportTitle,
  format,
  canDownload,
}: {
  job: ReportHistoryJob;
  reportTitle: string;
  format: 'excel' | 'pdf';
  canDownload: boolean;
}) {
  const { status, creationTime, fileName } = job;
  const fileKnown = status === 'Completed' || (status === 'Expired' && Boolean(fileName));
  const date = Number.isFinite(Date.parse(creationTime))
    ? fDate(creationTime, formatStr.paramCase.date)
    : null;
  const name = `${reportTitle}${date ? ` - ${date}` : ''}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
  const presentation = statusPresentation[status];
  const ready = status === 'Completed' && canDownload;
  const unavailable = status === 'Completed' && !canDownload;
  const pending = status === 'Queued' || status === 'Generating';

  return (
    <Stack spacing={0.5} alignItems="flex-start" sx={{ minWidth: 0 }}>
      <Typography
        variant="body2"
        title={fileKnown ? fileName ?? name : undefined}
        sx={{ overflowWrap: 'anywhere' }}
      >
        {fileKnown ? name : '—'}
      </Typography>
      {!ready && (
        <Stack direction="row" spacing={0.75} alignItems="center">
          {pending && (
            <CircularProgress
              size={14}
              aria-label={status === 'Queued' ? 'Report queued' : 'Generating report'}
            />
          )}
          <Label color={unavailable ? 'default' : presentation.color}>
            {unavailable ? 'Unavailable' : presentation.label}
          </Label>
        </Stack>
      )}
    </Stack>
  );
}
