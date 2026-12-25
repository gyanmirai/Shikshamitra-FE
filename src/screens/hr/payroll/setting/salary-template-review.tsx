import type {
  SalaryBasis,
  SalaryTemplateVersion,
  SalaryTemplateCalculation,
} from 'src/redux/hr/salary-template-api';

import dayjs from 'dayjs';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { formatCurrency } from 'src/utils/cureencyFormater';
import { LoadingButton } from 'src/components/loading-button';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import ShakingTextField from 'src/components/shaking-text-field';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { Box, Chip, Grid, Alert, Button, Typography } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { SalaryTotals } from '../structure/salary-summary-view';
import { ProfessionalTaxState } from '../professional-tax-state';
import { formatRuleLabel } from './salary-template-editor-utils';
import { SalaryTemplatePreviewBreakdown } from './salary-template-preview-breakdown';
import { SectionCard } from '../../employee/employee-form-fields/staff-information-card';

type Props = {
  salaryBasis: SalaryBasis;
  readOnly: boolean;
  previewCurrent: boolean;
  hasPreviewed: boolean;
  busy: boolean;
  jurisdictionCode: string;
  setJurisdictionCode: (code: string) => void;
  sampleAmount: number;
  setSampleAmount: (value: number) => void;
  effectiveMonth: string;
  setEffectiveMonth: (value: string) => void;
  runSample: () => void;
  calculating: boolean;
  archived: boolean;
  previewError: string;
  previewGuidance?: string;
  previewDetails?: string;
  previewValidationFields?: { name: string; message: string }[];
  previewFields: string[];
  reviewEsiTreatment?: boolean;
  onReviewEsiTreatment?: () => void;
  onCorrect: (field: string) => void;
  calculation?: SalaryTemplateCalculation;
  versions: SalaryTemplateVersion[];
};

const sharePercent = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 2,
});

export default function SalaryTemplateReview({
  salaryBasis,
  readOnly,
  previewCurrent,
  hasPreviewed,
  busy,
  jurisdictionCode,
  setJurisdictionCode,
  sampleAmount,
  setSampleAmount,
  effectiveMonth,
  setEffectiveMonth,
  runSample,
  calculating,
  archived,
  previewError,
  previewGuidance,
  previewDetails,
  previewValidationFields,
  previewFields,
  reviewEsiTreatment,
  onReviewEsiTreatment,
  onCorrect,
  calculation,
  versions,
}: Props) {
  const isCtc = salaryBasis === 'EMPLOYER_COST';
  const amountLabel = isCtc ? 'Monthly cost to school (CTC)' : 'Monthly salary';
  const shareBasis = isCtc ? 'CTC' : 'monthly salary';
  const comparisonAmount = calculation?.quotedMonthlyAmount ?? sampleAmount;
  const formatShare =
    comparisonAmount > 0
      ? (amount: number) => `${sharePercent.format(amount / comparisonAmount)} of ${shareBasis}`
      : undefined;

  return (
    <Box display="grid" gap={2}>
      <Box
        component="section"
        id="salary-sample-calculation"
        aria-label="Salary preview"
        tabIndex={-1}
      >
        <SectionCard
          title="Salary preview"
          paperProps={{
            sx: {
              mb: 0,
              borderColor: 'divider',
              boxShadow: 'none',
              transition: 'none',
              '&:hover': { boxShadow: 'none' },
            },
          }}
          gridProps={{ spacing: 0, sx: { display: 'block' } }}
          headerContent={
            <Chip
              size="small"
              variant="outlined"
              label={
                previewCurrent
                  ? 'Preview ready'
                  : hasPreviewed
                    ? 'Preview needs refresh'
                    : 'Preview required'
              }
            />
          }
        >
          <Typography variant="body2" color="text.secondary" mb={2}>
            Full-month estimate before attendance, unpaid leave, and monthly adjustments. Actual
            payable salary is calculated in Run Payroll.
          </Typography>
          <Grid container spacing={1} alignItems="flex-start">
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <ShakingTextField>
                <NumericFormatCustom
                  size="small"
                  fullWidth
                  disabled={busy}
                  name="sampleMonthlyAmount"
                  id="salary-preview-monthly-amount"
                  label={amountLabel}
                  value={sampleAmount}
                  error={Boolean(previewError && previewFields.includes('monthlyAmount'))}
                  slotProps={{
                    htmlInput: {
                      inputMode: 'decimal',
                      'aria-describedby': previewError ? 'salary-preview-error' : undefined,
                    },
                  }}
                  decimalScale={2}
                  roundToWholeRupees={false}
                  isAllowed={({ floatValue }) =>
                    floatValue === undefined || floatValue <= 100000000
                  }
                  onValueChange={({ floatValue }) => setSampleAmount(floatValue ?? 0)}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }} id="salary-preview-effective-month">
              <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DatePicker
                  label="Preview month"
                  disabled={busy}
                  views={['year', 'month']}
                  openTo="month"
                  format="MMMM YYYY"
                  value={effectiveMonth ? dayjs(`${effectiveMonth}-01`) : null}
                  onChange={(value) =>
                    setEffectiveMonth(value?.isValid() ? value.format('YYYY-MM') : '')
                  }
                  slotProps={{
                    textField: {
                      size: 'small',
                      fullWidth: true,
                      name: 'sampleEffectiveMonth',
                    },
                  }}
                />
              </LocalizationProvider>
            </Grid>
            <Grid size={{ xs: 12, sm: 8, md: 4 }} id="salary-preview-state" tabIndex={-1}>
              <ProfessionalTaxState
                sample
                value={jurisdictionCode}
                onChange={setJurisdictionCode}
                disabled={busy || archived}
                error={
                  previewError && previewFields.includes('statutoryProfile')
                    ? 'Choose a state or union territory.'
                    : undefined
                }
              />
            </Grid>
            <Grid
              size={{ xs: 12, sm: 4, md: 2 }}
              sx={{ display: 'flex', justifyContent: 'flex-end', alignSelf: 'center' }}
            >
              <LoadingButton
                size="small"
                variant="outlined"
                startIcon={<Iconify icon="mdi:calculator" />}
                loading={calculating}
                onClick={runSample}
                disabled={archived || calculating || busy}
              >
                {hasPreviewed ? 'Refresh preview' : 'Preview salary'}
              </LoadingButton>
            </Grid>
          </Grid>
          {previewError ? (
            <Alert id="salary-preview-error" severity="error" sx={{ mt: 2 }}>
              {previewError}
              {previewDetails && <Typography variant="body2">{previewDetails}</Typography>}
              {previewGuidance && <Typography variant="body2">{previewGuidance}</Typography>}
              {previewValidationFields?.map((field, index) => (
                <Typography key={`${field.name}-${index}`} variant="body2">
                  {field.name}: {field.message}
                </Typography>
              ))}
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1 }}>
                {reviewEsiTreatment &&
                  (onReviewEsiTreatment ? (
                    <Button
                      size="small"
                      color="inherit"
                      disabled={busy || calculating}
                      onClick={onReviewEsiTreatment}
                    >
                      Review ESIC treatment
                    </Button>
                  ) : (
                    <Typography variant="body2">
                      Ask your HR administrator to review ESIC treatment for this month.
                    </Typography>
                  ))}
                {previewFields.map((field) => (
                  <Button key={field} size="small" color="inherit" onClick={() => onCorrect(field)}>
                    {field === 'rules'
                      ? 'Review earning rules'
                      : field === 'deductions'
                        ? 'Review deduction rules'
                        : field === 'pfRuleId'
                          ? 'Review PF rule'
                          : field === 'effectiveMonth'
                            ? 'Review preview month'
                            : field === 'statutoryProfile'
                              ? 'Review professional tax state'
                              : 'Review monthly amount'}
                  </Button>
                ))}
              </Box>
            </Alert>
          ) : null}
          {calculation ? (
            <Box
              component="section"
              id="salary-preview-results"
              aria-label="Monthly salary preview results"
              tabIndex={-1}
              sx={{ mt: 2 }}
            >
              {formatShare && (
                <Typography variant="body2" color="text.secondary" mb={1}>
                  Percentages use the entered {shareBasis} of{' '}
                  {formatPayrollCurrency(comparisonAmount)}.
                </Typography>
              )}
              <SalaryTotals
                gross={calculation.grossSalary}
                deductions={calculation.totalDeductions}
                net={calculation.netSalary}
                employerCost={calculation.employerCost}
                formatShare={formatShare}
              />
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
                <Chip
                  size="small"
                  variant="outlined"
                  label={
                    calculation.pfRuleId
                      ? `PF · Rule version ${calculation.pfRuleVersion}`
                      : 'PF · Not applied'
                  }
                />
                <Chip
                  size="small"
                  variant="outlined"
                  label={
                    calculation.employeeStateInsurance.managementMode === 'EXTERNAL'
                      ? 'ESIC · Handled outside ShikshaMitra'
                      : `ESIC · ${calculation.employeeStateInsurance.policyName || 'Selected policy'} · ${formatRuleLabel(calculation.employeeStateInsurance.coverageDecision || 'not evaluated')}`
                  }
                />
              </Box>
              {!calculation.targetResult.isExact && (
                <Alert severity="warning" sx={{ mt: 2 }}>
                  The preview differs from the requested amount by{' '}
                  {formatCurrency(calculation.targetResult.difference)}. Review the selected rules.
                </Alert>
              )}
            </Box>
          ) : null}
          {archived && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Archived templates cannot be recalculated.
            </Typography>
          )}
        </SectionCard>
      </Box>
      {calculation && (
        <>
          <SalaryTemplatePreviewBreakdown calculation={calculation} formatShare={formatShare} />
          {calculation.warnings.map((warning) => (
            <Alert key={warning} severity="warning">
              {formatRuleLabel(warning)}
            </Alert>
          ))}
        </>
      )}
      {versions.length > 0 ? (
        <Box>
          <Typography variant="subtitle2" mb={1}>
            Version history
          </Typography>
          <Box display="flex" gap={1} flexWrap="wrap">
            {versions.map((item) => (
              <Chip
                key={item.id}
                label={`Version ${item.versionNumber} - ${formatRuleLabel(item.status)}`}
              />
            ))}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}
