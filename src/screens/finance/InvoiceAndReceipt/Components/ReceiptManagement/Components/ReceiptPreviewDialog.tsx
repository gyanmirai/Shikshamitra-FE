import type { LabelColor } from 'src/components/label';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import React, { useState, useEffect } from 'react';
import { formatNumber } from 'src/utils/formate_number';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import PdfPreview from 'src/components/preview-document/pdf-preview';
import { printPdf } from 'src/components/preview-document/print-pdf';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Stack, Alert, Button, Skeleton, DialogActions } from '@mui/material';
import { useDownloadReceiptPdfMutation } from 'src/redux/feeCollection/feeCollection';
import { FinanceDocumentSkeleton } from 'src/screens/finance/components/FinanceContentSkeletons';
import { DetailGrid, DetailField, DetailSection } from 'src/screens/finance/components/detail-view';
import {
  FEE_RECEIPT_KIND_COLORS,
  FEE_RECEIPT_KIND_LABELS,
  useGetFeeReceiptDetailQuery,
  FEE_RECEIPT_VERIFICATION_LABELS,
} from 'src/redux/invoiceAndReceipt/feeReceiptApi';

import { ReceiptPayerSection } from './ReceiptPayerSection';
import { receiptSnapshotAmount, ReceiptSettlementSection } from './ReceiptSettlementSection';

interface ReceiptPreviewDialogProps {
  receiptId: string;
  onClose: () => void;
  onSelectReceipt?: (receiptId: string) => void;
}

type FeeReceiptKind = keyof typeof FEE_RECEIPT_KIND_COLORS;

const isFeeReceiptKind = (value: unknown): value is FeeReceiptKind =>
  typeof value === 'number' && value in FEE_RECEIPT_KIND_COLORS;

const getReceiptKindMeta = (
  value: unknown
): {
  color: LabelColor;
  label: string;
} | null => {
  if (!isFeeReceiptKind(value)) return null;

  return {
    color: FEE_RECEIPT_KIND_COLORS[value] as LabelColor,
    label: FEE_RECEIPT_KIND_LABELS[value],
  };
};

const ReceiptPreviewDialog: React.FC<ReceiptPreviewDialogProps> = ({
  receiptId,
  onClose,
  onSelectReceipt,
}) => {
  const { currentData: receipt, isFetching } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetFeeReceiptDetailQuery,
    params: { id: receiptId },
    options: { skip: !receiptId },
  });
  const relatedReceipt = (number: string, id: string | null) =>
    id && onSelectReceipt ? (
      <Button size="small" variant="text" onClick={() => onSelectReceipt(id)}>
        {number}
      </Button>
    ) : number;
  const [pdf, setPdf] = useState<{ receiptId: string; url: string | null } | null>(null);
  const [pdfAttempt, setPdfAttempt] = useState(0);
  const currentPdf = pdf?.receiptId === receiptId ? pdf : null;
  const receiptBlobUrl = receipt ? currentPdf?.url : undefined;

  const [downloadFeeReceiptPdf] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDownloadReceiptPdfMutation,
    popupConfig: {
      error: false,
      success: false,
    },
  });

  useEffect(() => {
    if (!receiptId) return undefined;
    let isActive = true;
    let objectUrl: string | null = null;
    const request = downloadFeeReceiptPdf({ receiptId });

    const loadPdf = async () => {
      try {
        const blob = await request.unwrap();
        if (!isActive) return;

        objectUrl = URL.createObjectURL(blob);
        setPdf({ receiptId, url: objectUrl });
      } catch {
        if (isActive) setPdf({ receiptId, url: null });
      }
    };

    loadPdf();

    return () => {
      isActive = false;
      request.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [downloadFeeReceiptPdf, pdfAttempt, receiptId]);

  const receiptKindMeta = getReceiptKindMeta(receipt?.receiptKind);

  return (
    <CustomDialog
      titleInfo="Review the saved receipt details and its PDF document."
      open
      handleClose={onClose}
      title={
        <Stack
          component="span"
          direction="row"
          spacing={1}
          alignItems="center"
          useFlexGap
          flexWrap="wrap"
        >
          <Box component="span" sx={{ overflowWrap: 'anywhere' }}>
            {receipt?.receiptNumber || 'Receipt Preview'}
          </Box>
          {receiptKindMeta && (
            <Label color={receiptKindMeta.color}>
              {receipt?.receiptKindLabel || receiptKindMeta.label}
            </Label>
          )}
        </Stack>
      }

      maxWidth="lg"
      hasForm={false}
      guardUnsavedChanges={false}
      paperProps={{
        sx: {
          backgroundImage: 'none',
          height: '90dvh',
          maxHeight: 'calc(100dvh - 32px)',
          m: { xs: 1, sm: 2 },
          width: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 32px)' },
        },
      }}
    >
      <DialogScrollContent sx={{ p: 0 }}>
        {!receipt && isFetching ? (
          <Stack spacing={2} sx={{ p: 2 }} role="status" aria-label="Loading receipt details">
            <Skeleton variant="rounded" height={150} />
            <Skeleton variant="rounded" height={350} />
          </Stack>
        ) : !receipt ? (
          <Box sx={{ p: 2 }}>Receipt not found.</Box>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 340px' },
            }}
          >
            <Stack
              component="section"
              aria-label="Receipt Document"
              sx={{ minWidth: 0, bgcolor: 'background.neutral', p: { xs: 1.5, sm: 2 } }}
            >
              <Stack sx={{ width: 1, maxWidth: 680, mx: 'auto', overflowX: 'auto' }}>
                {!currentPdf ? (
                  <FinanceDocumentSkeleton label="Loading receipt preview" />
                ) : receiptBlobUrl ? (
                  <PdfPreview
                    url={receiptBlobUrl}
                    title={receipt.receiptKindLabel || receiptKindMeta?.label || 'Receipt'}
                    separateZoomControls
                  />
                ) : (
                  <Alert
                    severity="error"
                    action={
                      <Button
                        size="small"
                        color="inherit"
                        onClick={() => {
                          setPdf(null);
                          setPdfAttempt((attempt) => attempt + 1);
                        }}
                      >
                        Retry
                      </Button>
                    }
                  >
                    Receipt preview is not available right now.
                  </Alert>
                )}
              </Stack>
            </Stack>
            <Stack
              spacing={2}
              sx={{
                minWidth: 0,
                p: { xs: 1.5, sm: 2 },
                borderWidth: { xs: '1px 0 0', md: '0 0 0 1px' },
                borderStyle: 'solid',
                borderColor: 'divider',
              }}
            >
              <DetailSection
                title="Receipt Details"
                icon="mdi:receipt-text-outline"
                helpText="Recorded receipt amount, payment method, and links between provisional documents and receipts."
              >
                <DetailGrid>
                  <DetailField
                    label="Receipt date"
                    value={
                      receipt.receiptDate ? dayjs(receipt.receiptDate).format('DD MMM YYYY') : null
                    }
                  />
                  <DetailField
                    label={receipt.settlementSnapshot ? 'Submitted amount' : 'Amount paid'}
                    value={
                      receipt.settlementSnapshot
                        ? receiptSnapshotAmount(
                            receipt.settlementSnapshot.submittedAmount,
                            receipt.currency
                          )
                        : formatNumber(receipt.totalPaidAmount, 'INR')
                    }
                  />
                  {receipt.receiptScope === 3 && (
                    <>
                      <DetailField label="Receipt covers" value="Fees and charges" />
                      <DetailField
                        label="Fees including late fees"
                        value={formatNumber(receipt.feePaidAmount, 'INR')}
                      />
                      <DetailField
                        label="Charges"
                        value={formatNumber(receipt.chargePaidAmount, 'INR')}
                      />
                    </>
                  )}
                  <DetailField label="Academic year" value={receipt.academicYearName} />
                  <DetailField
                    label="Payment method"
                    value={receipt.paymentMethodLabel || 'Not recorded'}
                  />
                  {FEE_RECEIPT_VERIFICATION_LABELS[
                    receipt.verificationStatus as keyof typeof FEE_RECEIPT_VERIFICATION_LABELS
                  ] && (
                    <DetailField
                      label="Verification"
                      value={
                        FEE_RECEIPT_VERIFICATION_LABELS[
                          receipt.verificationStatus as keyof typeof FEE_RECEIPT_VERIFICATION_LABELS
                        ]
                      }
                    />
                  )}
                  {receipt.linkedFinalReceiptNumber && (
                    <DetailField
                      label="Final receipt"
                      value={relatedReceipt(receipt.linkedFinalReceiptNumber, receipt.linkedFinalReceiptId)}
                    />
                  )}
                  {receipt.linkedProvisionalReceiptNumber && (
                    <DetailField
                      label="Provisional receipt"
                      value={relatedReceipt(receipt.linkedProvisionalReceiptNumber, receipt.linkedProvisionalReceiptId)}
                    />
                  )}
                  {receipt.siblingReceiptNumber && (
                    <DetailField label="Related receipt" value={receipt.siblingReceiptNumber} />
                  )}
                  {receipt.remarks && (
                    <DetailField fullWidth label="Remarks" value={receipt.remarks} />
                  )}
                </DetailGrid>
              </DetailSection>
              <ReceiptSettlementSection receipt={receipt} />
              <ReceiptPayerSection receipt={receipt} />
            </Stack>
          </Box>
        )}
      </DialogScrollContent>
      <DialogActions
        sx={{ px: 2, py: 1.5, gap: 1, flexWrap: 'wrap', borderTop: 1, borderColor: 'divider' }}
        disableSpacing
      >
        <Button
          disabled={!receiptBlobUrl}
          variant="outlined"
          size="small"
          startIcon={<Iconify icon="mdi:printer-outline" />}
          onClick={() => receiptBlobUrl && printPdf(receiptBlobUrl, 'Receipt print document')}
        >
          Print
        </Button>
        <Button
          component="a"
          href={receiptBlobUrl || undefined}
          download={receipt?.pdfFileName || `Receipt-${receipt?.receiptNumber || receiptId}.pdf`}
          disabled={!receiptBlobUrl}
          variant="contained"
          size="small"
          startIcon={<Iconify icon="mdi:download" />}
        >
          Download PDF
        </Button>

      </DialogActions>
    </CustomDialog>
  );
};

export default ReceiptPreviewDialog;