import type { StudentFeeDetailsDto } from 'src/redux/feeCollection/feeCollection';

import { GlobalIcons } from 'src/utils/icons';
import { EmptyContent } from 'src/components/empty-content';
import { financePermissions } from 'src/constants/finance-menu';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useAssignmentDetailsQuery } from 'src/redux/finance/studentFeeAssignment';
import { DetailField, DetailSection } from 'src/screens/finance/components/detail-view';
import { useFinancePermissions } from 'src/screens/finance/hooks/useFinancePermissions';

import { formatFeeDetailsAmount as money } from './student-fee-format';

type StudentYear = { studentId: string; academicYearId: string };

function AssignedFeeStructure({ context }: { context: StudentYear }) {
  const access = useFinancePermissions(financePermissions.fees.structureAssign);
  const query = useAssignmentDetailsQuery(context, {
    skip: !access.canView,
    refetchOnMountOrArgChange: true,
  });

  if (!access.canView) return null;

  const assignment = query.currentData;
  const belongsToStudent =
    assignment &&
    'studentId' in assignment &&
    assignment.studentId === context.studentId &&
    'academicYearId' in assignment &&
    assignment.academicYearId === context.academicYearId;
  let content;

  if (query.isFetching) {
    content = <Skeleton width="70%" role="status" aria-label="Loading assigned fee structure" />;
  } else if (query.isError) {
    const { errorCode } = parseApiProblemDetail(query.error);
    const status = 'status' in query.error ? query.error.status : undefined;
    if (status === 401 || status === 403) return null;
    content =
      errorCode === 'Finance:Assignment:NotAssigned' ? (
        <Typography variant="body2" color="text.secondary">
          No fee structure assigned
        </Typography>
      ) : (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={query.refetch}>
              Retry
            </Button>
          }
        >
          The assigned fee structure could not be loaded.
        </Alert>
      );
  } else if (
    belongsToStudent &&
    'structureName' in assignment &&
    typeof assignment.structureName === 'string'
  ) {
    content = (
      <Stack spacing={0.5}>
        <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
          {assignment.structureName}
        </Typography>
        {'structureRevision' in assignment && typeof assignment.structureRevision === 'number' && (
          <Typography variant="caption" color="text.secondary">
            Revision {assignment.structureRevision}
          </Typography>
        )}
      </Stack>
    );
  } else {
    return null;
  }

  return (
    <DetailSection title="Assigned fee structure" icon={GlobalIcons.admissionDetails}>
      {content}
    </DetailSection>
  );
}

export function StudentFinanceSummary({
  context,
  details,
}: {
  context: StudentYear;
  details: StudentFeeDetailsDto;
}) {
  const overview = details.feeOverview;
  const pendingCharges = details.charges?.filter((charge) => charge.pendingAmount > 0) ?? [];
  const hasActivity =
    details.feeHeads.length ||
    details.charges?.length ||
    details.payments?.length ||
    details.concessions?.length ||
    Object.values(overview).some((value) => typeof value === 'number' && value !== 0);

  if (!hasActivity) {
    return (
      <Stack spacing={2}>
        <AssignedFeeStructure context={context} />
        <EmptyContent title="No fee activity for this academic year." sx={{ py: 3 }} />
      </Stack>
    );
  }

  const principalRows = [
    { label: 'Total fees', value: money(overview.totalFee) },
    { label: 'Concession', value: money(-(overview.concessionAmount ?? 0)) },
    ...(overview.adjustmentCreditAmount
      ? [{ label: 'Adjustment credits', value: money(-overview.adjustmentCreditAmount) }]
      : []),
    { label: 'Fees after deductions', value: money(overview.netFee), subtotal: true },
    { label: 'Paid so far', value: money(-overview.paidFee) },
  ];
  const otherAmounts = [
    { label: 'Refunded fees', value: overview.refundedAmount },
    { label: 'Excess fees paid', value: overview.overpaymentAmount },
    { label: 'Fees in reconciliation', value: overview.reconciliationAmount },
  ].filter(({ value }) => value != null && value !== 0);

  return (
    <Box sx={{ containerType: 'inline-size' }}>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: 'minmax(0, 1fr)',
          '@container (min-width: 680px)': {
            gridTemplateColumns: 'minmax(0, 7fr) minmax(0, 4fr)',
          },
        }}
      >
        <DetailSection
          title="School fees"
          icon={GlobalIcons.paymentSummary}
          helpText="School fees after concessions and adjustment credits. Paid so far includes payments applied to school fees. Additional charges are shown separately."
        >
          <Stack spacing={1.5}>
            {principalRows.map(({ label, value, subtotal }) => (
              <Box
                key={label}
                sx={subtotal ? { pt: 1.5, borderTop: 1, borderColor: 'divider' } : undefined}
              >
                <DetailField
                  layout="inline"
                  label={label}
                  value={subtotal ? <strong>{value ?? '—'}</strong> : value}
                />
              </Box>
            ))}
            <Box sx={{ bgcolor: 'background.neutral', borderRadius: 1, px: 1.5, py: 1 }}>
              <Stack
                direction="row"
                alignItems="baseline"
                justifyContent="space-between"
                spacing={1}
              >
                <Typography variant="subtitle1">Pending fees</Typography>
                <Typography
                  variant="h6"
                  sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                >
                  {money(overview.pendingFee) ?? '—'}
                </Typography>
              </Stack>
              {overview.overdueFee != null && overview.overdueFee > 0 && (
                <Typography variant="caption" color="text.secondary">
                  Includes {money(overview.overdueFee)} overdue.
                </Typography>
              )}
            </Box>
          </Stack>
        </DetailSection>
        <Stack spacing={2}>
          <AssignedFeeStructure context={context} />
          <DetailSection
            title="Additional charges"
            icon={GlobalIcons.receiptIcon}
            helpText="Approved charges and late fees still outstanding after payments and waivers."
          >
            {pendingCharges.length ? (
              <Stack spacing={1}>
                {pendingCharges.map((charge) => (
                  <DetailField
                    key={charge.chargeId}
                    layout="inline"
                    label={charge.name}
                    value={money(charge.pendingAmount)}
                  />
                ))}
              </Stack>
            ) : (
              <DetailField layout="inline" label="Pending charges" value={money(0)} />
            )}
          </DetailSection>
          {otherAmounts.length > 0 && (
            <DetailSection title="Other fee activity" icon={GlobalIcons.history}>
              <Stack spacing={1}>
                {otherAmounts.map(({ label, value }) => (
                  <DetailField key={label} layout="inline" label={label} value={money(value)} />
                ))}
              </Stack>
            </DetailSection>
          )}
        </Stack>
      </Box>
    </Box>
  );
}
