import type { ComponentProps } from 'react';
import type { StudentFeeDetailsDto } from 'src/redux/feeCollection/feeCollection';

import { GlobalIcons } from 'src/utils/icons';
import { parseDateOnly } from 'src/utils/date-only';
import { getSemanticTextStyles } from 'src/theme/styles';
import { EmptyContent } from 'src/components/empty-content';
import { financePermissions } from 'src/constants/finance-menu';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { DetailField, DetailSection } from 'src/components/detail-view';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import {
  useAssignmentDetailsQuery,
  useAssignmentContextsQuery,
} from 'src/redux/finance/studentFeeAssignment';
import { useFinancePermissions } from 'src/screens/finance/hooks/useFinancePermissions';

import { formatFeeDetailsAmount as money } from './student-fee-format';

type StudentYear = { studentId: string; academicYearId: string };

function FeeSummaryField(props: ComponentProps<typeof DetailField>) {
  return (
    <DetailField
      {...props}
      layout="inline"
      labelAppearance="standard"
      labelTypographyProps={{
        variant: 'body2',
        color: 'text.primary',
        fontWeight: 'fontWeightMedium',
      }}
    />
  );
}

function FeeCardLoading({ label, rows }: { label: string; rows: number }) {
  return (
    <Stack role="status" aria-label={label} spacing={1}>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} width={index % 2 === 0 ? '70%' : '45%'} />
      ))}
    </Stack>
  );
}

function AssignedFeeStructure({
  context,
  loading = false,
}: {
  context: StudentYear;
  loading?: boolean;
}) {
  const access = useFinancePermissions(financePermissions.fees.structureAssign);
  const query = useAssignmentDetailsQuery(context, {
    skip: !access.canView || loading,
    refetchOnMountOrArgChange: true,
  });
  const missingAssignment =
    query.isError &&
    parseApiProblemDetail(query.error).errorCode === 'Finance:Assignment:NotAssigned';
  const { currentData: assignmentContexts } = useAssignmentContextsQuery(
    { academicYearId: context.academicYearId, studentIds: [context.studentId] },
    { skip: !access.canView || loading || !missingAssignment, refetchOnMountOrArgChange: true }
  );

  if (!access.canView) return null;

  const assignment = query.currentData;
  const belongsToStudent =
    assignment &&
    'studentId' in assignment &&
    assignment.studentId === context.studentId &&
    'academicYearId' in assignment &&
    assignment.academicYearId === context.academicYearId;
  const savedJoiningDate = missingAssignment
    ? assignmentContexts?.find(
        (item) => item.studentId === context.studentId && item.academicYearId === context.academicYearId
      )?.joiningDate
    : belongsToStudent
      ? assignment.assignment?.registrationJoiningDate
      : undefined;
  const joiningDate = parseDateOnly(savedJoiningDate);
  let content;

  if (loading || query.isFetching || query.isUninitialized) {
    content = <FeeCardLoading label="Loading assigned fee structure" rows={2} />;
  } else if (query.isError) {
    const status = 'status' in query.error ? query.error.status : undefined;
    if (status === 401 || status === 403) return null;
    content =
      missingAssignment ? (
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
        <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
          {assignment.structureName}
        </Typography>
        {'structureRevision' in assignment && typeof assignment.structureRevision === 'number' && (
          <Typography variant="body2" color="text.secondary">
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
      <Stack spacing={0.5}>
        {content}
        {joiningDate && (
          <FeeSummaryField label="Actual joining date" value={joiningDate.format('DD/MM/YYYY')} />
        )}
      </Stack>
    </DetailSection>
  );
}

export function StudentFinanceSummary({
  context,
  details,
}: {
  context: StudentYear;
  details?: StudentFeeDetailsDto;
}) {
  const overview = details?.feeOverview;
  const pendingCharges = details?.charges?.filter((charge) => charge.pendingAmount > 0) ?? [];
  const hasActivity =
    details &&
    (details.feeHeads.length ||
      details.charges?.length ||
      details.payments?.length ||
      details.concessions?.length ||
      Object.values(details.feeOverview).some((value) => typeof value === 'number' && value !== 0));

  if (details && !hasActivity) {
    return (
      <Stack spacing={2}>
        <AssignedFeeStructure context={context} />
        <EmptyContent title="No fee activity for this academic year." sx={{ py: 3 }} />
      </Stack>
    );
  }

  const principalRows = overview
    ? [
        { label: 'Total fees', value: money(overview.totalFee) },
        { label: 'Concession', value: money(-(overview.concessionAmount ?? 0)) },
        ...(overview.adjustmentCreditAmount
          ? [{ label: 'Adjustment credits', value: money(-overview.adjustmentCreditAmount) }]
          : []),
        { label: 'Fees after deductions', value: money(overview.netFee), subtotal: true },
        { label: 'Paid so far', value: money(-overview.paidFee), paid: overview.paidFee > 0 },
      ]
    : [];
  const otherAmounts = [
    { label: 'Refunded fees', value: overview?.refundedAmount },
    { label: 'Excess fees paid', value: overview?.overpaymentAmount },
    { label: 'Fees in reconciliation', value: overview?.reconciliationAmount },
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
          {overview ? (
            <Stack spacing={1.5}>
              {principalRows.map(({ label, value, subtotal, paid }) => (
                <Box
                  key={label}
                  sx={subtotal ? { pt: 1.5, borderTop: 1, borderColor: 'divider' } : undefined}
                >
                  <FeeSummaryField
                    label={label}
                    value={
                      paid ? (
                        <Box
                          component="span"
                          sx={(theme) => ({
                            ...getSemanticTextStyles(theme, 'success'),
                            fontWeight: 'fontWeightSemiBold',
                          })}
                        >
                          {value}
                        </Box>
                      ) : subtotal ? (
                        <strong>{value ?? '—'}</strong>
                      ) : (
                        value
                      )
                    }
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
                    sx={(theme) => ({
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                      ...(overview.pendingFee > 0 && getSemanticTextStyles(theme, 'warning')),
                    })}
                  >
                    {money(overview.pendingFee) ?? '—'}
                  </Typography>
                </Stack>
                {overview.overdueFee != null && overview.overdueFee > 0 && (
                  <Typography variant="body2" color="text.secondary">
                    Includes {money(overview.overdueFee)} overdue.
                  </Typography>
                )}
              </Box>
            </Stack>
          ) : (
            <FeeCardLoading label="Loading school fees" rows={5} />
          )}
        </DetailSection>
        <Stack spacing={2}>
          <AssignedFeeStructure context={context} loading={!details} />
          <DetailSection
            title="Additional charges"
            icon={GlobalIcons.receiptIcon}
            helpText="Approved charges and late fees still outstanding after payments and waivers."
          >
            {!details ? (
              <FeeCardLoading label="Loading additional charges" rows={1} />
            ) : pendingCharges.length ? (
              <Stack spacing={1}>
                {pendingCharges.map((charge) => (
                  <FeeSummaryField
                    key={charge.chargeId}
                    label={charge.name}
                    value={money(charge.pendingAmount)}
                  />
                ))}
              </Stack>
            ) : (
              <FeeSummaryField label="Pending charges" value={money(0)} />
            )}
          </DetailSection>
          {otherAmounts.length > 0 && (
            <DetailSection title="Other fee activity" icon={GlobalIcons.history}>
              <Stack spacing={1}>
                {otherAmounts.map(({ label, value }) => (
                  <FeeSummaryField key={label} label={label} value={money(value)} />
                ))}
              </Stack>
            </DetailSection>
          )}
        </Stack>
      </Box>
    </Box>
  );
}
