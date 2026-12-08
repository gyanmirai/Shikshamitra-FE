import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

type Outcome = {
  title: string;
  icon: string;
  description: string;
  detail?: string;
};

export function ImpactOverview({ outcomes }: { outcomes: Outcome[] }) {
  return (
    <FormSectionCard
      title="What happens next"
      icon={GlobalIcons.usage}
      contentSpacing={1}
      sx={{ minWidth: 0, p: 1.5 }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: `repeat(${outcomes.length}, minmax(0, 1fr))` },
          gap: '1px',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1.5,
          bgcolor: 'divider',
          overflow: 'hidden',
        }}
      >
        {outcomes.map(({ title, icon, description, detail }) => (
          <Stack
            key={title}
            direction="row"
            spacing={1}
            sx={{ p: 1.25, minWidth: 0, bgcolor: 'background.neutral' }}
          >
            <Iconify icon={icon} width={20} aria-hidden sx={{ flexShrink: 0, mt: 0.25 }} />
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle2">{title}</Typography>
              <Typography variant="body2" color="text.secondary">
                {description}
              </Typography>
              {detail && (
                <Typography variant="caption" color="text.secondary">
                  {detail}
                </Typography>
              )}
            </Box>
          </Stack>
        ))}
      </Box>
    </FormSectionCard>
  );
}
