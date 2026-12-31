import { alpha } from '@mui/material/styles';
import { Chip, Stack, Button } from '@mui/material';

type Props<K extends string> = {
  activeFilters: { key: K; label: string }[];
  handleRemoveFilter: (key: K) => void;
  onReset: () => void;
};

export function ActiveFilterChips<K extends string>({
  activeFilters,
  handleRemoveFilter,
  onReset,
}: Props<K>) {
  if (activeFilters.length === 0) return null;

  return (
    <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
      {activeFilters.map((af) => (
        <Chip
          key={af.key}
          label={af.label}
          size="small"
          onDelete={() => handleRemoveFilter(af.key)}
          sx={{
            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
            color: 'primary.dark',
            borderColor: (theme) => alpha(theme.palette.primary.main, 0.2),
            borderStyle: 'solid',
            borderWidth: 1,
            fontSize: 12,
            fontWeight: 'fontWeightMedium',
            '& .MuiChip-deleteIcon': {
              color: 'primary.main',
              '&:hover': {
                color: 'primary.dark',
              },
            },
          }}
        />
      ))}
      <Button
        size="small"
        color="error"
        onClick={onReset}
        sx={{ typography: 'caption', height: 24, ml: 'auto' }}
      >
        Clear All
      </Button>
    </Stack>
  );
}
