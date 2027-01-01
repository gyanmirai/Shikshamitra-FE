import type { PayrollProfileDetails } from 'src/redux/hr/employee-payroll-profile-api';

import { useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { FormSectionCard } from 'src/components/form-section-card';
import { useDecidePayrollBankChangeMutation } from 'src/redux/hr/employee-payroll-profile-api';
import { Alert, Button, Stack, Typography } from '@mui/material';

import { DetailRows } from './payroll-profile-details';

type Review = {
  id: string;
  submittedByMe: boolean;
  proposed: PayrollProfileDetails['bankDetails'];
};

export function PayrollBankReview({
  employeeId,
  review,
  disabled,
}: {
  employeeId: string;
  review: Review;
  disabled: boolean;
}) {
  const [decide, status] = useDecidePayrollBankChangeMutation();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const busy = disabled || status.isLoading;
  const bank = review.proposed;
  const submit = async (approve: boolean) => {
    try {
      await decide({ employeeId, requestId: review.id, approve }).unwrap();
      setDone(true);
      shikshaMitraToast.success({
        message: approve ? 'Bank change approved.' : 'Bank change cancelled.',
      });
    } catch {
      setOpen(false);
    }
  };
  if (done) return null;

  return (
    <FormSectionCard title="Bank change awaiting approval" icon="mdi:bank-outline">
      <Stack spacing={1} alignItems="flex-start">
        <Typography variant="body2">
          {review.submittedByMe
            ? 'Another payroll editor must approve your request.'
            : 'Check the proposed account against the bank document before approving.'}
        </Typography>
        {status.isError && (
          <Alert severity="error">
            Could not save the decision. Refresh the profile and check the request.
          </Alert>
        )}
        {!open ? (
          <Button size="small" variant="outlined" disabled={busy} onClick={() => setOpen(true)}>
            Review bank change
          </Button>
        ) : (
          <>
            <DetailRows
              rows={[
                ['Proposed bank', bank.bankName],
                ['Branch', bank.branchName || null],
                ['Account holder', bank.accountHolderName],
                ['Account number', bank.accountNumber],
                ['IFSC code', bank.ifscCode],
              ]}
            />
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Button size="small" disabled={busy} onClick={() => setOpen(false)}>
                Close
              </Button>
              <Button size="small" color="error" disabled={busy} onClick={() => submit(false)}>
                {review.submittedByMe ? 'Withdraw request' : 'Reject change'}
              </Button>
              {!review.submittedByMe && (
                <Button
                  size="small"
                  variant="contained"
                  disabled={busy}
                  onClick={() => submit(true)}
                >
                  Approve bank change
                </Button>
              )}
            </Stack>
          </>
        )}
      </Stack>
    </FormSectionCard>
  );
}
