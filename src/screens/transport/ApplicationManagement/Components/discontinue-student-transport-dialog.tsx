'use client';

import type { Dayjs } from 'dayjs';
import type {
  StudentTransportDiscontinueInput,
  StudentTransportDiscontinueResult,
} from 'src/redux/transport/student-transport-profile-api';

import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DetailField } from 'src/components/detail-view';
import ShakingTextField from 'src/components/shaking-text-field';
import { shikshaMitraToast } from 'src/components/toast';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';
import { toDateOnly, parseDateOnly, formatDateOnly } from 'src/utils/date-only';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Alert,
  Box,
  Stack,
  Button,
  Divider,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useDiscontinueStudentTransportMutation,
  usePreviewStudentTransportDiscontinuationMutation,
} from 'src/redux/transport/student-transport-profile-api';

import { formatFare } from './request-fare';

type Props = {
  studentId: string;
  academicYearId: string;
  assignmentId: string;
  studentName: string;
  minDate: string;
  maxDate: string;
  onClose: () => void;
  onSuccess: () => void;
};

const dateFormat = 'DD/MM/YYYY';
const reasonLimit = 500;

function discontinueError(error: unknown) {
  const problem = parseApiProblemDetail(error);
  switch (problem.errorCode) {
    case 'TR:Application:080006':
    case 'TR:Application:080013':
      return 'Select a valid last service date within the allowed academic year.';
    case 'TR:Application:080011':
      return 'The assignment or fee preview changed. Preview the discontinuation again.';
    case 'TR:Application:080012':
      return !isGenericApiProblemMessage(problem.detail) && problem.detail !== problem.errorCode
        ? problem.detail
        : 'Finance cannot safely cancel the future fees yet. Review the Finance issue and preview again.';
    default:
      return 'Could not complete the transport discontinuation. Try again.';
  }
}

function countLabel(count: number) {
  return `${count} ${count === 1 ? 'installment' : 'installments'}`;
}

function DiscontinuationPreview({ quote }: { quote: StudentTransportDiscontinueResult }) {
  const blocked = quote.financeStatus === 'Blocked' || !quote.canConfirm || !quote.previewToken;
  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <DetailField
          label="Last service date"
          value={formatDateOnly(quote.lastServiceDate, dateFormat)}
          labelAppearance="standard"
        />
        <DetailField
          label="Seat released from"
          value={formatDateOnly(quote.effectiveEndDate, dateFormat)}
          labelAppearance="standard"
        />
      </Box>
      <Divider />
      {!blocked &&
        (quote.financeStatus === 'NoFee' ? (
          <Typography variant="body2" color="text.secondary">
            No transport fees need to be cancelled for this assignment.
          </Typography>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <DetailField
              label="Future fees to cancel"
              labelAppearance="standard"
              value={
                <Typography variant="subtitle1">{formatFare(quote.cancelledAmount)}</Typography>
              }
              secondary={countLabel(quote.cancelledInstallmentCount)}
            />
            <DetailField
              label="Fees retained for review"
              labelAppearance="standard"
              value={
                <Typography variant="subtitle1">{formatFare(quote.retainedAmount)}</Typography>
              }
              secondary={countLabel(quote.retainedInstallmentCount)}
            />
          </Box>
        ))}
      <Typography variant="body2" color="text.secondary">
        Finance will cancel eligible unpaid installments for periods wholly after the last service
        date. Paid, partially paid, protected or overlapping installments remain for Finance review.
        Existing payments and receipts are preserved; this action creates no automatic refund or
        credit.
      </Typography>
      {blocked && (
        <Alert severity="warning">
          {quote.blockedReason ||
            'This discontinuation cannot be confirmed. Refresh the preview after resolving the issue.'}
        </Alert>
      )}
      {!blocked && quote.financeStatus === 'ReviewRequired' && (
        <Alert severity="warning">
          {quote.reviewMessage || 'Some installments require Finance review after discontinuation.'}
        </Alert>
      )}
    </Stack>
  );
}

export default function DiscontinueStudentTransportDialog({
  studentId,
  academicYearId,
  assignmentId,
  studentName,
  minDate,
  maxDate,
  onClose,
  onSuccess,
}: Props) {
  const [date, setDate] = useState<Dayjs | null>(null);
  const [reason, setReason] = useState('');
  const [requestId] = useState(() => globalThis.crypto.randomUUID());
  const [quote, setQuote] = useState<StudentTransportDiscontinueResult>();
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const pending = useRef(false);
  const [preview, previewState] = usePreviewStudentTransportDiscontinuationMutation();
  const [confirm, confirmState] = useDiscontinueStudentTransportMutation();
  const busy = previewState.isLoading || confirmState.isLoading;
  const lastServiceDate = toDateOnly(date);
  const validDate = Boolean(
    date?.isValid() && lastServiceDate >= minDate && lastServiceDate <= maxDate
  );
  const validReason = Boolean(reason.trim() && reason.trim().length <= reasonLimit);
  const dateError = submitted && !validDate;
  const reasonError = submitted && !validReason;
  const canConfirm = Boolean(
    quote?.canConfirm && quote.financeStatus !== 'Blocked' && quote.previewToken
  );

  function returnToInput() {
    setQuote(undefined);
    setError('');
  }

  const submit = async () => {
    setSubmitted(true);
    if (pending.current || busy || !validDate || !validReason || (quote && !canConfirm)) return;
    pending.current = true;
    setError('');
    const body: StudentTransportDiscontinueInput = {
      studentId,
      academicYearId,
      assignmentId,
      lastServiceDate,
      reason: reason.trim(),
      requestId,
    };
    try {
      const response = quote?.previewToken
        ? await confirm({ ...body, previewToken: quote.previewToken }).unwrap()
        : await preview(body).unwrap();
      if (response.assignmentId !== assignmentId || response.lastServiceDate !== lastServiceDate) {
        setQuote(undefined);
        setError(
          'The result no longer matches this assignment. Preview the discontinuation again.'
        );
        return;
      }
      if (!quote || !response.canConfirm || response.financeStatus === 'Blocked') {
        setQuote(response);
        return;
      }
      shikshaMitraToast.success({ message: 'Transport discontinuation scheduled.' });
      onSuccess();
      onClose();
    } catch (issue) {
      const message = discontinueError(issue);
      setError(message);
      const code = parseApiProblemDetail(issue).errorCode;
      if (
        code === 'TR:Application:080011' ||
        code === 'TR:Application:080012' ||
        code === 'TR:Application:080013'
      )
        setQuote(undefined);
      shikshaMitraToast.error({ message });
    } finally {
      pending.current = false;
    }
  };

  return (
    <CustomDialog
      open
      maxWidth="sm"
      title="Discontinue Transport"
      titleInfo="Review the final service date and Finance impact before scheduling discontinuation."
      handleClose={onClose}
      disableClose={busy}
      hasUnsavedChanges={Boolean(date || reason)}
      hasForm={false}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          {quote ? (
            <DiscontinuationPreview quote={quote} />
          ) : (
            <>
              <Typography variant="body2">
                Choose the last day <strong>{studentName}</strong> should receive transport service.
                Any assigned seat will remain reserved through that day.
              </Typography>
              <ShakingTextField error={dateError}>
                <DatePicker
                  label="Last service date"
                  format={dateFormat}
                  minDate={parseDateOnly(minDate) ?? undefined}
                  maxDate={parseDateOnly(maxDate) ?? undefined}
                  value={date}
                  onChange={(value) => {
                    setDate(value);
                    setError('');
                  }}
                  disabled={busy}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      required: true,
                      size: 'small',
                      error: dateError,
                      helperText: dateError
                        ? 'Select a last service date within the allowed academic year.'
                        : 'This date is included in the service period.',
                    },
                  }}
                />
              </ShakingTextField>
              <ShakingTextField error={reasonError}>
                <TextField
                  label="Reason for discontinuation"
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setError('');
                  }}
                  inputProps={{ maxLength: reasonLimit }}
                  disabled={busy}
                  fullWidth
                  required
                  error={reasonError}
                  helperText={reasonError ? 'Enter a reason for the transport history.' : undefined}
                  size="small"
                  multiline
                  minRows={2}
                />
              </ShakingTextField>
            </>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button
          variant="outlined"
          color="inherit"
          size="small"
          disabled={busy}
          startIcon={<Iconify icon={quote ? GlobalIcons.back : GlobalIcons.cancel} />}
          onClick={quote ? returnToInput : onClose}
        >
          {quote ? 'Back' : 'Cancel'}
        </Button>
        <Button
          variant="contained"
          color={quote ? 'error' : 'inherit'}
          size="small"
          loading={busy}
          startIcon={<Iconify icon={quote ? GlobalIcons.sectionCancel : GlobalIcons.eye} />}
          disabled={busy || Boolean(quote && !canConfirm)}
          onClick={submit}
        >
          {quote ? 'Confirm discontinuation' : 'Preview discontinuation'}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
