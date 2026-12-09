import { Iconify } from 'src/components/iconify';
import { Button, IconButton } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';

import { useDocumentDownload } from './use-document-download';

export function DocumentDownloadButton({
  evidenceId,
  fileName,
  studentId,
  compact = false,
  label = 'Download document',
  disabled = false,
}: {
  evidenceId: string;
  fileName: string;
  studentId?: string;
  compact?: boolean;
  label?: string;
  disabled?: boolean;
}) {
  const { downloading, run: download } = useDocumentDownload();
  const run = async () => {
    if (!disabled) await download({ evidenceId, fileName, studentId });
  };
  if (compact) {
    return (
      <CustomTooltip title={downloading ? 'Downloading…' : label} placement="right" arrow>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keep the busy tooltip reachable from the keyboard. */}
        <span tabIndex={downloading ? 0 : undefined}>
          <IconButton
            size="small"
            aria-label={label}
            disabled={disabled || downloading}
            onClick={run}
            sx={{ p: 0, width: 30, height: 30 }}
          >
            <Iconify icon="mdi:download" width={16} />
          </IconButton>
        </span>
      </CustomTooltip>
    );
  }
  return (
    <Button
      size="small"
      disabled={disabled || downloading}
      onClick={run}
      startIcon={<Iconify icon="mdi:download" />}
    >
      {downloading ? 'Downloading…' : 'Download'}
    </Button>
  );
}
