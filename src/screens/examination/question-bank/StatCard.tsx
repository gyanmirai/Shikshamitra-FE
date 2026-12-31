import { varAlpha } from 'src/theme/styles';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Stack, Skeleton, Typography } from '@mui/material';

export type StatColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error';

export default function StatCard({
  label,
  value,
  icon,
  color,
  isSelected,
  isLoading,
  onClick,
}: {
  label: string;
  value: number;
  icon: string;
  color: StatColor;
  isSelected?: boolean;
  isLoading?: boolean;
  onClick?: () => void;
}) {
  const theme = useTheme();
  const palette = theme.palette[color];

  if (isLoading) {
    return <Skeleton variant="rounded" height={64} width="100%" sx={{ borderRadius: 1 }} />;
  }

  return (
    <Card
      onClick={onClick}
      sx={{
        p: 1.5,
        borderRadius: 1,
        border: '1px solid',
        borderColor: isSelected ? palette.main : 'divider',
        boxShadow: isSelected ? `0 0 0 1px ${palette.main}` : 'none',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.2s ease',
        '&:hover': {
          borderColor: palette.main,
          transform: 'translateY(-1px)',
        },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: 1,
            display: 'grid',
            placeItems: 'center',
            bgcolor: (t) => varAlpha(t.vars.palette[color].mainChannel, 0.12),
            color: `${color}.main`,
            flexShrink: 0,
          }}
        >
          <Iconify icon={icon} width={20} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5" sx={{ lineHeight: 1 }}>
            {value}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap display="block">
            {label}
          </Typography>
        </Box>
      </Stack>
    </Card>
  );
}
