import type { ReactNode } from 'react';

import { varAlpha } from 'src/theme/styles';
import { alpha } from '@mui/material/styles';
import { Box, Stack, Typography, CircularProgress } from '@mui/material';

type Props = {
  busy: boolean;
  label?: string;
  children: ReactNode;
  /** Preserve control-level feedback without covering it with a second loader. */
  showOverlay?: boolean;
  /** Keep the accessible status label without displaying text beside the loader. */
  showLabel?: boolean;
  /** Continue the owning workspace's flex layout through the blocking region. */
  fillContent?: boolean;
  /** Allow a full-height flex layout to pass through the fieldset's anonymous content box. */
  flattenFieldset?: boolean;
  /** Keep controls usable during a background refresh. */
  blockInteraction?: boolean;
};

/** Keeps a blocking form visible while disabling native and custom controls. */
export function FormBusyRegion({
  busy,
  label = 'Saving…',
  children,
  showOverlay = true,
  showLabel = true,
  fillContent = false,
  flattenFieldset = false,
  blockInteraction = true,
}: Props) {
  const blocked = busy && blockInteraction;
  const opacity = blockInteraction ? 0.8 : 0.55;
  const contentLayout = fillContent
    ? ({
        display: 'flex',
        flexDirection: 'column',
        flex: '1 1 auto',
        minHeight: 0,
        minWidth: 0,
      } as const)
    : {};
  return (
    <Box aria-busy={busy} sx={{ position: 'relative', minWidth: 0, ...contentLayout }}>
      <Box
        component="fieldset"
        disabled={blocked}
        sx={{
          border: 0,
          p: 0,
          m: 0,
          minWidth: 0,
          ...contentLayout,
          ...(flattenFieldset && { display: 'contents' }),
        }}
      >
        <Box inert={blocked || undefined} sx={contentLayout}>
          {children}
        </Box>
      </Box>
      {/* Keep feedback outside the fieldset so loading transitions preserve container-query layout. */}
      {busy && !showOverlay && (
        <Box
          role="status"
          aria-label={label}
          sx={{
            position: 'absolute',
            width: '1px',
            height: '1px',
            p: 0,
            m: '-1px',
            overflow: 'hidden',
            clip: 'rect(0, 0, 0, 0)',
            whiteSpace: 'nowrap',
            border: 0,
          }}
        >
          {label}
        </Box>
      )}
      {busy && showOverlay && (
        <Stack
          role="status"
          aria-label={label}
          alignItems="center"
          justifyContent="center"
          spacing={1}
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            pointerEvents: blockInteraction ? undefined : 'none',
            minHeight: 64,
            bgcolor: (theme) =>
              theme.vars
                ? varAlpha(theme.vars.palette.background.paperChannel, opacity)
                : alpha(theme.palette.background.paper, opacity),
          }}
        >
          <CircularProgress size={24} aria-hidden="true" />
          {showLabel && <Typography variant="body2">{label}</Typography>}
        </Stack>
      )}
    </Box>
  );
}
