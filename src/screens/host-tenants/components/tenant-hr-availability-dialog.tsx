import type { HostTenant } from 'src/redux/host-tenants/types';

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import { LoadingButton } from '@mui/lab';
import Button from '@mui/material/Button';
import { Label } from 'src/components/label';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import {
  useGetHostTenantHrAvailabilityQuery,
  useUpdateHostTenantHrAvailabilityMutation,
} from 'src/redux/host-tenants/host-tenant-api';

import { tenantError } from '../services/tenant-form';
import { tenantTouchStyles } from '../services/tenant-accessibility';

export default function TenantHrAvailabilityDialog({
  tenant,
  canUpdate,
  onClose,
}: {
  tenant: HostTenant;
  canUpdate: boolean;
  onClose: () => void;
}) {
  const query = useGetHostTenantHrAvailabilityQuery(tenant.id, { refetchOnMountOrArgChange: true });
  const [update, { isLoading: saving }] = useUpdateHostTenantHrAvailabilityMutation();
  const [reason, setReason] = useState('');
  const [requiresReload, setRequiresReload] = useState(false);
  const state = query.isError ? undefined : query.currentData;
  const busy = query.isFetching || saving;
  const action = state?.isAvailable ? 'Pause attendance and leave writes' : 'Resume attendance and leave writes';

  const submit = async () => {
    if (!canUpdate || !state || busy || requiresReload || !reason.trim()) return;
    try {
      const saved = await update({
        id: tenant.id,
        input: {
          isAvailable: !state.isAvailable,
          expectedRevision: state.revision,
          reason: reason.trim(),
        },
      }).unwrap();
      shikshaMitraToast.success({
        message: saved.isAvailable ? 'Attendance and leave writes resumed' : 'Attendance and leave writes paused',
      });
      onClose();
    } catch (error) {
      if (typeof error === 'object' && error && 'status' in error && error.status === 409)
        setRequiresReload(true);
      shikshaMitraToast.error({ message: tenantError(error) });
    }
  };

  const reload = async () => {
    try {
      await query.refetch().unwrap();
      setRequiresReload(false);
    } catch (error) {
      shikshaMitraToast.error({ message: tenantError(error) });
    }
  };

  return (
    <ConfirmDialog
      open
      title="HR Availability"
      icon={state?.isAvailable && canUpdate ? 'warning' : 'info'}
      sx={tenantTouchStyles}
      onClose={onClose}
      bodyBusy={busy}
      cancelText={canUpdate && state ? 'Cancel' : 'Close'}
      content={
        <Stack gap={2}>
          <Typography variant="subtitle2">{tenant.instituteName || tenant.name}</Typography>
          {state && (
            <>
              <Stack direction="row" spacing={1} alignItems="center">
                <Label color={state.isAvailable ? 'success' : 'warning'}>
                  {state.isAvailable ? 'Available' : 'Paused'}
                </Label>
                <Typography variant="body2" color="text.secondary">
                  {state.source === 'productDefault' ? 'Product default' : 'School override'}
                </Typography>
              </Stack>
              <Typography variant="body2">
                This setting controls attendance and employee leave writes. Setup, record access, Academic and payroll remain available under existing permissions.
              </Typography>
              {canUpdate && (
                <TextField
                  required
                  multiline
                  minRows={2}
                  size="small"
                  label="Reason"
                  value={reason}
                  disabled={busy}
                  onChange={(event) => setReason(event.target.value)}
                  slotProps={{ htmlInput: { maxLength: 1024 } }}
                />
              )}
            </>
          )}
          {(query.isError || requiresReload) && (
            <Alert severity="warning" action={<Button onClick={reload} disabled={busy}>Reload</Button>}>
              {requiresReload ? 'Availability changed. Reload it before saving.' : 'Unable to load HR availability.'}
            </Alert>
          )}
        </Stack>
      }
      action={canUpdate && state && (
        <LoadingButton
          loading={saving}
          variant="contained"
          color={state.isAvailable ? 'warning' : 'primary'}
          disabled={busy || requiresReload || !reason.trim()}
          onClick={submit}
        >
          {action}
        </LoadingButton>
      )}
    />
  );
}
