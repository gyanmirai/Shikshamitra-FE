import type { Ref } from 'react';
import type { SalaryBasis, SalaryTemplateCalculation } from 'src/redux/hr/salary-template-api';

import { Iconify } from 'src/components/iconify';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { FormSectionCard } from 'src/components/form-section-card';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { Box, Chip, Stack, Alert, Button, Typography } from '@mui/material';

import { formatPayrollMonth } from '../setting/esi-statutory-utils';
import { SalaryTotals, SalaryBreakdown, StatutorySummary } from './salary-summary-view';

type Props = {
  guidedSetup: boolean;
  hidden: boolean;
  templateName?: string;
  effectiveMonth: string;
  salaryBasis: SalaryBasis;
  monthlyAmount: number;
  onCalculate: () => void;
  calculating: boolean;
  previewButton: Ref<HTMLButtonElement>;
  previewSection: Ref<HTMLDivElement>;
  hasPreview: boolean;
  calculationCurrent: boolean;
  calculation: SalaryTemplateCalculation | null;
  statutoryBlocked: boolean;
  canPreview: boolean;
};

export function SalaryPreviewSection({
  guidedSetup,
  hidden,
  templateName,
  effectiveMonth,
  salaryBasis,
  monthlyAmount,
  onCalculate,
  calculating,
  previewButton,
  previewSection,
  hasPreview,
  calculationCurrent,
  calculation,
  statutoryBlocked,
  canPreview,
}: Props) {
  return (
    <FormSectionCard
      title="Salary Preview"
      icon="solar:eye-bold"
      descriptionTooltip="Review a full-month salary from the backend before saving an effective staff salary revision."
      sx={{ display: hidden ? 'none' : undefined }}
    >
      {guidedSetup && (
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Chip size="small" variant="outlined" label={templateName} />
          <Chip size="small" variant="outlined" label={formatPayrollMonth(effectiveMonth)} />
          <Chip
            size="small"
            variant="outlined"
            label={`${
              salaryBasis === 'GROSS' ? 'Monthly salary' : 'Monthly cost to school (CTC)'
            } ${formatPayrollCurrency(monthlyAmount)}`}
          />
        </Stack>
      )}
      <Box
        sx={{
          display: 'flex',
          gap: 2,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          mt: 2,
        }}
      >
        <Box sx={{ flex: '1 1 260px' }}>
          {!guidedSetup && <Typography variant="subtitle2">Salary preview</Typography>}
          <Typography variant="body2" color="text.secondary">
            Full-month estimate before attendance, unpaid leave, and monthly adjustments. Actual
            payable salary is calculated in Run Payroll.
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon="solar:eye-bold" />}
          onClick={onCalculate}
          ref={previewButton}
          data-salary-preview-button
          loading={calculating}
          disabled={!canPreview}
        >
          {hasPreview ? 'Refresh preview' : 'Preview salary'}
        </Button>{' '}
      </Box>

      {hasPreview && !calculationCurrent && (
        <HrNotice severity="info">Your changes need a new preview.</HrNotice>
      )}
      {calculation ? (
        <Box
          ref={previewSection}
          data-salary-preview
          tabIndex={-1}
          aria-label="Salary preview"
          display="grid"
          gap={2}
          aria-live="polite"
        >
          {calculation.targetResult.isExplainedByEnrollment && (
            <Alert severity="warning">
              Statutory contribution changes explain a CTC difference of{' '}
              {formatPayrollCurrency(calculation.targetResult.difference)}. Saved gross salary is
              unchanged.
            </Alert>
          )}
          {!guidedSetup && (
            <Typography variant="subtitle1">
              Salary preview · {formatPayrollMonth(effectiveMonth)}
            </Typography>
          )}
          <SalaryTotals
            gross={calculation.grossSalary}
            deductions={statutoryBlocked ? null : calculation.totalDeductions}
            net={statutoryBlocked ? null : calculation.netSalary}
            employerCost={statutoryBlocked ? null : calculation.employerCost}
          />
          {!guidedSetup && (
            <Typography variant="body2" color="text.secondary">
              Full-month estimate before attendance, unpaid leave, and monthly adjustments. Actual
              payable salary is calculated in Run Payroll.
            </Typography>
          )}
          <StatutorySummary schemes={calculation.statutorySummary || []} />
          {statutoryBlocked && (
            <Alert severity="warning">
              This preview is incomplete. Resolve the statutory setup before saving salary.
            </Alert>
          )}
          <SalaryBreakdown
            earnings={calculation.earnings}
            deductions={calculation.deductions}
            employerContributions={calculation.employerContributions}
          />
        </Box>
      ) : null}

      {guidedSetup && (
        <HrNotice severity="info">
          Saving creates an effective salary revision for this staff member. It does not run monthly
          payroll or change the shared template.
        </HrNotice>
      )}
    </FormSectionCard>
  );
}
