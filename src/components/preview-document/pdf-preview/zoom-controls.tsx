import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { Stack, Button, IconButton } from '@mui/material';

export default function PdfZoomControls({
  percent,
  onChange,
  disabled,
}: {
  percent: number;
  onChange: (percent: number) => void;
  disabled?: boolean;
}) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}
    >
      <CustomTooltip title="Zoom out">
        <span>
          <IconButton
            aria-label="Zoom out"
            disabled={disabled || percent <= 50}
            onClick={() => onChange(Math.max(50, percent - 25))}
            sx={{ width: 44, height: 44 }}
          >
            <Iconify icon="mdi:minus" width={20} />
          </IconButton>
        </span>
      </CustomTooltip>
      <Button
        size="small"
        aria-label="Reset zoom"
        disabled={disabled}
        onClick={() => onChange(100)}
      >
        {percent}%
      </Button>
      <CustomTooltip title="Zoom in">
        <span>
          <IconButton
            aria-label="Zoom in"
            disabled={disabled || percent >= 300}
            onClick={() => onChange(Math.min(300, percent + 25))}
            sx={{ width: 44, height: 44 }}
          >
            <Iconify icon="mdi:plus" width={20} />
          </IconButton>
        </span>
      </CustomTooltip>
    </Stack>
  );
}
