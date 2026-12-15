'use client';

import type { ReactNode } from 'react';

import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Box, IconButton } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';

import CustomTooltip from './index';
import { COMPACT_HEADER_HELP_INSET } from './header-help-spacing';

// The popper anchors to the glyph, which sits inside the larger button hit area.
const BUTTON_SIZE = 44;
const GLYPH_SIZE = 16;
const HIT_AREA_CLEARANCE = (BUTTON_SIZE - GLYPH_SIZE) / 2 + 2;
const NEAR_ICON_CLEARANCE = 4;

/** Keep the accessible hit target while positioning help against the visible icon. */
export function InfoTooltipIcon({
  title,
  label,
  disabled = false,
  keepSidePlacement = false,
  compact = false,
  nearIcon = false,
}: {
  title: ReactNode;
  label: string;
  disabled?: boolean;
  keepSidePlacement?: boolean;
  compact?: boolean;
  nearIcon?: boolean;
}) {
  const { direction } = useTheme();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const centeredClearance = nearIcon ? NEAR_ICON_CLEARANCE : HIT_AREA_CLEARANCE;
  const clearCompactHitArea = compact && !nearIcon;
  const startClearance = clearCompactHitArea ? COMPACT_HEADER_HELP_INSET + 2 : centeredClearance;
  const endClearance = clearCompactHitArea
    ? BUTTON_SIZE - GLYPH_SIZE - COMPACT_HEADER_HELP_INSET + 2
    : centeredClearance;
  const rightClearance = direction === 'rtl' ? startClearance : endClearance;
  const leftClearance = direction === 'rtl' ? endClearance : startClearance;

  return (
    <CustomTooltip
      subtleShadow
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      title={title}
      describeChild
      arrow
      placement="right"
      slotProps={{
        tooltip: () => {
          const anchor = anchorRef.current;
          if (!anchor || keepSidePlacement) return {};

          const availableWidth =
            anchor.ownerDocument.documentElement.clientWidth -
            anchor.getBoundingClientRect().right -
            (rightClearance + 12 + 8);

          return availableWidth >= 160
            ? { sx: { maxWidth: Math.min(300, availableWidth), overflowWrap: 'anywhere' } }
            : {};
        },
        popper: () => {
          // Portaled help can use free viewport space beside the dialog.
          const boundary = keepSidePlacement
            ? (anchorRef.current?.closest('[role="dialog"]') ?? undefined)
            : undefined;

          return {
            anchorEl: () => anchorRef.current!,
            modifiers: [
              {
                name: 'offset',
                options: {
                  offset: ({ placement }: { placement: string }) => {
                    if (placement.startsWith('right')) return [0, rightClearance];
                    if (placement.startsWith('left')) return [0, leftClearance];
                    return [0, centeredClearance];
                  },
                },
              },
              {
                name: 'flip',
                options: {
                  boundary,
                  padding: 8,
                  altAxis: false,
                  fallbackPlacements: ['left', 'top', 'bottom'],
                },
              },
              // Keep overflow adjustment along the tooltip's edge.
              { name: 'preventOverflow', options: { boundary, padding: 8 } },
            ],
          };
        },
      }}
    >
      <IconButton
        type="button"
        aria-label={label}
        size="small"
        color="info"
        disabled={disabled}
        onClick={() => setOpen(true)}
        sx={{
          width: BUTTON_SIZE,
          height: BUTTON_SIZE,
          flexShrink: 0,
          ...(compact
            ? { justifyContent: 'flex-start', paddingInlineStart: `${COMPACT_HEADER_HELP_INSET}px` }
            : { marginInlineStart: '-1px' }),
        }}
      >
        <Box
          ref={anchorRef}
          component="span"
          sx={{ width: GLYPH_SIZE, height: GLYPH_SIZE, display: 'inline-flex', flexShrink: 0 }}
        >
          <Iconify
            icon={GlobalIcons.info}
            width={GLYPH_SIZE}
            sx={{ color: disabled ? 'action.disabled' : 'info.main' }}
            aria-hidden
          />
        </Box>
      </IconButton>
    </CustomTooltip>
  );
}
