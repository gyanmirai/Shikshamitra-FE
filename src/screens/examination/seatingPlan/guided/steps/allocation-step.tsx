import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import CustomSelect from 'src/components/custom-select';
import FormControlLabel from '@mui/material/FormControlLabel';
import { FormSectionHeader } from 'src/components/form-section-card';

import type { FillDirection, GuidedStepProps, AllocationStrategy } from '../types';

const studentOrderOptions = [
  { value: 'roll-number', label: 'Roll number' },
  { value: 'alphabetical', label: 'Alphabetical' },
  { value: 'alternate-division', label: 'Alternate divisions' },
  { value: 'random', label: 'Randomized' },
];

const fillDirectionOptions = [
  { value: 'front-to-back', label: 'Front to back' },
  { value: 'back-to-front', label: 'Back to front' },
  { value: 'row-wise', label: 'Row-wise' },
  { value: 'column-wise', label: 'Column-wise' },
];

export function AllocationStep({ workflow }: GuidedStepProps) {
  const { formik } = workflow;
  const setRule = (field: keyof typeof formik.values, value: string | boolean) => {
    formik.setFieldValue(field, value);
    if (formik.values.allocationMode === 'automatic') workflow.resetPreview();
  };

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <FormSectionHeader
        icon="mdi:tune"
        title="Allocation Rules"
        descriptionTooltip="Choose the student order and direction for filling seats. You can mix divisions, leave an empty seat between students, and prioritize accessibility requirements. These rules generate a preview; assignments are saved only when you apply the seating."
      />
      <Stack spacing={1}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 2,
            minWidth: 0,
            '@container (min-width: 680px)': {
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            },
          }}
        >
          <CustomSelect
            name="strategy"
            label="Student order"
            size="small"
            fullWidth
            options={studentOrderOptions}
            value={formik.values.strategy}
            onChange={(value) => setRule('strategy', value as AllocationStrategy)}
          />
          <CustomSelect
            name="fillDirection"
            label="Fill direction"
            size="small"
            fullWidth
            options={fillDirectionOptions}
            value={formik.values.fillDirection}
            onChange={(value) => setRule('fillDirection', value as FillDirection)}
          />
        </Box>

        <Stack
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            columnGap: 1.5,
            '@container (min-width: 680px)': {
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            },
            '@container (min-width: 1500px)': {
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            },
            '& .MuiFormControlLabel-root': { m: 0, minWidth: 0 },
            '& .MuiFormControlLabel-label': { overflowWrap: 'anywhere' },
          }}
        >
          <Stack>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  name="mixDivisions"
                  checked={formik.values.mixDivisions}
                  slotProps={{ input: { 'aria-describedby': 'mix-divisions-help' } }}
                  onChange={(_, checked) => setRule('mixDivisions', checked)}
                />
              }
              label="Mix divisions"
            />
            <Typography id="mix-divisions-help" variant="caption" color="text.secondary">
              {formik.values.mixDivisions
                ? 'Students may use any selected room.'
                : 'Students use only the rooms assigned to their division in the exam.'}
            </Typography>
          </Stack>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={formik.values.leaveGap}
                onChange={(_, checked) => setRule('leaveGap', checked)}
              />
            }
            label="Leave an empty seat between students"
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={formik.values.specialRequirementPriority}
                onChange={(_, checked) => setRule('specialRequirementPriority', checked)}
              />
            }
            label="Prioritize accessibility requirements"
          />
        </Stack>
      </Stack>
    </Stack>
  );
}
