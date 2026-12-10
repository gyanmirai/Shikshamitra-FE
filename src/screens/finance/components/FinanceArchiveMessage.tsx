import type { ReactNode } from 'react';

import Typography from '@mui/material/Typography';

interface FinanceArchiveMessageProps {
  name: ReactNode;
  blocker?: string;
}

export function FinanceArchiveMessage({ name, blocker }: FinanceArchiveMessageProps) {
  return (
    <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
      <strong>{name}</strong>
      {blocker ? ` cannot be archived yet. ${blocker}` : ' will be unavailable for future use.'}
    </Typography>
  );
}
