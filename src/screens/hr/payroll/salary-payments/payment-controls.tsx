import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { CustomTabs } from 'src/components/custom-tabs';
import { Tab, Stack, Button, Typography } from '@mui/material';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';

import type { PaymentAccess } from './payment-access';
import type { usePaymentPage } from './use-payment-page';
import type { usePaymentSelection } from './use-payment-selection';
import type { usePayrollMonth } from '../payroll-cycle/use-payroll-month';

type Props = {
  period: ReturnType<typeof usePayrollMonth>;
  page: ReturnType<typeof usePaymentPage>;
  batch: ReturnType<typeof usePaymentSelection>;
  access: PaymentAccess;
};
const tabLabels = { unpaid: 'Unpaid', paid: 'Paid', review: 'Under review' } as const;
export function PaymentControls({
  period: [month, setMonth],
  page: { tab, setTab, summary },
  batch,
  access,
}: Props) {
  return (
    <Stack
      gap={1}
      sx={{ px: 2, pt: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}
    >
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ md: 'center' }}
        justifyContent="space-between"
        gap={1}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ sm: 'center' }}
          gap={1}
          sx={{ minWidth: 0 }}
        >
          <DatePicker
            label="Pay period"
            value={month}
            views={['month', 'year']}
            onChange={setMonth}
            slotProps={{ textField: { size: 'small' } }}
            sx={{ width: { xs: '100%', sm: 210 } }}
          />
          <CustomTabs
            density="compact"
            value={tab}
            onChange={(_, value) => setTab(value)}
            aria-label="Payment status"
          >
            {(['unpaid', 'paid', 'review'] as const).map((value) => (
              <Tab
                key={value}
                value={value}
                label={summary ? `${tabLabels[value]} (${summary[value]})` : tabLabels[value]}
              />
            ))}
          </CustomTabs>
        </Stack>
        <Typography variant="subtitle2" color="text.secondary" sx={{ flexShrink: 0 }}>
          {summary &&
            `${tabLabels[tab]} this month · ${formatPayrollCurrency(summary[`${tab}NetPay`])}`}
        </Typography>
      </Stack>
      {access.canRecord && tab === 'unpaid' && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="flex-end"
          flexWrap="wrap"
          gap={1}
        >
          {batch.count > 0 && (
            <Button
              size="small"
              color="inherit"
              onClick={batch.clear}
              disabled={batch.blocked}
              sx={{ mr: 'auto' }}
            >
              Clear selection ({batch.count})
            </Button>
          )}
          {access.canPrepareSheet && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.download} />}
              disabled={batch.blocked || !batch.sheetRows.length}
              onClick={() => batch.open('sheet')}
            >
              Download bank sheet ({batch.sheetRows.length})
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            startIcon={<Iconify icon={GlobalIcons.paymentSummary} />}
            disabled={batch.blocked || !batch.recordRows.length}
            onClick={() => batch.open('record')}
          >
            Record payments ({batch.recordRows.length})
          </Button>
        </Stack>
      )}
    </Stack>
  );
}

export function emptyPayments({ tab, summary }: Props['page'], monthLabel: string) {
  if (tab === 'review') return `No salary payments need review for ${monthLabel}.`;
  if (tab === 'paid') return `No payments recorded for ${monthLabel}.`;
  if (summary?.review) return 'Check Under review for payments awaiting verification.';
  if (summary?.paid) return `Every issued payslip for ${monthLabel} is recorded as paid.`;
  return `No issued payslips for ${monthLabel}. Lock payroll first.`;
}
