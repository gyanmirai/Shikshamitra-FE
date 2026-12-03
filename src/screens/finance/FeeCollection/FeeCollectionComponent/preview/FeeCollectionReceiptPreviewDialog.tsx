import type { FeeReceiptPreview, FeeReceiptPreviewInput } from 'src/redux/feeCollection/feeCollection';

import { useEffect, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import PdfPreview from 'src/components/preview-document/pdf-preview';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { usePreviewFeeReceiptMutation } from 'src/redux/feeCollection/feeCollection';

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogActions,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';

const receiptLabels: Record<FeeReceiptPreview['scope'], string> = {
  Fee: 'Fee receipt',
  Charge: 'Charge receipt',
  Combined: 'Fees and charges receipt',
};

export default function FeeCollectionReceiptPreviewDialog({
  input,
  onClose,
}: {
  input: FeeReceiptPreviewInput;
  onClose: () => void;
}) {
  const [preview, { data, error, isError }] = usePreviewFeeReceiptMutation();
  const [attempt, setAttempt] = useState(0);
  const [selectedScope, setSelectedScope] = useState<FeeReceiptPreview['scope']>();
  const [pdfView, setPdfView] = useState<{ document: FeeReceiptPreview; url: string } | null>(null);
  const selected = data?.find((document) => document.scope === selectedScope) ?? data?.[0];

  useEffect(() => {
    const request = preview(input);
    return () => request.abort();
  }, [attempt, input, preview]);

  useEffect(() => {
    if (!selected) return;
    const bytes = Uint8Array.from(atob(selected.pdf), (character) => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    setPdfView({ document: selected, url });
    return () => URL.revokeObjectURL(url);
  }, [selected]);

  const unavailable = isError || data?.length === 0;
  return (
    <CustomDialog
      open
      handleClose={onClose}
      title="Receipt Preview"
      titleInfo="The receipt number is assigned when you record the payment."
      maxWidth="md"
      hasForm={false}
      guardUnsavedChanges={false}
      paperProps={{ sx: { maxHeight: '92dvh' } }}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          {data && data.length > 1 && (
            <ToggleButtonGroup
              size="small"
              exclusive
              aria-label="Receipt to preview"
              value={selected?.scope}
              onChange={(_, scope: FeeReceiptPreview['scope'] | null) => {
                if (scope) setSelectedScope(scope);
              }}
            >
              {data.map(({ scope }) => (
                <ToggleButton key={scope} value={scope}>
                  {receiptLabels[scope]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
          {unavailable ? (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={() => setAttempt((n) => n + 1)}>
                  Retry
                </Button>
              }
            >
              {parseApiProblemDetail(error).detail || 'Could not load the receipt preview.'}
            </Alert>
          ) : selected && pdfView?.document === selected ? (
            <PdfPreview url={pdfView.url} title={receiptLabels[selected.scope]} />
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={28} aria-label="Loading receipt preview" />
            </Box>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2 }}>
        <Button
          variant="outlined"
          size="small"
          onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
        >
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
