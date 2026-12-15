import type { AdmissionFamilyCampaign } from 'src/redux/student/admissions/admission-family-notifications-api';

import { Iconify } from 'src/components/iconify';
import { Stack, Typography } from '@mui/material';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';

export function AdmissionFamilyNotificationConfirmation({
  title,
  recipient,
  campaign,
  status,
  action,
  busy,
  disabled,
  targetChanged,
  onClose,
  onConfirm,
}: {
  title: string;
  recipient?: string;
  campaign?: AdmissionFamilyCampaign | null;
  status?: string;
  action?: { label: string; icon: string; description?: string };
  busy: boolean;
  disabled: boolean;
  targetChanged: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open
      icon="info"
      title={title}
      onClose={onClose}
      disableCancel={busy}
      cancelText={action ? 'Cancel' : 'Close'}
      content={
        <Stack spacing={1} sx={{ overflowWrap: 'anywhere' }}>
          {targetChanged ? (
            <Typography variant="body2">
              Email details changed. Close this window and review the latest information.
            </Typography>
          ) : (
            <>
              {recipient && (
                <div>
                  <Typography variant="caption" color="text.secondary">
                    Saved Recipient
                  </Typography>
                  <Typography variant="body2">{recipient}</Typography>
                </div>
              )}
              {campaign && (
                <>
                  <Typography variant="body2">{status}</Typography>
                  {campaign.subject && (
                    <Typography variant="subtitle2">{campaign.subject}</Typography>
                  )}
                  {campaign.body && (
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {campaign.body}
                    </Typography>
                  )}
                  {!(recipient && campaign.subject && campaign.body) && (
                    <Typography variant="body2" color="text.secondary">
                      The saved email preview is unavailable.
                    </Typography>
                  )}
                  {!action && campaign.status === 'Draft' && campaign.requiresApproval && (
                    <Typography variant="body2">
                      This draft needs approval before it can be sent.
                    </Typography>
                  )}
                </>
              )}
              {action?.description && (
                <Typography variant="body2" color="text.secondary">
                  {action.description}
                </Typography>
              )}
            </>
          )}
        </Stack>
      }
      action={
        action && (
          <LoadingButton
            type="button"
            variant="contained"
            color="inherit"
            loading={busy}
            disabled={disabled}
            startIcon={<Iconify icon={action.icon} />}
            onClick={onConfirm}
          >
            {action.label}
          </LoadingButton>
        )
      }
    />
  );
}
