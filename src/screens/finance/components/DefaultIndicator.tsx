import { Box } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';

export function DefaultIndicator({
  label,
  color = 'warning.main',
  decorative = false,
}: {
  label: string;
  color?: 'warning.main' | 'text.secondary';
  decorative?: boolean;
}) {
  return (
    <CustomTooltip arrow title={label}>
      <Box
        component="span"
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : label}
        tabIndex={decorative ? undefined : 0}
        onClick={decorative ? undefined : (event) => event.stopPropagation()}
        sx={{
          display: 'inline-flex',
          flexShrink: 0,
          color,
          borderRadius: 0.5,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <Iconify aria-hidden="true" icon="mdi:star" width={16} />
      </Box>
    </CustomTooltip>
  );
}
