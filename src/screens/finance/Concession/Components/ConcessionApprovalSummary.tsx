import { Box } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { formatNumber } from 'src/utils/formate_number';
import { DetailField, DetailSection } from 'src/screens/finance/components/detail-view';

export default function ConcessionApprovalSummary({
  academicYear,
  concessionType,
  policyName,
  policyCode,
  amount,
  collapsible,
}: {
  academicYear?: string;
  concessionType: string;
  policyName?: string;
  policyCode?: string;
  amount?: number;
  collapsible?: boolean;
}) {
  return (
    <DetailSection
      title="Concession Details"
      collapsible={collapsible}
      icon={GlobalIcons.notebook}
      helpText="The request details and the concession amount reviewed for approval."
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        <DetailField label="Academic year" value={academicYear} />
        <DetailField label="Concession type" value={concessionType} />
        {(policyName || policyCode) && (
          <DetailField
            label={policyName ? 'Policy' : 'Policy code'}
            value={policyName || policyCode}
          />
        )}
        <DetailField
          label="Concession amount"
          value={amount === undefined ? undefined : formatNumber(amount, 'INR', { fractionDigits: 2 })}
        />
      </Box>
    </DetailSection>
  );
}
