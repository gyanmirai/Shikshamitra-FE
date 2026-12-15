import type { TooltipProps } from '@mui/material';

import React from 'react';
import { Fade, Tooltip } from '@mui/material';
import { styled } from '@mui/material/styles';
import { tooltipClasses } from '@mui/material/Tooltip';

type CustomTooltipProps = TooltipProps & {
  /** Use an outlined surface with light elevation for info icon help. */
  subtleShadow?: boolean;
};

const LightTooltip = styled(
  ({ className, subtleShadow: _subtleShadow, ...props }: CustomTooltipProps) => (
    <Tooltip {...props} classes={{ popper: className }} />
  )
)(({ theme, subtleShadow }) => {
  const { background, divider, text } = (theme.vars ?? theme).palette;
  const outline = subtleShadow ? `1px solid ${divider}` : undefined;

  return {
    [`& .${tooltipClasses.tooltip}`]: {
      backgroundColor: background.paper,
      color: text.primary,
      boxShadow: theme.shadows[subtleShadow ? 1 : 4],
      outline,
      fontSize: 11,
      p: 0,
    },
    [`& .${tooltipClasses.arrow}`]: {
      color: background.paper,
      '&::before': {
        backgroundColor: background.paper,
        boxShadow: theme.shadows[subtleShadow ? 0 : 5],
        outline,
      },
    },
  };
});

const CustomTooltip = ({ title, children, sx, ...props }: CustomTooltipProps) => (
  <LightTooltip
    // Give the pointer time to cross from the trigger to the interactive help.
    leaveDelay={150}
    slotProps={{
      popper: {
        modifiers: [
          { name: 'flip', options: { fallbackPlacements: ['top', 'bottom', 'right', 'left'] } },
        ],
      },
    }}
    TransitionComponent={Fade}
    TransitionProps={{ timeout: 800 }}
    title={title}
    sx={sx}
    {...props}
  >
    {children}
  </LightTooltip>
);

export default CustomTooltip;
