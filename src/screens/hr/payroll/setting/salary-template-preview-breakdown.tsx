import type {
  CalculatedSalaryLine,
  SalaryTemplateCalculation,
} from 'src/redux/hr/salary-template-api';

import { Box, Typography } from '@mui/material';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';

import { SectionCard } from '../../employee/employee-form-fields/staff-information-card';

const percent = new Intl.NumberFormat(undefined, { maximumFractionDigits: 8 });

function describeLine(line: CalculatedSalaryLine) {
  if (line.formulaType === 'FIXED_AMOUNT') return { formula: 'Fixed monthly amount' };
  const detail = line.calculationDetail;
  if (!detail || detail.basisAmount == null) return {};

  const basis = formatPayrollCurrency(detail.basisAmount);
  if (detail.treatment === 'GROSS_REMAINDER') {
    return { formula: `Gross salary (${basis}) less all other earnings` };
  }
  if (line.formulaType === 'PROFESSIONAL_TAX') {
    const formula = `Gross salary (${basis})`;
    if (detail.slabFrom == null) return { formula, note: 'No matching tax slab' };
    const slab =
      detail.slabTo == null
        ? `${formatPayrollCurrency(detail.slabFrom)} and above`
        : `${formatPayrollCurrency(detail.slabFrom)} to ${formatPayrollCurrency(detail.slabTo)}`;
    return { formula, note: `Tax slab: ${slab}` };
  }
  if (detail.treatment === 'EMPLOYEE_SHARE_EXEMPT') {
    return {
      formula: 'Employee share exempt under the ESIC wage rule',
      note: `ESIC wages (${basis})`,
    };
  }
  if (detail.ratePercent == null || !detail.basisName) return {};

  const notes = [];
  if (detail.wageCeilingApplied != null) {
    notes.push(
      `Wage cap ${formatPayrollCurrency(detail.wageCeilingApplied)} applied to ${detail.basisName}`
    );
  }
  if (detail.treatment === 'NEAREST_RUPEE') notes.push('Rounded to the nearest rupee');
  if (detail.treatment === 'ROUND_UP_TO_RUPEE') notes.push('Rounded up to whole rupees');
  if (detail.treatment === 'EARNINGS_ALLOCATION') notes.push('Rounded with other earnings');
  return {
    formula: `${percent.format(detail.ratePercent)}% of ${detail.wageCeilingApplied != null ? 'capped PF wages' : detail.basisName} (${basis})`,
    note: notes.join(' · '),
  };
}

export function SalaryTemplatePreviewBreakdown({
  calculation,
  formatShare,
}: {
  calculation: SalaryTemplateCalculation;
  formatShare?: (amount: number) => string;
}) {
  const groups = [
    { title: 'Regular Earnings', lines: calculation.earnings },
    { title: 'Employee Deductions', lines: calculation.deductions },
    { title: 'Employer Contributions', lines: calculation.employerContributions },
  ];

  return (
    <Box
      component="section"
      aria-label="Salary calculation breakdown"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(3, minmax(0, 1fr))' },
        gap: 2,
      }}
    >
      {groups.map(({ title, lines }) => (
        <SectionCard
          key={title}
          title={title}
          paperProps={{
            sx: {
              mb: 0,
              minWidth: 0,
              boxShadow: 'none',
              transition: 'none',
              '&:hover': { boxShadow: 'none' },
            },
          }}
          gridProps={{ spacing: 0, sx: { display: 'block' } }}
        >
          {lines.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              None for this sample.
            </Typography>
          ) : (
            <Box
              component="ul"
              sx={{
                m: 0,
                p: 0,
                listStyle: 'none',
                '& > li + li': { borderTop: 1, borderColor: 'divider' },
                '& > li:first-of-type': { pt: 0 },
                '& > li:last-of-type': { pb: 0 },
              }}
            >
              {lines.map((line) => {
                const { formula, note } = describeLine(line);
                return (
                  <Box component="li" key={line.code} sx={{ py: 1.25, overflowWrap: 'anywhere' }}>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr) auto',
                        columnGap: 1.5,
                        rowGap: 0.25,
                        '& > [data-value]': {
                          gridColumn: 2,
                          textAlign: 'right',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap',
                        },
                      }}
                    >
                      <Typography component="span" variant="subtitle2">
                        {line.name}
                      </Typography>
                      <Typography component="span" variant="subtitle2" data-value>
                        {formatPayrollCurrency(line.amount)}
                      </Typography>
                      {formula && (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ gridColumn: formatShare ? 1 : '1 / -1' }}
                        >
                          {formula}
                        </Typography>
                      )}
                      {formatShare && (
                        <Typography
                          component="span"
                          variant="caption"
                          color="text.secondary"
                          data-value
                        >
                          {formatShare(line.amount)}
                        </Typography>
                      )}
                    </Box>
                    {note && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        component="div"
                        mt={0.25}
                      >
                        {note}
                      </Typography>
                    )}
                  </Box>
                );
              })}
            </Box>
          )}
        </SectionCard>
      ))}
    </Box>
  );
}
