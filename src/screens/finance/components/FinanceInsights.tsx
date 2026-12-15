'use client';

import { createPortal } from 'react-dom';
import { Alert, Box, Button, Typography } from '@mui/material';
import { createContext, useContext, useMemo, useState } from 'react';

import { GlobalIcons } from 'src/utils/icons';
import { formatNumber } from 'src/utils/formate_number';
import { AcademicInsights } from 'src/screens/academic/components/academic-insights';

import type { ReactNode } from 'react';

type Indicator = readonly [label: string, value: number | null | undefined];
type Comparison =
  | { title: string; counts: readonly Indicator[] }
  | { title: string; amounts: readonly Indicator[] };

type Props = {
  title: string;
  description: string;
  showDescriptionInBody?: boolean;
  counts?: readonly Indicator[];
  amounts?: readonly Indicator[];
  comparison?: Comparison;
  loading?: boolean;
  error?: boolean;
  guidance?: string;
  onRetry?: () => void;
  inHeader?: boolean;
};

type HeaderSlot = {
  element: HTMLDivElement | null;
  setElement: (element: HTMLDivElement | null) => void;
};

const HeaderContext = createContext<HeaderSlot | null>(null);

export function FinanceInsightsProvider({ children }: { children: ReactNode }) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const slot = useMemo(() => ({ element, setElement }), [element]);
  return <HeaderContext.Provider value={slot}>{children}</HeaderContext.Provider>;
}

// The data stays with the table query while the action appears in the page header.
export function FinanceInsightsHeaderSlot() {
  const slot = useContext(HeaderContext);
  return <Box ref={slot?.setElement} sx={{ '&:empty': { display: 'none' } }} />;
}

export function FinanceInsights({
  title,
  description,
  showDescriptionInBody = true,
  counts = [],
  amounts = [],
  comparison,
  loading = false,
  error = false,
  guidance,
  onRetry,
  inHeader = false,
}: Props) {
  const slot = useContext(HeaderContext);
  const metrics = [
    ...counts.flatMap(([label, value]) =>
      value != null && Number.isFinite(value)
        ? [{ id: label, label, value, icon: GlobalIcons.usage }]
        : []
    ),
    ...amounts.map(([label, value]) => ({
      id: label,
      label,
      value: value != null && Number.isFinite(value) ? formatNumber(value, 'INR') : 'Unavailable',
      icon: 'solar:wallet-outline',
    })),
  ];
  const isAmountComparison = comparison && 'amounts' in comparison;
  const comparisonValues = isAmountComparison ? comparison.amounts : comparison?.counts;
  const series =
    comparisonValues?.flatMap(([label, value]) =>
      value != null && Number.isFinite(value) ? [{ label, value }] : []
    ) ?? [];
  const unavailable = error || Boolean(guidance) || loading;

  const drawer = (
    <AcademicInsights
      title={title}
      description={description}
      buttonSx={{ mb: 0, flexShrink: 0 }}
      isLoading={loading && !error && !guidance}
      metrics={unavailable ? [] : metrics}
      chart={
        !unavailable && comparison && series.length > 0
          ? {
              title: comparison.title,
              description,
              categories: series.map(({ label }) => label),
              values: series.map(({ value }) => value),
              seriesName: isAmountComparison ? 'Amount' : 'Count',
              formatValue: isAmountComparison ? (value) => formatNumber(value, 'INR') : undefined,
              emptyMessage: isAmountComparison
                ? 'All amounts in this view are zero.'
                : 'No records in these categories.',
            }
          : undefined
      }
      afterChart={
        error ? (
          <Alert
            severity="error"
            action={
              onRetry && (
                <Button color="inherit" size="small" onClick={onRetry}>
                  Retry
                </Button>
              )
            }
          >
            Insights could not be loaded.
          </Alert>
        ) : guidance || metrics.length === 0 ? (
          <Alert severity="info">{guidance ?? 'No insight data is available for this view.'}</Alert>
        ) : showDescriptionInBody ? (
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        ) : null
      }
    />
  );

  return inHeader ? slot?.element && createPortal(drawer, slot.element) : drawer;
}
