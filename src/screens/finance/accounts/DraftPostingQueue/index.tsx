'use client';

import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import { Box } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

export default function DraftPostingQueue() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <CustomBreadcrumbs
        description="An accounting exception queue will appear after automatic journals are implemented."
        heading="Posting exceptions unavailable"
        action={<FinanceInsights
          title="Posting Exception Insights"
          description="Readiness of the accounting exception queue."
          showDescriptionInBody={false}
          guidance="Posting exception counts will be available once automatic journals are implemented."
        />}

        links={[
          { name: 'Finance', href: '/finance/dashboard' },
          { name: 'Accounts' },
          { name: 'Posting exceptions' },
        ]}
      />
    </Box>
  );
}
