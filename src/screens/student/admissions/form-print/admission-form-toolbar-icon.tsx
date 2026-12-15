import type { IconButtonProps } from '@mui/material/IconButton';

import { IconButton } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';

export function AdmissionFormToolbarIcon({
  label,
  icon,
  tooltip = label,
  ...props
}: IconButtonProps & { label: string; icon: string; tooltip?: string }) {
  const button = (
    <IconButton
      {...props}
      type="button"
      size="small"
      aria-label={label}
      sx={{
        width: { xs: 44, sm: 36 },
        height: { xs: 44, sm: 36 },
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <Iconify icon={icon} width={18} />
    </IconButton>
  );
  return (
    <CustomTooltip title={tooltip} describeChild arrow placement="bottom">
      {props.disabled ? <span>{button}</span> : button}
    </CustomTooltip>
  );
}
