import type {
  PaymentTermUsage as Usage,
  PaymentTermDefaultImpact,
  PaymentTermListItem,
} from 'src/redux/finance/paymentTerm';

import { Box, Paper, Stack, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';

export const assignmentNote =
  'Existing fee structures keep their assigned term. The new default applies only to new fee head assignments.';

export function paymentTermUsage(term: PaymentTermListItem) {
  const usage = term.usage;
  return [
    usage?.feeStructureCount
      ? { label: 'Fee structures', count: usage.feeStructureCount }
      : { label: 'Fee head mappings', count: term.referencedStructureCount },
    { label: 'Fee heads', count: usage?.feeHeadCount ?? 0 },
    { label: 'Classes', count: usage?.classCount ?? 0 },
  ];
}

export function PaymentTermUsageSummary({ usage }: { usage: Usage }) {
  const classes = Array.from(new Set(usage.assignments.map((row) => row.className)));
  return (
    <Typography variant="body2">
      Used in {usage.feeHeadCount} Fee Heads across {usage.feeStructureCount} Fee Structures{' '}
      (Classes: {classes.join(', ') || 'None'}).{' '}
      {usage.versionId ? 'Counts cover the selected version.' : 'Counts cover all versions.'}
    </Typography>
  );
}

export function PaymentTermDefaultSummary({
  impact,
  name,
  version,
}: {
  impact: PaymentTermDefaultImpact;
  name: string;
  version: number;
}) {
  return (
    <Stack spacing={1.5}>
      <Paper
        variant="outlined"
        sx={{
          p: 1.5,
          bgcolor: 'background.neutral',
          display: 'grid',
          gap: { xs: 0.75, sm: 1.5 },
          alignItems: 'center',
          gridTemplateColumns: { sm: 'minmax(0, 1fr) auto minmax(0, 1fr)' },
        }}
      >
        <Box sx={{ overflowWrap: 'anywhere' }}>
          <Typography variant="caption" color="text.secondary">
            Current default
          </Typography>
          <Typography variant="subtitle2">
            {impact.currentDefaultName
              ? `${impact.currentDefaultName} · v${impact.currentDefaultVersionNumber ?? '?'}`
              : 'No current default'}
          </Typography>
        </Box>
        <Typography
          aria-hidden
          variant="body2"
          color="text.secondary"
          sx={{ display: { xs: 'none', sm: 'block' } }}
        >
          →
        </Typography>
        <Box sx={{ overflowWrap: 'anywhere' }}>
          <Typography variant="caption" color="text.secondary">
            New default
          </Typography>
          <Typography variant="subtitle2">
            {name || 'New payment term'} · v{version}
          </Typography>
        </Box>
      </Paper>
      {impact.currentDefaultUsage && <PaymentTermUsageSummary usage={impact.currentDefaultUsage} />}
      <Typography variant="body2" color="text.secondary">
        {assignmentNote}
      </Typography>
    </Stack>
  );
}

export function PaymentTermUsageBreakdown({ usage }: { usage: Usage }) {
  return (
    <Stack spacing={1} sx={{ flex: 1, minHeight: 0 }}>
      <CustomizableTable
        tableId="payment-term-usage"
        columns={[
          { id: 'className', label: 'Class', minWidth: 100 },
          { id: 'feeStructureName', label: 'Fee Structure', minWidth: 150 },
          { id: 'feeHeadName', label: 'Fee Head', minWidth: 150 },
          {
            id: 'versionNumber',
            label: 'Version',
            minWidth: 90,
            render: (value) => (value ? `v${value}` : 'Unspecified'),
          },
        ]}
        data={usage.assignments.map((row, index) => ({
          ...row,
          id: `${row.feeStructureId}-${row.feeHeadId}-${index}`,
        }))}
        isPagination
        variant="embedded"
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        noDataText="This payment term has no fee head assignments."
        searchFieldProps={{ placeholder: 'Search' }}
      />
    </Stack>
  );
}
