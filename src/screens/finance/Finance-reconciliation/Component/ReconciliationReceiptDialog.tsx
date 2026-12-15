'use client';

import type { DialogProps } from '@mui/material';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import PdfPreview from 'src/components/preview-document/pdf-preview';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Button, Typography, DialogActions } from '@mui/material';
import {
  FinanceListSkeleton,
  FinanceDocumentSkeleton,
} from 'src/screens/finance/components/FinanceContentSkeletons';
import { DetailGrid, DetailField, DetailSection } from 'src/screens/finance/components/detail-view';
import { reconciliationPaymentEvidence } from './reconciliationPaymentEvidence';

interface ReconciliationReceiptData {
  id: string;
  receiptNumber: string;
  finalReceiptNumber?: string | null;
  provisionalReceiptNumber?: string | null;
  studentName: string;
  studentId: string;
  amount: number;
  paymentMethod: string;
  paymentMethodLabel: string;
  receiptDate: string;
  grNumber?: string | number | null;
  rollNumber: number;
  class: string;
  division: string;
  board: string;
  medium: string;
  status: number;
  statusLabel: string;
  remarks?: string;
  instrumentDetails?: Record<string, string> | null;
}

interface ReconciliationReceiptDialogProps extends Omit<DialogProps, 'open' | 'onClose'> {
  open: boolean;
  onClose: () => void;
  receiptData: ReconciliationReceiptData | null;
  receiptBlobUrl: string | null;
  isLoading?: boolean;
  onDownload?: () => void;
  onOpenInNewTab?: () => void;
}

const ReconciliationReceiptDialog = ({
  open,
  onClose,
  receiptData,
  receiptBlobUrl,
  isLoading = false,
  onDownload,
  onOpenInNewTab,
  ...props
}: ReconciliationReceiptDialogProps) => {
  if (!open) return null;

  const pdfActionsDisabled = !receiptData || isLoading || !receiptBlobUrl;

  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      title="Receipt Details"
      titleInfo="View or download the receipt for this payment record."
      maxWidth="md"
      hasForm={false}
      guardUnsavedChanges={false}
      {...props}
    >
      <DialogScrollContent>
        {!receiptData ? (
          <FinanceListSkeleton label="Loading receipt details" columns={3} rows={2} />
        ) : (
          <Stack spacing={2}>
            <DetailSection
              title="Receipt Information"
              icon={GlobalIcons.receiptIcon}
              helpText="The receipt number, date and student details recorded for this payment."
            >
              <DetailGrid>
                <DetailField
                  label={receiptData.finalReceiptNumber ? 'Final receipt number' :
                    receiptData.provisionalReceiptNumber ? 'Provisional receipt number' : 'Receipt number'}
                  value={receiptData.finalReceiptNumber || receiptData.receiptNumber}
                />
                {receiptData.finalReceiptNumber && receiptData.finalReceiptNumber !== receiptData.receiptNumber && (
                  <DetailField
                    label="Provisional receipt number"
                    value={receiptData.provisionalReceiptNumber ?? receiptData.receiptNumber}
                  />
                )}
                <DetailField label="Receipt date" value={receiptData.receiptDate} />
                <DetailField label="Student name" value={receiptData.studentName} />
                <DetailField label="GR number" value={receiptData.grNumber} />
                <DetailField label="Roll number" value={String(receiptData.rollNumber)} />
                <DetailField label="Class" value={receiptData.class} />
                <DetailField label="Division" value={receiptData.division} />
                <DetailField label="Board" value={receiptData.board} />
                <DetailField label="Medium" value={receiptData.medium} />
              </DetailGrid>
            </DetailSection>

            <DetailSection
              title="Payment Details"
              icon={GlobalIcons.paymentSummary}
              helpText="The recorded payment method, receipt amount in INR and verification status."
            >
              <DetailGrid>
                <DetailField label="Payment method" value={receiptData.paymentMethodLabel} />
                <DetailField label="Amount" value={formatNumber(receiptData.amount, 'INR')} />
                <DetailField label="Status" value={receiptData.statusLabel} />
                {reconciliationPaymentEvidence(receiptData.instrumentDetails).map((field) => (
                  <DetailField key={field.label} {...field} />
                ))}
              </DetailGrid>
            </DetailSection>

            {receiptData.remarks && (
              <DetailSection
                title="Remarks"
                icon={GlobalIcons.notebook}
                helpText="Remarks recorded for this payment verification."
              >
                <Typography
                  variant="body2"
                  sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                  {receiptData.remarks}
                </Typography>
              </DetailSection>
            )}

            <DetailSection
              title="Receipt PDF"
              icon={GlobalIcons.pdf}
              helpText="Preview the receipt document. Use the footer actions to open or download it."
            >
              {isLoading ? (
                <FinanceDocumentSkeleton label="Loading receipt PDF" />
              ) : receiptBlobUrl ? (
                <PdfPreview url={receiptBlobUrl} title="Receipt" showPageText={false} />
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                  PDF preview not available
                </Typography>
              )}
            </DetailSection>
          </Stack>
        )}
      </DialogScrollContent>

      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)', flexWrap: 'wrap', rowGap: 1 }}>
        <Button
          variant="outlined"
          size="small"
          disabled={pdfActionsDisabled || !onOpenInNewTab}
          startIcon={<Iconify icon="mdi:open-in-new" width={18} />}
          onClick={onOpenInNewTab}
        >
          Open in new tab
        </Button>
        <Button
          variant="outlined"
          size="small"
          disabled={pdfActionsDisabled || !onDownload}
          startIcon={<Iconify icon={GlobalIcons.download} width={18} />}
          onClick={onDownload}
        >
          Download
        </Button>
      </DialogActions>
    </CustomDialog>
  );
};

export default ReconciliationReceiptDialog;
