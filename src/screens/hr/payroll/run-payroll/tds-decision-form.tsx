import { useState } from 'react';
import { Stack, Button, TextField, Typography } from '@mui/material';

type Props = {
  loading: boolean;
  manualReview: boolean;
  onRecord: (reason: string) => Promise<boolean>;
};

const MAX_REASON_LENGTH = 512;

export function TdsDecisionForm({ loading, manualReview, onRecord }: Props) {
  const [reason, setReason] = useState('');
  return (
    <Stack
      component="form"
      spacing={1}
      sx={{ width: '100%' }}
      onSubmit={async (event: React.FormEvent) => {
        event.preventDefault();
        if (reason.trim() && !loading) await onRecord(reason);
      }}
    >
      {!manualReview && (
        <Typography variant="body2">
          Review this row and choose Salary TDS for supported calculations or Manual salary TDS for
          a verified amount. If no more TDS is due, record the reason for this tax year.
        </Typography>
      )}
      <TextField
        size="small"
        label="Reason no TDS is due"
        value={reason}
        disabled={loading}
        slotProps={{ htmlInput: { maxLength: MAX_REASON_LENGTH } }}
        onChange={(event) => setReason(event.target.value)}
      />
      <Button
        type="submit"
        size="small"
        variant="outlined"
        disabled={loading || !reason.trim()}
        sx={{ alignSelf: 'flex-start' }}
      >
        Record no TDS due
      </Button>
    </Stack>
  );
}
