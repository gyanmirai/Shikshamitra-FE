import { formatNumber } from 'src/utils/formate_number';
import { Box, Stack, Checkbox, Typography, FormControlLabel } from '@mui/material';

const optionLabelSx = {
  m: 0,
  minHeight: 44,
  minWidth: 0,
  borderRadius: 1,
  pr: 1,
  '& .MuiTypography-root': { overflowWrap: 'anywhere' },
  '& .MuiCheckbox-root': { flexShrink: 0 },
  '&:has(.Mui-focusVisible)': {
    outline: '2px solid',
    outlineColor: 'text.primary',
    outlineOffset: -2,
  },
};

interface RoomFeatureSelectionProps {
  options: string[];
  selected: string[];
  bulkDisabled: boolean;
  onChange: (features: string[]) => void;
}

export function RoomFeatureSelection({
  options,
  selected,
  bulkDisabled,
  onChange,
}: RoomFeatureSelectionProps) {
  const selectedFeatures = new Set(selected);
  const selectedCount = selectedFeatures.size;
  const allSelected = selectedCount === options.length;

  return (
    <Stack role="group" aria-label="Room features" spacing={1}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        columnGap={1}
        sx={{ bgcolor: 'action.hover', borderRadius: 1, px: 0.5 }}
      >
        <FormControlLabel
          sx={{ ...optionLabelSx, flex: '1 0 auto', '& .MuiTypography-root': { fontWeight: 600 } }}
          label="Select all"
          control={
            <Checkbox
              checked={allSelected}
              indeterminate={selectedCount > 0 && !allSelected}
              disabled={bulkDisabled}
              onChange={(_, checked) => onChange(checked ? options : [])}
            />
          }
        />
        <Typography role="status" variant="body2" color="text.secondary" sx={{ px: 1 }}>
          {formatNumber(selectedCount)} of {formatNumber(options.length)} selected
        </Typography>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          columnGap: 1,
          rowGap: 0.5,
        }}
      >
        {options.map((feature) => {
          const checked = selectedFeatures.has(feature);

          return (
            <FormControlLabel
              key={feature}
              sx={{
                ...optionLabelSx,
                bgcolor: checked ? 'action.selected' : 'transparent',
                '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } },
              }}
              label={feature}
              control={
                <Checkbox
                  checked={checked}
                  onChange={(_, nextChecked) =>
                    onChange(
                      nextChecked
                        ? [...selected, feature]
                        : selected.filter((item) => item !== feature)
                    )
                  }
                />
              }
            />
          );
        })}
      </Box>
    </Stack>
  );
}
