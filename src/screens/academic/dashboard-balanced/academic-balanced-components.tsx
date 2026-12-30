import type { ReactNode } from 'react';

import Link from 'next/link';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';

import { displayValue } from '../insights/components/visualization-data';
import { academicInsightsSectionHelp } from '../insights/academic-insights-section-help';

import type { AcademicInsightsDisplayArea } from '../insights/academic-insights-model';

export function BalancedAction({ href, label, ariaLabel }: { href?: string; label: string; ariaLabel?: string }) {
  if (!href) return null;
  return (
    <Button component={Link} href={href} size="small" variant="text" aria-label={ariaLabel}
      endIcon={<Iconify icon={GlobalIcons.arrowRight} width={16} />}
      sx={{ flexShrink: 0, whiteSpace: 'nowrap', ml: 'auto', maxWidth: 1 }}>
      {label}
    </Button>
  );
}

export function areaHref(entry: AcademicInsightsDisplayArea | undefined, preferredPath?: string) {
  if (!entry) return undefined;
  return preferredPath
    ? entry.links.find((link) => link.href === preferredPath)?.href
    : entry.links[0]?.href;
}

export function BalancedCard({ title, icon, help, action, children }: {
  title: string; icon: string; help: ReactNode; action?: ReactNode; children: ReactNode;
}) {
  return (
    <FormSectionCard title={title} aria-label={title} icon={icon} iconContainerSize={28} iconSize={18}
      descriptionTooltip={help}
      action={action && <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>{action}</Box>}
      actionFullWidthOnMobile
      titleTypographyProps={{ variant: 'subtitle2', fontWeight: 600 }}
      contentSpacing={1.25} contentSx={{ minWidth: 0 }}
      sx={{ minWidth: 0, p: 1.5, borderRadius: 1, boxShadow: 'none' }}>
      {children}
    </FormSectionCard>
  );
}

export function AreaCard({ entry, title, action, children, retry, refreshing }: {
  entry?: AcademicInsightsDisplayArea; title?: string; action?: ReactNode; children: ReactNode;
  retry: () => void; refreshing?: boolean;
}) {
  if (!entry) return null;
  const { area, section } = entry;
  const restricted = section.status === 'unavailable' || section.status === 'error';
  return (
    <BalancedCard title={title ?? area.title} icon={area.icon}
      help={section.summary || academicInsightsSectionHelp[area.key]} action={action}>
      {restricted ? (
        <Stack spacing={1}>
          <Typography variant="body2" color="text.secondary">
            {section.summary || 'This insight is unavailable for the selected scope.'}
          </Typography>
          {section.status === 'error' && <Button size="small" onClick={retry} disabled={refreshing} sx={{ alignSelf: 'flex-start' }}>Retry</Button>}
        </Stack>
      ) : children}
    </BalancedCard>
  );
}

export function BalancedRows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <Stack component="dl" spacing={0} sx={{ m: 0 }}>
      {rows.map(({ label, value }) => (
        <Stack key={label} direction="row" alignItems="center" gap={1} justifyContent="space-between"
          sx={{ py: 0.75, minWidth: 0, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
          <Typography component="dt" variant="subtitle2" color="text.primary" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{label}</Typography>
          <Box component="dd" sx={{ m: 0, typography: 'subtitle2', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{value}</Box>
        </Stack>
      ))}
    </Stack>
  );
}

export function CountBadge({ value, warning = false }: { value: number | null | undefined; warning?: boolean }) {
  return (
    <Label color={value === null || value === undefined ? 'default' : value > 0 ? (warning ? 'warning' : 'info') : 'success'}>
      {displayValue(value)}
    </Label>
  );
}

export function BalancedGrid({ children, wideLeft = false }: { children: ReactNode; wideLeft?: boolean }) {
  return <Box sx={{ display: 'grid', gap: 1, alignItems: 'start', minWidth: 0,
    gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: wideLeft ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'repeat(2, minmax(0, 1fr))' },
    '& > *': { minWidth: 0 },
    '& > :only-child': { gridColumn: '1 / -1' },
  }}>{children}</Box>;
}

export type BalancedQueryState = {
  isFetching: boolean;
  isError: boolean;
  hasData: boolean;
  refetch: () => void;
};

export function BalancedRequestRegion({ state, label, children }: {
  state: BalancedQueryState; label: string; children: ReactNode;
}) {
  return <Box aria-busy={state.isFetching}>
    {state.isError ? (
      <Alert severity="error" action={<Button size="small" color="inherit" onClick={state.refetch}>Retry</Button>}>
        Could not load {label}.
      </Alert>
    ) : !state.hasData ? (
      <Stack spacing={1} role="status" aria-label={`Loading ${label}`}>
        {[0, 1, 2].map((row) => <Skeleton key={row} variant="rounded" height={24} aria-hidden />)}
      </Stack>
    ) : children}
  </Box>;
}

export function BalancedEmpty({ children }: { children: ReactNode }) {
  return <Typography variant="body2" color="text.secondary" sx={{ py: 1.5 }}>{children}</Typography>;
}
