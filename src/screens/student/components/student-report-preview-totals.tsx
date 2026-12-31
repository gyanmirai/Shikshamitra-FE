import { Stack, Typography } from '@mui/material';

export default function StudentReportPreviewTotals({
  totals,
  title,
  ariaLabel = title ?? 'Report totals',
}: {
  totals: readonly (readonly [string, number | string])[];
  title?: string;
  ariaLabel?: string;
}) {
  if (!totals.length) return null;
  return (
    <Stack role="group" aria-label={ariaLabel} direction="row" useFlexGap flexWrap="wrap" gap={1}
      sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5, maxHeight: 128, overflow: 'auto', flexShrink: 0 }}>
      {title && <Typography variant="subtitle2" sx={{ width: '100%' }}>{title}</Typography>}
      {totals.map(([label, value]) => (
        <Stack key={label} direction="row" gap={1} alignItems="center" sx={{ px: 1.5, py: 0.75, bgcolor: 'action.selected', borderRadius: 1 }}>
          <Typography variant="body2">{label}</Typography>
          <Typography variant="subtitle2">{typeof value === 'number' ? value.toLocaleString() : value}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}
