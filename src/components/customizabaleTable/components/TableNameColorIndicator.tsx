import { Box } from '@mui/material';

export function TableNameColorIndicator({ color }: { color: string }) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={{ width: 3, height: 20, flexShrink: 0, borderRadius: 0.5, bgcolor: color }}
    />
  );
}
