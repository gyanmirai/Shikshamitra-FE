import { useEffect, useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useGetPayrollFundingOptionsQuery } from 'src/redux/runPayroll/runPayrollApi';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';

export function usePayrollFunding(academicYearId: string, netPay: number, open: boolean) {
  const [selectedId, setSelectedId] = useState('');
  const query = useGetPayrollFundingOptionsQuery(academicYearId, {
    skip: !open || !academicYearId,
    refetchOnMountOrArgChange: true,
  });
  const options = query.currentData ?? [];
  useEffect(() => {
    if (!open) setSelectedId('');
  }, [open, academicYearId]);
  useEffect(() => {
    if (!selectedId && open && query.currentData) {
      setSelectedId(query.currentData.find((bank) => bank.isDefault)?.id ?? '');
    }
  }, [open, query.currentData, selectedId]);
  const selected = options.find((bank) => bank.id === selectedId);
  const balance = selected?.availableBalance;
  const insufficient = balance != null && netPay > 0 && Math.round(netPay * 100) > Math.round(balance * 100);
  return {
    options, selectedId, setSelectedId, selected, netPay, insufficient,
    loading: query.isLoading || query.isFetching, error: query.isError, refetch: query.refetch,
    canConfirm: Boolean(open && selected && balance != null && !insufficient && !query.isFetching && !query.isError),
  };
}

export function PayrollFundingFields({ funding, disabled }: { funding: ReturnType<typeof usePayrollFunding>; disabled?: boolean }) {
  const { options, selectedId, selected, netPay, insufficient } = funding;
  return (
    <Stack spacing={1.5}>
      <TextField select required size="small" fullWidth label="Paying bank account"
        value={options.some((bank) => bank.id === selectedId) ? selectedId : ''}
        onChange={(event) => funding.setSelectedId(event.target.value)}
        disabled={disabled || funding.loading || funding.error}>
        {options.map((bank) => (
          <MenuItem key={bank.id} value={bank.id}>
            {bank.name}{bank.isDefault ? ' (Default)' : ''}
          </MenuItem>
        ))}
      </TextField>
      <Typography variant="body2">Net salary payable: {formatPayrollCurrency(netPay)}</Typography>
      {selected?.availableBalance != null && (
        <>
          <Typography variant="body2">Available balance: {formatPayrollCurrency(selected.availableBalance)}</Typography>
          {!insufficient && <Typography variant="body2">Remaining balance: {formatPayrollCurrency(selected.availableBalance - netPay)}</Typography>}
        </>
      )}
      {funding.loading && <Typography variant="body2">Checking bank balances…</Typography>}
      {funding.error && <Alert severity="error" action={<Button onClick={funding.refetch}>Retry</Button>}>Bank balances could not be loaded.</Alert>}
      {!funding.loading && !funding.error && options.length === 0 && <Alert severity="warning">Configure an active school bank account in Finance settings.</Alert>}
      {selected && selected.availableBalance == null && <Alert severity="warning">Configure this bank account’s opening balance in Finance settings or select another account.</Alert>}
      {insufficient && <Alert severity="error">Insufficient bank balance. Please select another bank account with sufficient funds.</Alert>}
    </Stack>
  );
}
