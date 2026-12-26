import { Button } from '@mui/material';
import { useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { type TestEmailStatus, useSendHrTestEmailMutation } from 'src/redux/hr/hr-delivery-api';

const outcomes: Record<TestEmailStatus, string> = {
  accepted: 'Provider accepted the test email. Check your inbox and spam folder.',
  rejected:
    'The provider rejected the test. Ask the mail administrator to check the school sender.',
  uncertain:
    'Test email unconfirmed. Check your inbox and the provider record before sending again.',
  rateLimited: 'Test email limit reached. Wait before sending another test.',
  emailUnverified: 'Verify the email address on your school login before sending a test.',
  unavailable: 'Ask your administrator to check the school email provider.',
  paused: 'Delivery is paused. Contact the platform administrator.',
  ineligible: 'Your account cannot receive test emails. Contact the school administrator.',
};

export function TestEmail({ owner, disabled }: { owner: string; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [send, request] = useSendHrTestEmailMutation();
  const sending = useRef(false);
  const submit = async () => {
    if (disabled || sending.current) return;
    sending.current = true;
    try {
      const result = await send({ owner, requestId: crypto.randomUUID() });
      const status = result.data?.status;
      if (status === 'accepted') {
        shikshaMitraToast.success({ message: outcomes.accepted });
      } else {
        shikshaMitraToast.error({ message: (status && outcomes[status]) || outcomes.uncertain });
      }
    } finally {
      sending.current = false;
      setOpen(false);
    }
  };

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        disabled={disabled}
        startIcon={<Iconify icon="mdi:email-fast-outline" width={18} />}
        onClick={() => setOpen(true)}
      >
        Send test email
      </Button>
      {open && (
        <ConfirmDialog
          open
          compactBody
          icon="info"
          title="Send Test Email?"
          content="Send one sample to the verified email address on your school login. No staff records or unsaved changes are included."
          action={
            <Button
              variant="contained"
              color="primary"
              loading={request.isLoading}
              disabled={disabled}
              onClick={submit}
            >
              Send to me
            </Button>
          }
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
