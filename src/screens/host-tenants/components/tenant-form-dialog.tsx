import type { HostTenant } from 'src/redux/host-tenants/types';

import { GlobalIcons } from 'src/utils/icons';
import { useId, useRef, useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { Box, Alert, Stack, Button, Drawer, IconButton, Typography } from '@mui/material';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';

import TenantFields from './tenant-fields';
import { useTenantForm } from '../hooks/use-tenant-form';
import { tenantTouchStyles } from '../services/tenant-accessibility';

export default function TenantFormDialog({
  tenant,
  onClose,
}: {
  tenant?: HostTenant;
  onClose: () => void;
}) {
  const {
    formik,
    error,
    reloadLatest,
    isLoading,
    canSubmit,
    passwordHelp,
    policyFailed,
    retryPolicy,
  } = useTenantForm(tenant, onClose);
  const title = tenant ? 'Edit Tenant' : 'Add Tenant';
  const titleId = useId();
  const content = useRef<HTMLDivElement>(null);
  const { requestNavigation, confirmation } = useUnsavedNavigation(formik.dirty, {
    blockNavigation: isLoading,
    renderConfirmation: renderUnsavedConfirmation,
  });
  useEffect(() => {
    if (formik.submitCount > 0 && !isLoading)
      content.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [formik.submitCount, isLoading]);

  const close = () => requestNavigation(onClose);

  return (
    <>
      <Drawer
        open
        anchor="right"
        onClose={close}
        ModalProps={{ disableEscapeKeyDown: isLoading }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': titleId,
            sx: {
              width: { xs: '100%', sm: 'min(840px, 96vw)' },
              maxWidth: '100%',
              bgcolor: 'background.neutral',
              display: 'flex',
              flexDirection: 'column',
              ...tenantTouchStyles,
            },
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2,
            flexShrink: 0,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
            <Typography id={titleId} component="h2" variant="h6">
              {title}
            </Typography>
            <InfoTooltipIcon
              label={`${title} information`}
              title={
                tenant
                  ? 'Update the school’s contact details and address. The school code cannot be changed.'
                  : 'Add the school’s details, address, and initial administrator account.'
              }
            />
          </Stack>
          <IconButton aria-label={`Close ${title}`} onClick={close} disabled={isLoading}>
            <Iconify icon={GlobalIcons.cancel} width={20} />
          </IconButton>
        </Stack>
        <Box ref={content} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: { xs: 2, sm: 3 } }}>
          <FormBusyRegion
            busy={isLoading}
            label={formik.isSubmitting ? 'Saving tenant…' : 'Reloading tenant…'}
          >
            <TenantFields
              formik={formik}
              creating={!tenant}
              disabled={isLoading}
              passwordHelp={passwordHelp}
            />
            {policyFailed && (
              <Alert
                severity="error"
                sx={{ mt: 2 }}
                action={
                  <Button size="small" onClick={() => retryPolicy()}>
                    Retry
                  </Button>
                }
              >
                Unable to load password requirements. Retry before submitting.
              </Alert>
            )}
            {error && (
              <Alert
                severity="error"
                sx={{ mt: 2 }}
                action={
                  tenant && (
                    <Button
                      size="small"
                      disabled={isLoading}
                      onClick={() => requestNavigation(reloadLatest)}
                    >
                      Reload latest details
                    </Button>
                  )
                }
              >
                {error}
              </Alert>
            )}
          </FormBusyRegion>
        </Box>
        <Stack
          direction="row"
          justifyContent="flex-end"
          spacing={1}
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.75,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            flexShrink: 0,
          }}
        >
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            disabled={isLoading}
            onClick={close}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <SubmitButton
            type="button"
            loading={isLoading}
            disabled={!canSubmit || isLoading}
            onClick={() => formik.submitForm()}
          />
        </Stack>
      </Drawer>
      {confirmation}
    </>
  );
}
