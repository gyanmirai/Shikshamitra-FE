import type { ReactNode } from 'react';
import type {
  ConcessionPolicyOption,
  ConcessionRequestContext,
} from 'src/redux/finance/ConcessionManagement/types';

import { Box } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';
import { DetailField } from 'src/screens/finance/components/detail-view';

import RequestEnteredInstallmentTable from './RequestEnteredInstallmentTable';
import { validateConcessionInstallments } from '../concessionValueValidation';

type InstallmentContext = {
  formik: any;
  requestContext?: ConcessionRequestContext;
  policy: ConcessionPolicyOption;
};

function getInstallmentData({ formik, requestContext, policy }: InstallmentContext) {
  const { values } = formik;
  const selectedHeads = new Set<string>(values.selectedFeeHeads[values.concessionTypeId] || []);
  const lines = (requestContext?.eligibleDueFees || []).filter(
    (line) => selectedHeads.has(line.feeHeadId) && line.eligibleConcessionAmount > 0
  );
  const entries: Record<string, number | string> = values.dueFeeEntries || {};
  const validationErrors = validateConcessionInstallments(
    [...selectedHeads],
    entries,
    requestContext,
    policy
  );
  const enteredTotal = lines.reduce((sum, line) => sum + Number(entries[line.dueFeeId] || 0), 0);
  const percentage = policy.calculationMethod === 'Percentage';
  const maximum = percentage
    ? Math.min(100, policy.maximumPercentage ?? 100)
    : (policy.maximumFixedAmount ?? Number.POSITIVE_INFINITY);
  return { lines, validationErrors, enteredTotal, percentage, maximum };
}

export function RequestEnteredAllowance({ formik, requestContext, policy }: InstallmentContext) {
  return <Allowance {...getInstallmentData({ formik, requestContext, policy })} inHeader />;
}

function Allowance({
  lines,
  validationErrors,
  enteredTotal,
  percentage,
  maximum,
  inHeader = false,
}: ReturnType<typeof getInstallmentData> & { inHeader?: boolean }) {
  if (!Number.isFinite(maximum) || !lines.length) return null;

  const hasInvalidEntries = Object.keys(validationErrors).length > 0;
  const remaining = Math.max(0, Number((maximum - enteredTotal).toFixed(2)));
  const allowanceValue = (amount: number) =>
    percentage ? `${amount}%` : formatNumber(amount, 'INR');
  return (
    <Box
      role="status"
      aria-label="Concession request allowance"
      aria-live="polite"
      aria-atomic="true"
      sx={{
        mb: inHeader ? 0 : 1.5,
        fontVariantNumeric: 'tabular-nums',
        ...(inHeader && { textAlign: { xs: 'left', md: 'right' } }),
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          gap: inHeader ? { xs: 1.5, sm: 2 } : 2,
          ...(inHeader && { justifyContent: { xs: 'flex-start', md: 'flex-end' } }),
        }}
      >
        {[
          { label: 'Maximum concession allowed', value: allowanceValue(maximum) },
          {
            label: 'Entered',
            value: hasInvalidEntries ? '—' : allowanceValue(Number(enteredTotal.toFixed(2))),
          },
          { label: 'Remaining', value: hasInvalidEntries ? '—' : allowanceValue(remaining) },
        ].map(({ label, value }) => (
          <DetailField
            key={label}
            layout={inHeader ? 'stacked' : 'inline'}
            label={inHeader ? label : `${label}: `}
            value={value}
          />
        ))}
      </Box>
    </Box>
  );
}

export default function RequestEnteredInstallments({
  formik,
  requestContext,
  policy,
  feeHeadId,
  guided = false,
  breakdownFooter,
}: InstallmentContext & {
  /** Restrict visible rows only; all selected fees still share the request limit. */
  feeHeadId?: string;
  guided?: boolean;
  breakdownFooter?: ReactNode;
}) {
  const data = getInstallmentData({ formik, requestContext, policy });
  const { lines, validationErrors, enteredTotal, percentage, maximum } = data;
  const visibleLines = feeHeadId ? lines.filter((line) => line.feeHeadId === feeHeadId) : lines;

  return (
    <Box sx={{ minWidth: 0 }}>
      {!guided && <Allowance {...data} />}
      <RequestEnteredInstallmentTable
        key={JSON.stringify([
          requestContext?.studentId,
          requestContext?.academicYearId,
          requestContext?.studentFeeStructureId,
          policy.concessionPolicyVersionId,
          formik.values.concessionTypeId,
          feeHeadId,
          visibleLines.map((line) => [line.dueFeeId, line.eligibleConcessionAmount]),
        ])}
        formik={formik}
        lines={visibleLines}
        allLines={lines}
        validationErrors={validationErrors}
        percentage={percentage}
        maximum={maximum}
        enteredTotal={enteredTotal}
        tableKey={feeHeadId || 'all'}
        guided={guided}
        breakdownFooter={breakdownFooter}
      />
    </Box>
  );
}
