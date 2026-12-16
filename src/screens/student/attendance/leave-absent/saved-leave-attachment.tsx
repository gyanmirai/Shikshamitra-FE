import { GlobalIcons } from 'src/utils/icons';
import { fData } from 'src/utils/format-number';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, Stack, Typography, IconButton, CircularProgress } from '@mui/material';
import DocumentPreviewDialog from 'src/components/preview-document/DocumentPreviewDialog';
import { fetchProtectedPreview } from 'src/components/preview-document/fetch-protected-preview';

type Props = {
  leaveId: string;
  fileName?: string | null;
  size?: number | null;
  disabled?: boolean;
  onRemove?: () => void;
};

export function SavedLeaveAttachment({ leaveId, fileName, size, disabled, onRemove }: Props) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const downloadRequest = useRef<AbortController | null>(null);
  const name = fileName || 'Supporting document';
  const url = `/api/students/attendance/leaves/${encodeURIComponent(leaveId)}/attachment/download`;

  useEffect(() => () => downloadRequest.current?.abort(), []);

  const download = async () => {
    if (downloadRequest.current) return;
    const controller = new AbortController();
    downloadRequest.current = controller;
    setDownloading(true);
    try {
      const blob = await fetchProtectedPreview(url, controller.signal);
      if (controller.signal.aborted) return;
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      if (!controller.signal.aborted) {
        shikshaMitraToast.error({
          message: 'Unable to download the supporting document. Try again.',
        });
      }
    } finally {
      downloadRequest.current = null;
      if (!controller.signal.aborted) setDownloading(false);
    }
  };

  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1}
      sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1, minWidth: 0 }}
    >
      <Iconify
        icon={GlobalIcons.documentIcon}
        width={20}
        sx={{ color: 'text.secondary', flexShrink: 0 }}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {name}
        </Typography>
        {size != null && (
          <Typography variant="caption" color="text.secondary">
            {fData(size)}
          </Typography>
        )}
      </Box>
      <Stack direction="row" sx={{ flexShrink: 0 }}>
        <CustomTooltip title="Preview">
          <IconButton
            size="small"
            aria-label={`Preview ${name}`}
            disabled={disabled}
            onClick={() => setPreviewOpen(true)}
          >
            <Iconify icon={GlobalIcons.eye} width={16} />
          </IconButton>
        </CustomTooltip>
        <CustomTooltip title="Download">
          <IconButton
            size="small"
            aria-label={`Download ${name}`}
            disabled={disabled || downloading}
            onClick={download}
          >
            {downloading ? (
              <CircularProgress size={16} />
            ) : (
              <Iconify icon={GlobalIcons.download} width={16} />
            )}
          </IconButton>
        </CustomTooltip>
        {onRemove && (
          <CustomTooltip title="Remove">
            <IconButton
              size="small"
              color="error"
              aria-label={`Remove ${name}`}
              disabled={disabled}
              onClick={onRemove}
            >
              <Iconify icon={GlobalIcons.delete} width={16} />
            </IconButton>
          </CustomTooltip>
        )}
      </Stack>
      {previewOpen && (
        <DocumentPreviewDialog
          open
          onClose={() => setPreviewOpen(false)}
          directUrl
          url={url}
          documentName={name}
        />
      )}
    </Stack>
  );
}
