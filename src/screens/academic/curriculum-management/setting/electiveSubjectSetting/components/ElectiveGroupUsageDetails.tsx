import { Box, Stack, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import type { IElectiveSubject } from '../type';

export function ElectiveGroupUsageDetails({ group }: { group: IElectiveSubject | null }) {
  const details = [
    { label: 'Elective group name', value: group?.name || 'Not available' },
    { label: 'Group type', value: group?.groupType || 'Not available' },
  ];

  return (
    <FormSectionCard
      collapsible
      icon="mdi:shape-outline"
      title="Group Details"
      descriptionTooltip="Saved elective group identity, color and description."
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        {details.map(({ label, value }) => (
          <Box key={label} sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              {label}
            </Typography>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {value}
            </Typography>
          </Box>
        ))}
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            Elective group color
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            {group?.color && (
              <Box
                aria-hidden
                sx={{
                  width: 16,
                  height: 16,
                  borderRadius: 0.5,
                  bgcolor: group.color,
                  border: 1,
                  borderColor: 'divider',
                }}
              />
            )}
            <Typography variant="body2">{group?.color || 'Not available'}</Typography>
          </Stack>
        </Box>
        <Box sx={{ gridColumn: '1 / -1', minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            Description
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {group?.description || 'Not provided'}
          </Typography>
        </Box>
      </Box>
    </FormSectionCard>
  );
}
