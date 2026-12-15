import type { RoomFeature } from 'src/redux/InstituteSetup/RoomApi/RoomApi';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import {
  Box,
  Stack,
  Tooltip,
  Checkbox,
  IconButton,
  Typography,
  FormControlLabel,
} from '@mui/material';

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
  options: { name: string; id?: string }[];
  selected: string[];
  bulkDisabled: boolean;
  onChange: (features: string[]) => void;
  onEdit?: (feature: RoomFeature) => void;
  onDelete?: (feature: RoomFeature) => void;
}

export function RoomFeatureSelection({
  options,
  selected,
  bulkDisabled,
  onChange,
  onEdit,
  onDelete,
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
              onChange={(_, checked) => onChange(checked ? options.map(({ name }) => name) : [])}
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
        {options.map(({ name: feature, id }) => {
          const checked = selectedFeatures.has(feature);

          return (
            <Stack
              direction="row"
              alignItems="center"
              key={id ?? feature}
              sx={{
                borderRadius: 1,
                bgcolor: checked ? 'action.selected' : 'transparent',
                '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } },
              }}
            >
              <FormControlLabel
                sx={{ ...optionLabelSx, flex: 1 }}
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
              {id && onEdit && (
                <Tooltip title="Edit feature" placement="top">
                  <IconButton
                    type="button"
                    aria-label={`Edit ${feature}`}
                    disabled={bulkDisabled}
                    sx={{ width: 44, height: 44 }}
                    onClick={() => onEdit({ id, name: feature })}
                  >
                    <Iconify icon={GlobalIcons.edit} width={18} />
                  </IconButton>
                </Tooltip>
              )}
              {id && onDelete && (
                <Tooltip title="Delete feature" placement="top">
                  <IconButton
                    type="button"
                    aria-label={`Delete ${feature}`}
                    disabled={bulkDisabled}
                    color="error"
                    sx={{ width: 44, height: 44 }}
                    onClick={() => onDelete({ id, name: feature })}
                  >
                    <Iconify icon={GlobalIcons.delete} width={18} />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          );
        })}
      </Box>
    </Stack>
  );
}
