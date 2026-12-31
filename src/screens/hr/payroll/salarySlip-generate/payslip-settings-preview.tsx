import type { SalaryDocumentPresentation } from 'src/redux/hr/payslip-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect, useCallback } from 'react';
import { FormSectionCard } from 'src/components/form-section-card';
import { usePreviewPayslipSettingsMutation } from 'src/redux/hr/payslip-api';
import { Box, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';

import PayslipPdfViewer from './payslip-pdf-viewer';

export default function PayslipSettingsPreview({
  takeWorker,
  presentation,
  brandingKey,
}: {
  presentation: SalaryDocumentPresentation;
  takeWorker?: () => Worker | undefined;
  brandingKey: string;
}) {
  const [preview] = usePreviewPayslipSettingsMutation();
  const [result, setResult] = useState<{ key: string; url?: string; error?: boolean }>();
  const [retry, setRetry] = useState(0);
  const requestedSample = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const onReady = useCallback(() => {}, []);
  // Statement columns and delivery preferences do not affect the payslip PDF.
  const key = JSON.stringify({
    ...presentation,
    statementColumns: [],
    registerColumns: [],
    brandingKey,
  });
  useEffect(() => {
    // A quick change back to a previous key must not reopen a revoked sample or old error.
    setResult(undefined);
    let active = true;
    let url: string | undefined;
    let request: ReturnType<typeof preview> | undefined;
    const timer = window.setTimeout(
      () => {
        requestedSample.current = true;
        const { brandingKey: _, ...options } = JSON.parse(key);
        request = preview(options);
        request
          .unwrap()
          .then((blob) => {
            if (!active) return;
            url = URL.createObjectURL(blob);
            setResult({ key, url });
          })
          .catch(() => {
            if (active) setResult({ key, error: true });
          });
      },
      requestedSample.current ? 350 : 0
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
      request?.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, preview, retry]);
  const current = result?.key === key ? result : undefined;
  return (
    <FormSectionCard
      icon={GlobalIcons.pdf}
      title="Live Payslip Preview"
      descriptionTooltip="Preview your unsaved appearance settings with sample data and Institute Setup branding. Statement columns and email delivery do not affect this preview."
      sx={{ minWidth: 0 }}
      actionFullWidthOnMobile
      action={
        current?.url ? (
          <Button
            component="a"
            href={current.url}
            download="synthetic-payslip-preview.pdf"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.download} />}
          >
            Download sample PDF
          </Button>
        ) : undefined
      }
    >
      <Typography variant="caption" color="text.secondary">
        A4 sample only. No real employee or salary data.
      </Typography>
      {current?.error ? (
        <Alert
          severity="error"
          action={
            <Button size="small" onClick={() => setRetry((value) => value + 1)}>
              Retry preview
            </Button>
          }
        >
          The sample PDF could not be generated. Your settings have been kept.
        </Alert>
      ) : current?.url ? (
        <Box
          sx={{
            bgcolor: 'background.neutral',
            p: { xs: 1, sm: 2 },
            borderRadius: 1,
            minWidth: 0,
          }}
        >
          <PayslipPdfViewer
            takeWorker={takeWorker}
            url={current.url}
            title="Synthetic sample payslip"
            contentRef={contentRef}
            onReady={onReady}
            viewportHeight="clamp(240px, calc(100dvh - 420px), 720px)"
          />
        </Box>
      ) : (
        <Stack spacing={1} role="status" aria-label="Updating sample payslip preview">
          <Typography variant="caption" color="text.secondary">
            Updating sample preview...
          </Typography>
          <Skeleton
            variant="rounded"
            sx={{ width: '100%', height: 'clamp(240px, calc(100dvh - 420px), 720px)' }}
          />
        </Stack>
      )}
    </FormSectionCard>
  );
}
