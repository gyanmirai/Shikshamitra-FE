import { GlobalIcons } from 'src/utils/icons';
import { formatNumber } from 'src/utils/formate_number';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/screens/finance/components/detail-view';

import type { AdjustmentRequest } from '../types/adjustment.types';
import type { AdjustmentApplySummary } from '../types/adjustmentApply.types';

export default function AdjustmentSummaryCards({
  summary,
  adjustment,
  isInstallmentReduction = false,
}: {
  summary: AdjustmentApplySummary;
  adjustment?: AdjustmentRequest;
  isInstallmentReduction?: boolean;
}) {
  const remarks = adjustment?.remarks || adjustment?.reason;
  const fields = isInstallmentReduction ? [
    { label: 'Pending before adjustment', value: summary.totalPendingFees },
    { label: 'Adjustment amount', value: summary.totalAppliedAmount },
    { label: 'Pending after adjustment', value: summary.totalPendingFees - summary.totalAppliedAmount },
  ] : [
    { label: 'Adjustment balance', value: summary.approvedAdjustmentAmount },
    { label: 'Pending fees', value: summary.totalPendingFees },
    { label: 'Applicable adjustment', value: summary.totalAppliedAmount },
    { label: 'Remaining adjustment', value: summary.remainingAdjustmentBalance },
  ];
  return (
    <FormSectionCard
      sx={{ containerType: 'inline-size', minWidth: 0 }}
      title="Adjustment Information"
      icon={GlobalIcons.notebook}
      descriptionTooltip={isInstallmentReduction
        ? 'The combined pending balance and adjustment for the selected installments.'
        : 'The available request balance, current outstanding fees and the effect of the allocation being reviewed. Remaining adjustment may be applied in a later batch.'}
    >
      <DetailGrid desktopColumns={isInstallmentReduction && !remarks ? 3 : 4}>
        {fields.map((field) => (
          <DetailField
            key={field.label}
            label={field.label}
            value={formatNumber(field.value, 'INR', { fractionDigits: 2 })}
          />
        ))}
        {remarks && (
          <DetailField
            label="Remarks"
            value={remarks}
            fullWidth={!isInstallmentReduction}
          />
        )}
      </DetailGrid>
    </FormSectionCard>
  );
}
