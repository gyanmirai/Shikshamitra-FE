import type { ReactNode } from 'react';
import type { SeatLayoutDefinition } from 'src/redux/transport/seat-layout-api';

import { CONFIG } from 'src/config-global';
import { Box, Stack } from '@mui/material';
import { varAlpha } from 'src/theme/styles';
import { Scrollbar } from 'src/components/scrollbar';

type Props = {
  definition: SeatLayoutDefinition;
  width: number;
  viewportHeight?: number;
  children: ReactNode;
};

/** Decorative vehicle shell around the configured, interactive student seats. */
export default function SeatLayoutVehicleFrame({
  definition,
  width,
  viewportHeight,
  children,
}: Props) {
  return (
    <Scrollbar sx={{ maxWidth: 1, height: viewportHeight }}>
      <Box sx={{ minWidth: '100%', width: 'max-content', px: 2, py: 1 }}>
        <Stack
          role="group"
          aria-label="Bus seating layout"
          gap="3px"
          sx={{
            position: 'relative',
            mx: 'auto',
            width,
            p: 1,
            border: '2px solid',
            borderColor: 'grey.500',
            borderRadius: '20px 20px 12px 12px',
            bgcolor: 'background.paper',
            backgroundImage: (theme) =>
              `linear-gradient(90deg, ${varAlpha(theme.vars.palette.grey['500Channel'], 0.18)}, transparent 12%, transparent 88%, ${varAlpha(theme.vars.palette.grey['500Channel'], 0.18)})`,
            boxShadow: (theme) =>
              `inset 0 0 0 2px ${varAlpha(theme.vars.palette.common.whiteChannel, 0.3)}, inset 0 0 0 4px ${varAlpha(theme.vars.palette.grey['500Channel'], 0.3)}, 0 2px 3px ${varAlpha(theme.vars.palette.grey['900Channel'], 0.16)}`,
          }}
        >
          {(['left', 'right'] as const).map((side) => (
            <Box
              key={side}
              aria-hidden
              sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              <Box
                sx={{
                  position: 'absolute',
                  top: 24,
                  [side]: -10,
                  width: 11,
                  height: 3,
                  bgcolor: 'grey.700',
                  borderRadius: 1,
                  '&::after': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    [side]: -2,
                    width: 8,
                    height: 18,
                    borderRadius: '4px',
                    transform: side === 'left' ? 'rotate(10deg)' : 'rotate(-10deg)',
                    bgcolor: 'grey.800',
                    border: '1px solid',
                    borderColor: 'grey.600',
                    boxShadow: (theme) =>
                      `inset 2px 1px 1px ${varAlpha(theme.vars.palette.common.whiteChannel, 0.22)}`,
                  },
                }}
              />
              {['40%', '76%'].map((top) => (
                <Box
                  key={top}
                  sx={{
                    position: 'absolute',
                    top,
                    [side]: -7,
                    width: 6,
                    height: 32,
                    borderRadius: '4px',
                    bgcolor: 'grey.800',
                    border: '1px solid',
                    borderColor: 'grey.600',
                    backgroundImage: (theme) =>
                      `repeating-linear-gradient(0deg, transparent 0 3px, ${varAlpha(theme.vars.palette.grey['500Channel'], 0.25)} 3px 4px)`,
                    boxShadow: (theme) =>
                      `inset 1px 0 1px ${varAlpha(theme.vars.palette.common.whiteChannel, 0.16)}`,
                  }}
                />
              ))}
            </Box>
          ))}
          <Stack role="group" aria-label="Front cabin" gap="3px">
            <Box
              role="img"
              aria-label="Front of vehicle"
              sx={{
                position: 'relative',
                height: 24,
                border: '1px solid',
                borderColor: 'grey.600',
                borderRadius: '13px 13px 3px 3px',
                bgcolor: 'background.neutral',
                backgroundImage: (theme) =>
                  `linear-gradient(145deg, transparent 23%, ${varAlpha(theme.vars.palette.common.whiteChannel, 0.32)} 24% 33%, transparent 34% 66%, ${varAlpha(theme.vars.palette.common.whiteChannel, 0.22)} 67% 72%, transparent 73%), linear-gradient(${varAlpha(theme.vars.palette.info.mainChannel, 0.35)}, ${varAlpha(theme.vars.palette.info.mainChannel, 0.15)})`,
                boxShadow: (theme) =>
                  `inset 0 1px 1px ${varAlpha(theme.vars.palette.common.whiteChannel, 0.4)}`,
                overflow: 'hidden',
                '&::before, &::after': {
                  content: '""',
                  position: 'absolute',
                  bottom: 3,
                  width: '27%',
                  height: 1,
                  bgcolor: 'grey.600',
                  opacity: 0.6,
                },
                '&::before': { left: '9%', transform: 'rotate(-8deg)' },
                '&::after': { right: '9%', transform: 'rotate(8deg)' },
              }}
            />
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{
                position: 'relative',
                minHeight: 44,
                px: 0.25,
                pb: 0.25,
                borderBottom: 1,
                borderColor: 'divider',
                backgroundImage: (theme) =>
                  `linear-gradient(${varAlpha(theme.vars.palette.grey['500Channel'], 0.14)}, transparent)`,
              }}
            >
              {(['Left', 'Right'] as const).map((side) => (
                <Stack
                  key={side}
                  direction={side === 'Left' ? 'row' : 'row-reverse'}
                  gap="3px"
                  alignItems="center"
                >
                  {definition.doorPosition === side && (
                    <Box
                      role="img"
                      aria-label="Door"
                      sx={{
                        position: 'relative',
                        width: 21,
                        height: 36,
                        border: '1px solid',
                        borderColor: 'grey.600',
                        borderRadius: '3px',
                        bgcolor: 'grey.500',
                        boxShadow: (theme) =>
                          `inset 0 0 0 2px ${varAlpha(theme.vars.palette.common.whiteChannel, 0.24)}`,
                        '&::before': {
                          content: '""',
                          position: 'absolute',
                          inset: '3px 4px 3px 3px',
                          transform: side === 'Left' ? 'skewY(15deg)' : 'skewY(-15deg)',
                          border: '1px solid',
                          borderColor: 'grey.700',
                          bgcolor: 'grey.800',
                          borderRadius: '1px',
                        },
                        '&::after': {
                          content: '""',
                          position: 'absolute',
                          top: 4,
                          bottom: 4,
                          [side === 'Left' ? 'right' : 'left']: 4,
                          width: 2,
                          bgcolor: 'warning.main',
                        },
                      }}
                    />
                  )}
                  {definition.driverPosition === side && (
                    <Box
                      component="img"
                      src={`${CONFIG.site.basePath}/assets/illustrations/transport-bus-driver.webp`}
                      alt="Driver"
                      width={44}
                      height={42}
                      decoding="async"
                      sx={{
                        display: 'block',
                        width: 44,
                        height: 42,
                        objectFit: 'contain',
                        transform: side === 'Left' ? 'scaleX(-1)' : undefined,
                      }}
                    />
                  )}
                </Stack>
              ))}
            </Stack>
          </Stack>
          {children}
          <Stack
            direction="row"
            aria-hidden
            justifyContent="space-between"
            sx={{ px: 0.5, pt: 0.125 }}
          >
            {[0, 1].map((index) => (
              <Box
                key={index}
                sx={{ width: 18, height: 3, borderRadius: 1, bgcolor: 'error.main', opacity: 0.75 }}
              />
            ))}
          </Stack>
        </Stack>
      </Box>
    </Scrollbar>
  );
}
