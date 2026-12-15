import { useId, useState } from 'react';
import { fNumber } from 'src/utils/format-number';
import { formatDateOnly } from 'src/utils/date-only';
import { Box, Alert, Stack, Button, Typography } from '@mui/material';
import { usePersonalNotificationFinanceRecordQuery, useDownloadPersonalNotificationReceiptMutation } from 'src/redux/communication/notification-self-api';

const statuses: Record<string, string> = {
  'Finance.Receipt.Issued': 'Receipt available',
  'Finance.Payment.PendingVerification': 'Awaiting verification',
  'Finance.Payment.VerificationRejected': 'Verification rejected',
};

export function NotificationFinanceRecordAction({ owner, id, isFeeReminder }: { owner: string; id: string; isFeeReminder: boolean }) {
  const detailsId = useId();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const query = usePersonalNotificationFinanceRecordQuery({ owner, id }, { skip: !open, refetchOnMountOrArgChange: true });
  const [download, downloading] = useDownloadPersonalNotificationReceiptMutation();
  const record = query.currentData;
  const detailLabel = isFeeReminder ? 'fee details' : 'payment details';

  async function downloadReceipt(receiptId: string) {
    if (!record || downloading.isLoading) return;
    setError(false);
    try {
      const pdf = await download({ owner, studentId: record.studentId, academicYearId: record.academicYearId, receiptId }).unwrap();
      const url = URL.createObjectURL(pdf);
      const link = document.createElement('a');
      link.href = url;
      link.download = `receipt-${receiptId}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(true);
    }
  }

  return (
    <>
      <Button size="small" aria-expanded={open} aria-controls={detailsId} sx={{ mt: 0.5, px: 0 }}
        onClick={() => { setError(false); setOpen(!open); }}>
        {open ? 'Hide' : 'View'} {detailLabel}
      </Button>
      <Box id={detailsId} hidden={!open}>
        {open && query.isFetching && <Typography role="status" variant="body2">Loading {detailLabel}…</Typography>}
        {open && query.isError && <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
          {isFeeReminder ? 'Fee details are unavailable.' : 'Payment details are unavailable.'}
        </Alert>}
        {open && !query.isError && !query.isFetching && record && <Stack spacing={0.5} alignItems="flex-start">
          {record.due ? (
            <>
              <Typography variant="body2">{record.studentName}</Typography>
              <Typography variant="body2">Due {formatDateOnly(record.due.dueDate, 'D MMM YYYY')}</Typography>
              <Typography variant="body2">Current balance {fNumber(record.due.outstandingAmount, {
                style: 'currency', currency: 'INR', minimumFractionDigits: 2,
              })}</Typography>
            </>
          ) : <Typography variant="body2">{record.studentName} · {statuses[record.status] ?? 'Payment updated'}</Typography>}
          {record.receipts.map((receipt) => <Button key={receipt.id} size="small" disabled={downloading.isLoading}
            onClick={() => downloadReceipt(receipt.id)} sx={{ px: 0 }}>
            Download {receipt.isProvisional ? 'provisional receipt' : 'receipt'} {receipt.receiptNumber}
          </Button>)}
          {error && <Alert severity="error">The receipt could not be downloaded.</Alert>}
        </Stack>}
      </Box>
    </>
  );
}
