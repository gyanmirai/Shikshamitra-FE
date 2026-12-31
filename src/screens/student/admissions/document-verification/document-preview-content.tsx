import type { AdmissionDocumentEvidence } from 'src/redux/student/admissions/admission-document-types';

import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { StudentFeedback } from 'src/components/student-feedback';
import { Box, Stack, Button, Tooltip, Skeleton, Typography, IconButton } from '@mui/material';

import { useDocumentPreview } from './use-document-preview';
import { DocumentDownloadButton } from './document-download-button';

/** Authorized file viewer shared by read-only preview and document review. */
export function DocumentPreviewContent({
  evidence,
  name,
  showFileName = true,
  showTools = false,
}: {
  evidence: AdmissionDocumentEvidence;
  name: string;
  showFileName?: boolean;
  showTools?: boolean;
}) {
  const { preview, retry } = useDocumentPreview(evidence);
  const [imageFailed, setImageFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const retryPreview = () => {
    setImageFailed(false);
    setZoom(1);
    retry();
  };
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
      }}
    >
      {showTools && (
        <Stack direction="row" alignItems="center" spacing={0.5}>
          {preview.status === 'ready' &&
            preview.contentType !== 'application/pdf' &&
            !imageFailed && (
              <>
                <Tooltip title="Zoom out">
                  <span>
                    <IconButton
                      size="small"
                      aria-label="Zoom out"
                      disabled={zoom <= 0.5}
                      onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))}
                    >
                      <Iconify icon="mdi:magnify-minus-outline" width={18} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Typography variant="caption" aria-live="polite">
                  {Math.round(zoom * 100)}%
                </Typography>
                <Tooltip title="Zoom in">
                  <span>
                    <IconButton
                      size="small"
                      aria-label="Zoom in"
                      disabled={zoom >= 3}
                      onClick={() => setZoom((value) => Math.min(3, value + 0.25))}
                    >
                      <Iconify icon="mdi:magnify-plus-outline" width={18} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Fit to page">
                  <IconButton size="small" aria-label="Fit to page" onClick={() => setZoom(1)}>
                    <Iconify icon="mdi:fit-to-screen-outline" width={18} />
                  </IconButton>
                </Tooltip>
              </>
            )}
          <Box sx={{ flex: 1 }} />
          {evidence.fileName && (
            <DocumentDownloadButton
              compact
              evidenceId={evidence.id}
              fileName={evidence.fileName}
              label={`Download ${name}`}
            />
          )}
        </Stack>
      )}
      {showFileName && (
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {evidence.fileName}
        </Typography>
      )}
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {preview.status === 'loading' ? (
          <Skeleton
            variant="rounded"
            aria-label="Loading Document Preview"
            sx={{ flex: 1, height: 1 }}
          />
        ) : preview.status === 'error' || imageFailed ? (
          <StudentFeedback
            notificationKey="STU-0316"
            presentation="persistent"
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={retryPreview}>
                Retry Preview
              </Button>
            }
          >
            Unable to preview this document.
          </StudentFeedback>
        ) : preview.status === 'unsupported' ? (
          <StudentFeedback notificationKey="STU-0317" presentation="inline" severity="info">
            Preview is unavailable for this format. Download the document to open it.
          </StudentFeedback>
        ) : preview.contentType === 'application/pdf' ? (
          <Box
            component="object"
            data={preview.url}
            type="application/pdf"
            title={`${name} Document Preview`}
            aria-label={`${name} Document Preview`}
            sx={{ width: 1, flex: 1, minHeight: 0, border: 0 }}
          >
            <Typography variant="body2">
              Your browser cannot display this PDF. Download it to open it.
            </Typography>
          </Box>
        ) : (
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              position: 'relative',
              bgcolor: 'background.neutral',
            }}
          >
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                overflow: 'auto',
                p: { xs: 1, sm: 2 },
                display: 'flex',
              }}
            >
              <Box
                component="img"
                src={preview.url}
                alt={`${name} Document Preview`}
                onError={() => setImageFailed(true)}
                sx={{
                  display: 'block',
                  m: 'auto',
                  flexShrink: 0,
                  objectFit: 'contain',
                  width: showTools && zoom !== 1 ? `${zoom * 100}%` : 1,
                  height: showTools && zoom !== 1 ? 'auto' : 1,
                  ...(showTools && zoom !== 1 && { maxWidth: 'none', maxHeight: 'none' }),
                }}
              />
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
