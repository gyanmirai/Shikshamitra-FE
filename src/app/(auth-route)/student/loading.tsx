import { Box, CircularProgress } from '@mui/material';

export default function Loading() {
  return (
    <Box
      role="status"
      aria-label="Loading Student page"
      aria-busy
      sx={{ display: 'grid', minHeight: 180, placeItems: 'center' }}
    >
      <CircularProgress size={24} />
    </Box>
  );
}
