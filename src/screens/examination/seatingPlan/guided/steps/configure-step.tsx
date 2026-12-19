import dynamic from 'next/dynamic';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Skeleton from '@mui/material/Skeleton';
import { FormSectionCard } from 'src/components/form-section-card';

import { RoomsStep } from './rooms-step';
import { AllocationStep } from './allocation-step';
import { AllocationModeStep } from './allocation-mode-step';
import { AutomaticSeatingPreview } from './automatic-seating-preview';

import type { GuidedStepProps } from '../types';

const GuidedManualEditor = dynamic(
  () => import('../manual/guided-manual-editor').then((module) => module.GuidedManualEditor),
  {
    loading: () => (
      <Skeleton variant="rounded" height={460} aria-label="Loading classroom editor" />
    ),
  }
);

export function ConfigureStep(props: GuidedStepProps) {
  const { workflow } = props;
  return (
    <Stack spacing={1.5} sx={{ p: 2, width: '100%' }}>
      <RoomsStep {...props} />
      <Card
        variant="outlined"
        sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, containerType: 'inline-size' }}
      >
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            '@container (min-width: 900px)': {
              gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 7fr)',
            },
          }}
        >
          <AllocationModeStep {...props} />
          <Box
            sx={{
              minWidth: 0,
              borderTop: 1,
              borderColor: 'divider',
              pt: 2,
              '@container (min-width: 900px)': {
                borderTop: 0,
                borderLeft: 1,
                borderColor: 'divider',
                pt: 0,
                pl: 2,
              },
            }}
          >
            <AllocationStep {...props} />
          </Box>
        </Box>
      </Card>
      {workflow.formik.values.allocationMode === 'automatic' && (
        <AutomaticSeatingPreview {...props} />
      )}
      {workflow.formik.values.allocationMode === 'manual' && (
        <FormSectionCard
          icon="mdi:seat"
          title="Classroom Seating"
          descriptionTooltip="Arrange students on the classroom layout by dragging, selecting, moving or swapping them. Review the proposal before applying it to save the assignments."
        >
          <GuidedManualEditor {...props} />
        </FormSectionCard>
      )}
    </Stack>
  );
}
