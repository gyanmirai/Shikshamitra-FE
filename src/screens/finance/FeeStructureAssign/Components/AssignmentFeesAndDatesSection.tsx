import type { ReactNode } from 'react';
import type { AssignmentCandidate } from 'src/redux/finance/studentFeeAssignment';

import { Label } from 'src/components/label';
import { Stack, Typography } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';
import { FormSectionCard } from 'src/components/form-section-card';

type AssignmentSectionProps = { children: ReactNode; collapsible?: boolean; expandOnError?: boolean };

export function AssignmentStructureSection({ children, ...sectionProps }: AssignmentSectionProps) {
  return (
    <FormSectionCard
      title="Fee Structure"
      icon="mdi:file-document-outline"
      descriptionTooltip="Choose a published fee structure for this academic year."
      {...sectionProps}
    >
      {children}
    </FormSectionCard>
  );
}

export function AssignmentProrationSection({ children, ...sectionProps }: AssignmentSectionProps) {
  return (
    <FormSectionCard
      title="Fee Proration"
      icon="mdi:calendar-range"
      descriptionTooltip="Finance uses the actual joining date and the fee-head rules when calculating the fees."
      {...sectionProps}
    >
      {children}
    </FormSectionCard>
  );
}

export function AssignmentStructureFacts({
  candidate,
  showHeadCounts = true,
}: {
  candidate: AssignmentCandidate;
  showHeadCounts?: boolean;
}) {
  const optionalCount = candidate.heads.filter((head) => head.isOptional).length;
  return (
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
      {showHeadCounts && (
        <Stack direction="row" spacing={1}>
          <Label>{candidate.heads.length - optionalCount} required</Label>
          {optionalCount > 0 && <Label>{optionalCount} optional</Label>}
        </Stack>
      )}
      {candidate.total != null && (
        <Stack direction="row" spacing={1} alignItems="baseline">
          <Typography variant="caption" color="text.secondary">
            Published fixed fees
          </Typography>
          <Typography variant="subtitle2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(candidate.total, 'INR')}
          </Typography>
        </Stack>
      )}
    </Stack>
  );
}

export function AssignmentFeesAndDatesSection({ children, ...sectionProps }: AssignmentSectionProps) {
  return (
    <FormSectionCard
      title="Fees & Dates"
      icon="mdi:format-list-checks"
      descriptionTooltip="Review included fee heads and enter amounts and service dates where permitted."
      {...sectionProps}
    >
      {children}
    </FormSectionCard>
  );
}
