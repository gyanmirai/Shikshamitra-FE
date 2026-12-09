'use client';

import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import CustomTooltip from 'src/components/custom-tooltip';
import { FormSectionHeader } from 'src/components/form-section-card';
import { Box, Paper, Stack, Button, Drawer, Divider, IconButton, Typography } from '@mui/material';

import { AcademicInsightChart } from './AcademicInsightChart';
import { AcademicInsightMetricGrid } from './AcademicInsightMetricGrid';

import type { AcademicInsightMetric, AcademicInsightsProps } from './types';

export function AcademicInsights({
  title,
  description,
  metrics,
  chart,
  afterChart,
  focus,
  isLoading = false,
  buttonSx,
  open,
  onClose,
  hideTrigger = false,
}: AcademicInsightsProps) {
  const drawer = useBoolean();
  const titleId = useId();
  const drawerId = useId();
  const isOpen = open ?? drawer.value;
  const closeDrawer = onClose ?? drawer.onFalse;

  const handleMetricClick = (metric: AcademicInsightMetric) => {
    metric.onClick?.();
    if (metric.onClick) closeDrawer();
  };

  return (
    <>
      {!hideTrigger && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1, ...buttonSx }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon="solar:chart-2-outline" width={18} />}
            onClick={drawer.onTrue}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls={isOpen ? drawerId : undefined}
          >
            View full insights
          </Button>
        </Box>
      )}

      <Drawer
        anchor="right"
        open={isOpen}
        onClose={closeDrawer}
        slotProps={{
          paper: {
            id: drawerId,
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': titleId,
            sx: {
              width: { xs: 1, sm: 560 },
              maxWidth: 1,
              bgcolor: 'background.default',
            },
          },
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 2.5, py: 2 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              display: 'grid',
              placeItems: 'center',
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1.5,
              bgcolor: 'background.paper',
              flexShrink: 0,
            }}
          >
            <Iconify icon="solar:chart-square-outline" width={22} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <Typography id={titleId} variant="h6">
                {title}
              </Typography>
              <CustomTooltip title={description} placement="right" arrow>
                <IconButton size="small" aria-label={`About ${title}`}>
                  <Iconify icon="lucide:info" width={18} color="info.main" />
                </IconButton>
              </CustomTooltip>
            </Stack>
          </Box>
          <IconButton aria-label="Close insights" onClick={closeDrawer}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </Stack>

        <Divider />

        <Scrollbar sx={{ flex: 1 }}>
          <Stack spacing={2} sx={{ p: 2.5 }}>
            {!isLoading && chart && <AcademicInsightChart config={chart} />}
            {!isLoading && afterChart}

            {(metrics.length > 0 || isLoading) && (
              <Box>
                <Box sx={{ mb: 2 }}>
                  <FormSectionHeader
                    icon={GlobalIcons.usage}
                    title="Key Metrics"
                    descriptionTooltip="Current values for this view. Available metric actions open or narrow the related workspace."
                  />
                </Box>
                <AcademicInsightMetricGrid
                  metrics={metrics}
                  isLoading={isLoading}
                  onMetricClick={handleMetricClick}
                />
              </Box>
            )}

            {!isLoading && focus && (
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack direction="row" spacing={1.25} alignItems="flex-start">
                  <Iconify
                    icon="solar:target-outline"
                    width={22}
                    sx={{ color: 'text.secondary' }}
                  />
                  <Box>
                    <Typography variant="subtitle2">{focus.title}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {focus.description}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            )}
          </Stack>
        </Scrollbar>
      </Drawer>
    </>
  );
}
