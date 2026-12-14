import { Box, Grid, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

export interface DependencyUsageMetric {
  label: string;
  value: number;
}

export function DependencyUsageCard({
  metrics,
  helpText,
}: {
  metrics: DependencyUsageMetric[];
  helpText: string;
}) {
  return (
    <FormSectionCard
      collapsible
      icon="solar:chart-2-linear"
      title="Dependencies & Usage"
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      descriptionTooltip={helpText}
    >
      <Grid container spacing={1}>
        {metrics.map((metric) => (
          <Grid key={metric.label} size={{ xs: 12, sm: 6 }}>
            <Box
              sx={{
                p: 1.25,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                minHeight: 64,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {metric.label}
              </Typography>
              <Typography variant="subtitle2" sx={{ mt: 0.25 }}>
                {metric.value}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>
    </FormSectionCard>
  );
}
