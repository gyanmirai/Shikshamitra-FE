import type { EsiRule } from 'src/redux/hr/statutory-scheme-api';

import { Alert, Stack, Button, Skeleton, Typography } from '@mui/material';

import { esiRequestError } from './esi-request-error';
import { formatEsiCurrency } from './esi-statutory-utils';

type Props = {
  rules: { currentData?: EsiRule; isError: boolean; error?: unknown; refetch: () => unknown };
};

export function EsiAutomaticCalculation({ rules }: Props) {
  if (rules.isError)
    return (
      <Alert severity="error" action={<Button onClick={() => rules.refetch()}>Retry</Button>}>
        {esiRequestError(rules.error, 'Statutory rates could not be loaded. Retry to check again.')}
      </Alert>
    );
  if (!rules.currentData)
    return (
      <Skeleton
        variant="text"
        width={280}
        sx={{ maxWidth: '100%' }}
        aria-label="Loading statutory rates"
      />
    );
  const rule = rules.currentData;
  return (
    <Stack direction="row" useFlexGap flexWrap="wrap" spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Employee share <strong>{rule.employeePercentage}%</strong>
      </Typography>
      <Typography variant="body2" color="text.secondary">
        School share <strong>{rule.employerPercentage}%</strong>
      </Typography>
    </Stack>
  );
}

export function esiCalculationHelp(rule?: EsiRule): string {
  const explanation =
    'Eligibility uses full-month ESIC wages. Contributions use payable ESIC wages after attendance adjustments. Salary components define what is included. Contribution-period continuity is applied automatically. Each share is rounded up to the next rupee.';
  return rule
    ? `${explanation} The standard monthly wage ceiling is ${formatEsiCurrency(rule.standardWageCeiling)}; for persons with disability it is ${formatEsiCurrency(rule.disabilityWageCeiling)}. Average daily wages up to ${formatEsiCurrency(rule.employeeShareDailyWageExemption)} are exempt from the employee share; the school share still applies.`
    : explanation;
}
