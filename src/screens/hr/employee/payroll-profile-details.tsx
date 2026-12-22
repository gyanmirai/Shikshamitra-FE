import type { CompensationRevision } from 'src/redux/hr/compensation-revision-api';

import { formatCurrency } from 'src/utils/cureencyFormater';
import { Box, Stack, Divider, Skeleton, Typography } from '@mui/material';

export function DetailRows({
  rows,
}: {
  rows: Array<[string, string | number | null | undefined]>;
}) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {rows.map(([label, value]) => (
        <Box
          key={label}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'minmax(130px, 1fr) 2fr' },
            gap: 0.5,
            py: 0.75,
          }}
        >
          <Typography component="dt" variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
            {value ?? 'Not provided'}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function DetailRowsSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <Stack role="status" aria-label={label} spacing={1}>
      {Array.from({ length: rows }, (_, index) => (
        <Box
          key={index}
          aria-hidden
          sx={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 2 }}
        >
          <Skeleton width="70%" />
          <Skeleton width={index % 2 ? '80%' : '55%'} />
        </Box>
      ))}
    </Stack>
  );
}

const salaryColumns = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
  gap: 2,
};

export function SalarySummary({ revision }: { revision?: CompensationRevision }) {
  return (
    <Box
      component={revision ? 'dl' : 'div'}
      sx={{ m: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}
    >
      {(['Gross salary', 'Estimated net salary'] as const).map((label, index) => (
        <Box
          key={label}
          sx={{
            p: { xs: 1.5, sm: 2 },
            borderRadius: 1,
            bgcolor: 'background.neutral',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Typography
            component={revision ? 'dt' : 'div'}
            variant="body2"
            color="text.secondary"
            sx={{ pb: 0.5 }}
          >
            {label}
          </Typography>
          {revision ? (
            <Typography
              component="dd"
              variant="h5"
              sx={{
                m: 0,
                mt: 'auto',
                overflowWrap: 'anywhere',
                fontVariantNumeric: 'tabular-nums',
                color: index ? 'primary.main' : 'text.primary',
              }}
            >
              {formatCurrency(index ? revision.netSalary : revision.grossSalary)}
            </Typography>
          ) : (
            <Skeleton aria-hidden width="70%" height={36} sx={{ mt: 'auto' }} />
          )}
        </Box>
      ))}
    </Box>
  );
}

export function SalarySkeleton() {
  return (
    <Stack role="status" aria-label="Loading salary details" spacing={2}>
      <SalarySummary />
      <DetailRowsSkeleton label="Loading salary reference" rows={2} />
      <Divider />
      <Box sx={salaryColumns}>
        {['Regular earnings', 'Regular deductions'].map((label) => (
          <Stack key={label} spacing={1}>
            <Typography variant="subtitle2">{label}</Typography>
            <DetailRowsSkeleton label={`Loading ${label.toLowerCase()}`} rows={3} />
          </Stack>
        ))}
      </Box>
    </Stack>
  );
}

export function SalaryBreakdown({ revision }: { revision: CompensationRevision }) {
  const displayLines = [
    ...revision.lines,
    ...(revision.estimatedStatutoryDeductions || []).map((line, index) => ({
      ...line,
      id: `statutory-${line.code}`,
      description: null,
      isEarning: false,
      displayOrder: revision.lines.length + index,
    })),
  ];
  return (
    <Box sx={salaryColumns}>
      {[true, false].map((isEarning) => (
        <Box key={String(isEarning)} sx={{ minWidth: 0 }}>
          <Typography
            component="h3"
            variant="subtitle2"
            sx={{
              pb: 1,
              borderBottom: '2px solid',
              borderColor: isEarning ? 'primary.main' : 'warning.main',
            }}
          >
            {isEarning ? 'Regular earnings' : 'Regular deductions'}
          </Typography>
          <Stack divider={<Divider />}>
            {displayLines
              .filter((line) => line.isEarning === isEarning)
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((line) => (
                <Stack
                  key={line.id}
                  direction="row"
                  justifyContent="space-between"
                  gap={2}
                  sx={{ py: 1 }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                      {line.name}
                    </Typography>
                    {line.description && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', overflowWrap: 'anywhere' }}
                      >
                        {line.description}
                      </Typography>
                    )}
                  </Box>
                  <Typography
                    variant="body2"
                    sx={{
                      flexShrink: 0,
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatCurrency(line.amount)}
                  </Typography>
                </Stack>
              ))}
            {!displayLines.some((line) => line.isEarning === isEarning) && (
              <Typography variant="body2" color="text.secondary">
                No regular {isEarning ? 'earnings' : 'deductions'}.
              </Typography>
            )}
          </Stack>
        </Box>
      ))}
    </Box>
  );
}
