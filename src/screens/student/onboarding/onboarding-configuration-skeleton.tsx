import { Box, Paper, Stack, Skeleton } from '@mui/material';

import { studentSetupViews } from './student-setup/student-setup-view';
import { onboardingSettingsTabs } from './setting/onboarding-settings-navigation';

export default function OnboardingConfigurationSkeleton({
  settings,
  embedded,
}: {
  settings: boolean;
  embedded: boolean;
}) {
  const tabs = settings ? onboardingSettingsTabs : studentSetupViews;
  const columnWidths = settings ? [160, 120, 90, 70] : [160, 85, 110, 110, 95, 95, 80, 70];

  return (
    <Stack
      spacing={1}
      role="status"
      aria-label="Loading onboarding configuration"
      aria-busy
      sx={{ minWidth: 0 }}
    >
      {!embedded && (
        <Stack
          aria-hidden
          component={Paper}
          variant="outlined"
          direction="row"
          alignItems="center"
          spacing={2}
          sx={{ minHeight: 60, px: 2, overflow: 'hidden' }}
        >
          {tabs.map((tab) => (
            <Skeleton
              key={tab.value}
              variant="text"
              width={tab.label.length * 7 + 24}
              height={24}
              sx={{ flexShrink: 0 }}
            />
          ))}
        </Stack>
      )}

      {!settings && (
        <Paper aria-hidden variant="outlined" sx={{ p: 1 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {['Board', 'Medium', 'Class', 'Division'].map((filter) => (
              <Skeleton
                key={filter}
                variant="rounded"
                height={40}
                sx={{ flex: { xs: '1 1 100%', sm: '1 1 160px' }, maxWidth: { sm: 248 } }}
              />
            ))}
          </Box>
        </Paper>
      )}

      <Paper aria-hidden variant="outlined" sx={{ overflow: 'hidden' }}>
        <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ p: 1 }}>
          <Skeleton variant="rounded" width={256} height={36} sx={{ maxWidth: '70%' }} />
          <Skeleton variant="rounded" width={36} height={36} />
        </Stack>
        {Array.from({ length: 6 }, (_, index) => (
          <Box
            key={index}
            sx={{
              display: 'grid',
              gridTemplateColumns: columnWidths.map((width) => `minmax(${width}px, 1fr)`).join(' '),
              gap: 2,
              alignItems: 'center',
              px: 2,
              minHeight: index === 0 ? 48 : 58,
              borderTop: 1,
              borderColor: 'divider',
            }}
          >
            {columnWidths.map((width, column) => (
              <Stack key={column} direction="row" spacing={1} alignItems="center">
                {!settings && index > 0 && column === 0 && (
                  <Skeleton variant="circular" width={36} height={36} sx={{ flexShrink: 0 }} />
                )}
                <Skeleton variant="text" width={width * 0.65} height={22} />
              </Stack>
            ))}
          </Box>
        ))}
        <Stack
          direction="row"
          justifyContent="flex-end"
          alignItems="center"
          gap={1}
          sx={{ minHeight: 48, px: 2, borderTop: 1, borderColor: 'divider' }}
        >
          <Skeleton variant="text" width={84} height={20} />
          <Skeleton variant="rounded" width={28} height={28} />
          <Skeleton variant="rounded" width={28} height={28} />
        </Stack>
      </Paper>
    </Stack>
  );
}
