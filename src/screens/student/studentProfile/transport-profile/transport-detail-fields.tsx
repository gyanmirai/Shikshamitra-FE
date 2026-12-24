import type { ReactNode } from 'react';
import type { LabelColor } from 'src/components/label';

import { Box } from '@mui/material';
import { Label } from 'src/components/label';
import { DetailField } from 'src/components/detail-view';

function statusColor(status: string): LabelColor {
  switch (status.toLowerCase()) {
    case 'active':
    case 'approved':
    case 'applied':
    case 'boarded':
    case 'dropped off':
    case 'completed':
      return 'success';
    case 'pending':
    case 'hold':
    case 'on hold':
    case 'fare pending':
    case 'finance action required':
    case 'schedule unavailable':
    case 'flagged':
    case 'end scheduled':
      return 'warning';
    case 'rejected':
    case 'declined':
    case 'absent':
    case 'no show':
    case 'did not ride':
    case 'failed':
      return 'error';
    default:
      return 'default';
  }
}

export function TransportStatus({ status }: { status: string }) {
  const display =
    status.toLowerCase() === 'hold' ? 'On hold' : status.charAt(0).toUpperCase() + status.slice(1);
  return <Label color={statusColor(display)}>{display}</Label>;
}

export function TransportFields({
  fields,
  columns = 2,
}: {
  fields: { label: string; value: ReactNode }[];
  columns?: 2 | 3;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: 'minmax(0, 1fr)',
        '@container (min-width: 320px)': {
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        },
        '@container (min-width: 660px)': {
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        },
      }}
    >
      {fields.map(({ label, value }) => (
        <DetailField key={label} label={label} value={value} labelAppearance="standard" />
      ))}
    </Box>
  );
}
