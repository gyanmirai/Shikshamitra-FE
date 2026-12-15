import { useId } from 'react';
import { alpha } from '@mui/material/styles';
import { Alert, AlertTitle, Box, Stack, Typography } from '@mui/material';

import type { IFeeHeadDependencies } from 'src/redux/feeCategory/feeCategoryApi';

export function usageCount(count: number, singular: string, plural = `${singular}s`) {
  return count > 0 ? `${count} ${count === 1 ? singular : plural}` : '';
}

interface UsageCount {
  label: string;
  count: number;
}

export type FinanceImpactUsage =
  | string
  | (UsageCount & { details?: never; description?: never })
  | { label: string; details?: readonly UsageCount[]; description?: string; count?: never };

export function feeHeadUsage(dependencies?: IFeeHeadDependencies) {
  if (!dependencies) return [];
  return [
    { label: 'Fee structures', count: dependencies.feeStructureCount },
    { label: 'Payment terms', count: dependencies.paymentTermCount },
    { label: 'Fee assignments', count: dependencies.assignmentCount },
    { label: 'Students', count: dependencies.studentCount },
  ].filter(({ count }) => count > 0);
}

export function FinanceLifecycleImpact({
  usages = [],
  blocker,
  blockingUsages = [],
  usageLabel = 'Used in',
}: {
  usages?: readonly FinanceImpactUsage[];
  blocker?: string | null;
  blockingUsages?: readonly string[];
  usageLabel?: string;
}) {
  const usageId = useId();
  const entries = usages
    .map<Exclude<FinanceImpactUsage, string>>((usage) =>
      typeof usage === 'string' ? { label: usage } : usage
    )
    .filter(({ label, count }) => label.trim() && (count === undefined || count > 0));
  if (!entries.length && !blocker) return null;

  return (
    <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
      {blocker && (
        <Alert
          role="note"
          severity="warning"
          variant="outlined"
          icon={false}
          sx={(theme) => ({
            color: 'text.primary',
            bgcolor: alpha(theme.palette.warning.main, theme.palette.action.hoverOpacity),
            '& .MuiAlert-message': { minWidth: 0 },
          })}
        >
          <AlertTitle sx={{ typography: 'subtitle2', mb: 0.25 }}>Before you continue</AlertTitle>
          {blocker}
          {blockingUsages.length > 0 && (
            <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
              {blockingUsages.map((usage) => (
                <li key={usage}>{usage}</li>
              ))}
            </Box>
          )}
        </Alert>
      )}
      {entries.length > 0 && (
        <Box component="section" aria-labelledby={usageId}>
          <Typography component="h3" id={usageId} variant="subtitle2" sx={{ mb: 0.75 }}>
            {usageLabel}
          </Typography>
          <Stack
            component="ul"
            role="list"
            aria-labelledby={usageId}
            sx={{
              m: 0,
              px: 1.5,
              listStyle: 'none',
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
            }}
          >
            {entries.map((entry) => (
              <Box
                component="li"
                key={entry.label}
                sx={{ py: 1, '& + &': { borderTop: 1, borderColor: 'divider' } }}
              >
                <Stack
                  direction="row"
                  spacing={2}
                  justifyContent="space-between"
                  alignItems="baseline"
                >
                  <Typography
                    component="div"
                    variant={entry.details?.length || entry.description ? 'subtitle2' : 'body2'}
                  >
                    {entry.label}
                  </Typography>
                  {entry.count !== undefined && (
                    <Typography
                      variant="body2"
                      sx={{
                        flexShrink: 0,
                        textAlign: 'right',
                        fontWeight: 'fontWeightSemiBold',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {entry.count.toLocaleString()}
                    </Typography>
                  )}
                </Stack>
                {entry.description && (
                  <Typography variant="body2" color="text.secondary">
                    {entry.description}
                  </Typography>
                )}
                {!!entry.details?.length && (
                  <Box
                    component="dl"
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))',
                      columnGap: 2,
                      rowGap: 0.25,
                      m: 0,
                      mt: 0.5,
                    }}
                  >
                    {entry.details.map(({ label, count }) => (
                      <Stack
                        key={label}
                        component="div"
                        direction="row"
                        spacing={1}
                        justifyContent="space-between"
                        alignItems="baseline"
                      >
                        <Typography variant="body2" component="dt" color="text.secondary">
                          {label}
                        </Typography>
                        <Typography
                          variant="body2"
                          component="dd"
                          sx={{ m: 0, fontVariantNumeric: 'tabular-nums' }}
                        >
                          {count.toLocaleString()}
                        </Typography>
                      </Stack>
                    ))}
                  </Box>
                )}
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

export function CurrentFinanceSettingUsage({ usages }: { usages?: readonly string[] }) {
  if (!usages?.length) return null;

  return (
    <Alert severity="info" sx={{ mb: 2 }}>
      <FinanceLifecycleImpact usages={usages} />
      <Typography variant="body2" sx={{ mt: 1 }}>
        Saving applies your edits to the current setting.
      </Typography>
    </Alert>
  );
}
