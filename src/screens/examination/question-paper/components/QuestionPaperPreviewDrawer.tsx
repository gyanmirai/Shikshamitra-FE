'use client';

import { useId, useRef } from 'react';
import Drawer from '@mui/material/Drawer';
import { GlobalIcons } from 'src/utils/icons';
import { useReactToPrint } from 'react-to-print';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CancelButton from 'src/components/cancel-button';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { Box, Alert, Stack, Button, Tooltip, Typography, IconButton } from '@mui/material';

import StepPreview from './steps/StepPreview';

import type { SectionPattern, QuestionPaperMetadata } from '../types';

interface QuestionPaperPreviewDrawerProps {
  open: boolean;
  paper: QuestionPaperMetadata | null;
  printHtml?: string;
  sections: SectionPattern[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onClose: () => void;
}

export default function QuestionPaperPreviewDrawer({
  open,
  paper,
  printHtml,
  sections,
  isLoading = false,
  isError = false,
  onRetry,
  onClose,
}: QuestionPaperPreviewDrawerProps) {
  const titleId = useId();
  const printRef = useRef<HTMLDivElement | null>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: paper?.paperTitle || 'Question_Paper',
  });

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        role: 'dialog',
        'aria-labelledby': titleId,
        sx: {
          width: { xs: '100%', sm: '92vw', md: '78vw', lg: '70vw' },
          maxWidth: 1180,
          height: '100dvh',
          maxHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <Box
        sx={{
          px: { xs: 2, md: 3 },
          py: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          useFlexGap
          flexWrap="wrap"
          spacing={1}
          sx={{ minWidth: 0 }}
        >
          <Typography id={titleId} variant="h6" sx={{ overflowWrap: 'anywhere' }}>
            {paper?.paperTitle || 'Question Paper Preview'}
          </Typography>
          <InfoTooltipIcon
            title="Review the question paper and its print layout."
            label="Question paper preview information"
          />
        </Stack>
        <Tooltip title="Close question paper preview">
          <IconButton size="small" onClick={onClose} aria-label="Close question paper preview">
            <Iconify icon={GlobalIcons.cancel} width={18} />
          </IconButton>
        </Tooltip>
      </Box>

      <Scrollbar fillContent sx={{ flex: 1, minHeight: 0 }}>
        <Box
          ref={printRef}
          sx={{
            p: { xs: 1.5, md: 3 },
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {isError ? (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={onRetry}>
                  Retry
                </Button>
              }
            >
              Could not load the question paper preview.
            </Alert>
          ) : (
            <StepPreview
              paper={paper}
              sections={sections}
              printHtml={printHtml}
              isLoading={isLoading}
              fullHeight
              previewActions={false}
            />
          )}
        </Box>
      </Scrollbar>

      <Box
        sx={{
          px: { xs: 2, md: 3 },
          py: 1.5,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 1,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <CancelButton buttonText="Close" onClick={onClose} />
        <Button
          size="small"
          variant="contained"
          disabled={isLoading || isError || !printHtml}
          onClick={() => handlePrint()}
          startIcon={<Iconify icon="mdi:printer-outline" />}
        >
          Print or save PDF
        </Button>
      </Box>
    </Drawer>
  );
}
