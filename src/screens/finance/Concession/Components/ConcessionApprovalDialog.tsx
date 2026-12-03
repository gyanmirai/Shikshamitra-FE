'use client';

import type { ConcessionApprovalPreview } from 'src/redux/finance/ConcessionManagement/types';

import { useRef, useState, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import { useApproveConcessionRequestMutation } from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import ConcessionDialogStudentDetails from './ConcessionDialogStudentDetails';
import ConcessionApprovalSummary from './ConcessionApprovalSummary';
import ConcessionRefundPaymentFields from './ConcessionRefundPaymentFields';
import {
  concessionApprovalSuccessMessage,
  emptyConcessionRefundPayment,
  getConcessionRefundPaymentCommand,
  requiresConcessionRefundPayment,
  requiresFreshConcessionApproval,
  isConcessionApprovalOutcomeUnknown,
  unknownConcessionApprovalMessage,
} from './concessionRefundPayment';

import type { CashRefundRoutingValues } from '../../feeRefund/Components/CashRefundRouting';

import type { ConcessionDecisionStudent } from '../type';

interface ConcessionApprovalDialogProps {
  requestId: string;
  academicYearId?: string;
  academicYearName?: string;
  student?: ConcessionDecisionStudent | null;
  concessionName: string;
  policyCode?: string;
  initialPreview: ConcessionApprovalPreview;
  refreshPreview: () => Promise<ConcessionApprovalPreview | null>;
  onClose: () => void;
}

export default function ConcessionApprovalDialog({
  requestId,
  academicYearId,
  academicYearName,
  student,
  concessionName,
  policyCode,
  initialPreview,
  refreshPreview,
  onClose,
}: ConcessionApprovalDialogProps) {
  const [preview, setPreview] = useState<ConcessionApprovalPreview | null>(initialPreview);
  const [note, setNote] = useState('');
  const [refundDraft, setRefundDraft] = useState(emptyConcessionRefundPayment);
  const requiresRefund = requiresConcessionRefundPayment(preview);
  const refundPayment = getConcessionRefundPaymentCommand(preview, refundDraft);
  const refreshCash = refundDraft.method === 'Cash' && preview?.canFundCashRefund === false;
  const setCashRouting = useCallback((values: CashRefundRoutingValues | null) => {
    setRefundDraft((current) => ({ ...current, expenseCategoryId: values?.expenseCategoryId }));
  }, []);
  const [busy, setBusy] = useState(false);
  const [approvalUncertain, setApprovalUncertain] = useState(false);
  const inFlight = useRef(false);
  const command = useRef<{ payload: string; run: () => Promise<void> } | null>(null);
  const [approveRequest] = useApproveConcessionRequestMutation();

  const handleDecision = async () => {
    if (
      inFlight.current ||
      (!approvalUncertain && !refreshCash && requiresRefund && !refundPayment)
    )
      return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (approvalUncertain && command.current) {
        await command.current.run();
        return;
      }
      if (!preview || refreshCash) {
        setPreview(await refreshPreview());
        setRefundDraft(emptyConcessionRefundPayment);
        return;
      }
      const body = {
        message: note.trim() || undefined,
        requestConcurrencyStamp: preview.requestConcurrencyStamp,
        previewFingerprint: preview.previewFingerprint,
        ...(refundPayment && { refundPayment }),
      };
      const payload = JSON.stringify(body);
      if (command.current?.payload !== payload) {
        const key = window.crypto.randomUUID();
        command.current = {
          payload,
          run: async () => {
            const result = await approveRequest({
              studentConcessionTypeRequestId: requestId,
              body: { ...body, idempotencyKey: key },
            }).unwrap();
            shikshaMitraToast.success({
              message: concessionApprovalSuccessMessage(result?.refundRequests),
            });
            onClose();
          },
        };
      }
      await command.current.run();
    } catch (error) {
      const problem = parseApiProblemDetail(error);
      const uncertain =
        (approvalUncertain || (Boolean(preview) && !refreshCash)) &&
        isConcessionApprovalOutcomeUnknown(error);
      setApprovalUncertain(uncertain);
      if (requiresFreshConcessionApproval(problem.errorCode)) {
        setPreview(null);
        setRefundDraft(emptyConcessionRefundPayment);
      }
      shikshaMitraToast.error({
        message: uncertain ? unknownConcessionApprovalMessage : problem.detail,
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <CustomDialog
      open
      handleClose={onClose}
      title="Approve Concession"
      titleInfo="Add an optional note to record with the approval."
      disableClose={busy || approvalUncertain}
      guardUnsavedChanges={false}
      maxWidth={requiresRefund ? 'sm' : 'xs'}
    >
      <DialogScrollContent sx={{ pb: 4 }}>
        <Stack spacing={2} aria-busy={busy}>
          <ConcessionDialogStudentDetails student={student} />
          <ConcessionApprovalSummary
            academicYear={academicYearName}
            concessionType={concessionName}
            policyCode={policyCode}
            amount={preview?.totalApprovedAmount}
          />
          {approvalUncertain && (
            <Alert severity="warning">{unknownConcessionApprovalMessage}</Alert>
          )}
          {!preview && (
            <Typography variant="body2" role="status">
              Refresh the approval amount before continuing.
            </Typography>
          )}
          {preview && requiresRefund && (
            <ConcessionRefundPaymentFields
              impact={preview}
              academicYearId={academicYearId}
              approvedAmount={preview.totalApprovedAmount}
              value={refundDraft}
              onChange={setRefundDraft}
              onCashRoutingChange={setCashRouting}
              disabled={busy || approvalUncertain}
            />
          )}
          {preview && !preview.autoCreateRefund && preview.refundRequestAmount > 0 && (
            <Typography variant="body2">
              Create the linked refund of {formatNumber(preview.refundRequestAmount, 'INR')} manually after approval.
            </Typography>
          )}
          <TextField
            fullWidth
            multiline
            rows={3}
            size="small"
            label="Approval note (optional)"
            name="approvalNote"
            value={note}
            disabled={busy || approvalUncertain}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
            onChange={(event) => setNote(event.target.value)}
          />
        </Stack>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          type="button"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          variant="outlined"
          size="small"
          disabled={busy || approvalUncertain}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          startIcon={<Iconify icon={preview ? GlobalIcons.tick : GlobalIcons.refresh} />}
          variant="contained"
          color={preview ? 'success' : 'inherit'}
          size="small"
          loading={busy}
          disabled={!approvalUncertain && !refreshCash && requiresRefund && !refundPayment}
          onClick={handleDecision}
        >
          {refreshCash
            ? 'Refresh amount'
            : approvalUncertain
              ? 'Retry approval'
              : preview
                ? requiresRefund && refundDraft.method === 'Cash'
                  ? 'Approve and pay cash'
                  : 'Approve'
                : 'Refresh amount'}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
