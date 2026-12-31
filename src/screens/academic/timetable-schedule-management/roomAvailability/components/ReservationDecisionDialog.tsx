import { useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CancelButton from 'src/components/cancel-button';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Stack, Alert, TextField, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

export type ReservationDecision = { id: string; type: 'approve' | 'reject' };

interface DecisionProps {
  decision: ReservationDecision;
  onClose: () => void;
  onApprove?: (id: string) => Promise<boolean> | void;
  onReject?: (id: string, reason: string) => Promise<boolean> | void;
  approving: boolean;
}

export function ReservationDecisionDialog({
  decision,
  onClose,
  onApprove,
  onReject,
  approving,
}: DecisionProps) {
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const approveId = decision.type === 'approve' ? decision.id : null;
  const handleConfirmReject = async () => {
    if (!rejectReason.trim()) {
      setRejectError('Rejection reason is mandatory.');
      return;
    }
    setIsRejecting(true);
    try {
      const ok = await onReject?.(decision.id, rejectReason);
      if (ok === false) return; // parent already showed the error toast
      onClose();
    } finally {
      setIsRejecting(false);
    }
  };
  return (
    <>
      <ConfirmDialog
        open={!!approveId}
        onClose={() => onClose()}
        title="Approve Reservation"
        content="Are you sure you want to approve this reservation?"
        icon="success"
        action={
          <LoadingButton
            size="small"
            variant="contained"
            color="success"
            loading={approving}
            onClick={() => {
              if (approveId && onApprove) {
                onApprove(approveId);
              }
              onClose();
            }}
          >
            Approve
          </LoadingButton>
        }
      />

      <CustomDialog
        open={decision.type === 'reject'}
        handleClose={() => onClose()}
        maxWidth="sm"
        hasForm
        title={
          <Box
            display="flex"
            flexDirection="row"
            gap={1}
            alignItems="center"
            component="span"
            sx={{ fontWeight: 'normal' }}
          >
            <Iconify icon="mdi:close-circle" color="error.main" width={22} height={22} />
            <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
              Reject Reservation
            </Box>
            <CustomTooltip
              arrow
              placement="right"
              title="Provide a reason for rejecting this reservation request. The requester will be notified."
            >
              <Iconify
                icon={GlobalIcons.info}
                sx={{ cursor: 'pointer' }}
                color="info.main"
                width={16}
                height={16}
              />
            </CustomTooltip>
          </Box>
        }
      >
        <DialogScrollContent>
          <Stack spacing={2} sx={{ pt: 1, pb: 2 }}>
            <Alert severity="warning">
              The requester will be notified with your rejection reason.
            </Alert>
            <TextField
              size="small"
              label="Rejection Reason *"
              multiline
              rows={3}
              fullWidth
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              error={!!rejectError}
              helperText={rejectError}
              placeholder="e.g. Clashes with existing timetable. Please choose another slot."
            />
          </Stack>
        </DialogScrollContent>

        <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
          <CancelButton onClick={() => onClose()} />
          <LoadingButton
            size="small"
            variant="contained"
            color="error"
            loading={isRejecting}
            startIcon={<Iconify icon={GlobalIcons.delete} width={16} />}
            onClick={handleConfirmReject}
          >
            Confirm Rejection
          </LoadingButton>
        </DialogActions>
      </CustomDialog>
    </>
  );
}
