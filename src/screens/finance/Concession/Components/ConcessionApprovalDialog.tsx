'use client';

import type { ConcessionApprovalPreview } from 'src/redux/finance/ConcessionManagement/types';

import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import { DetailField } from 'src/screens/finance/components/detail-view';
import { useApproveConcessionRequestMutation } from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import ConcessionDialogStudentDetails from './ConcessionDialogStudentDetails';

import type { ConcessionDecisionStudent } from '../type';

interface ConcessionApprovalDialogProps {
  requestId: string;
  student?: ConcessionDecisionStudent | null;
  concessionName: string;
  initialPreview: ConcessionApprovalPreview;
  refreshPreview: () => Promise<ConcessionApprovalPreview | null>;
  onClose: () => void;
}

export default function ConcessionApprovalDialog({
  requestId,
  student,
  concessionName,
  initialPreview,
  refreshPreview,
  onClose,
}: ConcessionApprovalDialogProps) {
  const [preview, setPreview] = useState<ConcessionApprovalPreview | null>(initialPreview);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const command = useRef<{ payload: string; key: string } | null>(null);
  const [approveRequest] = useApproveConcessionRequestMutation();

  const handleDecision = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (!preview) {
        setPreview(await refreshPreview());
        return;
      }
      const body = {
        message: note.trim() || undefined,
        requestConcurrencyStamp: preview.requestConcurrencyStamp,
        previewFingerprint: preview.previewFingerprint,
      };
      const payload = JSON.stringify(body);
      if (command.current?.payload !== payload) {
        command.current = { payload, key: window.crypto.randomUUID() };
      }
      await approveRequest({
        studentConcessionTypeRequestId: requestId,
        body: { ...body, idempotencyKey: command.current.key },
      }).unwrap();
      shikshaMitraToast.success({ message: 'Concession request approved successfully' });
      onClose();
    } catch (error) {
      const problem = parseApiProblemDetail(error);
      if (
        problem.errorCode === 'Finance:Concession:010020' ||
        problem.errorCode === 'Finance:Concession:030003'
      ) {
        setPreview(null);
      }
      shikshaMitraToast.error({ message: problem.detail });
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
      disableClose={busy}
      guardUnsavedChanges={false}
      maxWidth="xs"
    >
      <DialogScrollContent sx={{ pb: 4 }}>
        <Stack spacing={2} aria-busy={busy}>
          {concessionName && <DetailField label="Concession type" value={concessionName} />}
          <ConcessionDialogStudentDetails student={student} />
          {!preview && (
            <Typography variant="body2" role="status">
              Refresh the approval amount before continuing.
            </Typography>
          )}
          {preview?.autoCreateRefund && preview.refundRequestAmount > 0 && (
            <Typography variant="body2">
              This also creates linked refund requests totaling{' '}
              {formatNumber(preview.refundRequestAmount, 'INR')}.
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
            disabled={busy}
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
          disabled={busy}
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
          onClick={handleDecision}
        >
          {preview ? 'Approve' : 'Refresh amount'}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
