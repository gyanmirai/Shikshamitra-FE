import type { ReactNode, FormEventHandler } from 'react';

import { useId } from 'react';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import SubmitButton from 'src/components/submit-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { Box, Stack, Button, Drawer, IconButton, Typography } from '@mui/material';

export function TransportDrawer({
  title,
  description,
  titleBadge,
  subtitle,
  busy = false,
  wide = false,
  desktopMaxWidth,
  onClose,
  children,
}: {
  title: string;
  description: string;
  titleBadge?: ReactNode;
  subtitle?: string;
  busy?: boolean;
  wide?: boolean;
  desktopMaxWidth?: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const recordHeader = Boolean(titleBadge || subtitle);

  return (
    <Drawer
      anchor="right"
      open
      onClose={busy ? undefined : onClose}
      disableEscapeKeyDown={busy}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: wide ? { xs: 1, md: 760, lg: 'min(68vw, 1040px)' } : { xs: 1, sm: 560 },
            maxWidth: { xs: 1, md: desktopMaxWidth ?? 1 },
            overflow: 'hidden',
          },
        },
      }}
    >
      <Stack
        direction="row"
        alignItems={recordHeader ? 'flex-start' : 'center'}
        gap={0.5}
        sx={{
          px: { xs: 2, sm: 3 },
          py: recordHeader ? 2 : 1.25,
          flexShrink: 0,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap">
            <Typography component="h2" variant="h6" id={titleId} sx={{ overflowWrap: 'anywhere' }}>
              {title}
            </Typography>
            {titleBadge}
            <InfoTooltipIcon title={description} label={`${title} information`} compact />
          </Stack>
          {subtitle && (
            <Typography variant="body2" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>
        <IconButton
          aria-label={`Close ${title}`}
          sx={{ ml: 'auto' }}
          onClick={onClose}
          disabled={busy}
        >
          <Iconify icon={GlobalIcons.cancel} />
        </IconButton>
      </Stack>
      {children}
    </Drawer>
  );
}

type TransportFormDrawerProps = {
  title: string;
  description: string;
  dirty: boolean;
  busy: boolean;
  wide?: boolean;
  desktopMaxWidth?: number;
  submitLabel?: string;
  submitDisabled?: boolean;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
};

export function TransportFormDrawer({
  title,
  description,
  dirty,
  busy,
  wide,
  desktopMaxWidth,
  submitLabel,
  submitDisabled,
  onClose,
  onSubmit,
  children,
}: TransportFormDrawerProps) {
  const router = useRouter();
  const { confirmation, requestNavigation } = useUnsavedNavigation(dirty, {
    blockNavigation: busy,
    guardContextChanges: true,
    onNavigationApproved: onClose,
    push: router.push,
  });
  const requestClose = () => requestNavigation(() => {});

  return (
    <>
      <TransportDrawer
        title={title}
        description={description}
        busy={busy}
        wide={wide}
        desktopMaxWidth={desktopMaxWidth}
        onClose={requestClose}
      >
        <Box
          component="form"
          noValidate
          onSubmit={onSubmit}
          sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        >
          <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
            <Box sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
              <FormBusyRegion busy={busy} showOverlay={false}>
                <Stack spacing={2}>{children}</Stack>
              </FormBusyRegion>
            </Box>
          </Scrollbar>
          <Stack
            direction="row"
            spacing={1}
            justifyContent="flex-end"
            sx={{
              px: { xs: 2, sm: 3 },
              py: 1.5,
              flexShrink: 0,
              borderTop: 1,
              borderColor: 'divider',
            }}
          >
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              disabled={busy}
              onClick={requestClose}
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
            >
              Cancel
            </Button>
            <SubmitButton
              type="submit"
              buttonText={submitLabel}
              loading={busy}
              disabled={submitDisabled}
            />
          </Stack>
        </Box>
      </TransportDrawer>
      {confirmation}
    </>
  );
}
