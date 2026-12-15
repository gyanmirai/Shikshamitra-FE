import type { ConcessionDetail } from 'src/redux/feeCollection/feeCollection';

import { Typography } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';
import { DetailGrid, DetailField, DetailSection } from 'src/screens/finance/components/detail-view';

export default function ConcessionsCard({
  concessions,
  embedded = false,
}: {
  concessions?: ConcessionDetail[];
  embedded?: boolean;
}) {
  const content = concessions?.length ? (
    <DetailGrid>
      {concessions.map((item, index) => (
        <DetailField
          key={index}
          label={item.concessionTypeName}
          value={formatNumber(item.amount ?? 0, 'INR')}
        />
      ))}
    </DetailGrid>
  ) : (
    <Typography variant="body2" color="text.secondary">
      No concessions applied.
    </Typography>
  );

  if (embedded) return content;

  return (
    <DetailSection
      title="Concessions"
      icon="mdi:tag-outline"
      helpText="Approved concession amounts for this academic year, after concession reversals."
    >
      {content}
    </DetailSection>
  );
}
