import type { CommunicationEmailReach } from 'src/redux/communication/communicationTypes';

import { Alert } from '@mui/material';

export default function EmailAudienceNotice({ reachable, missingEmail }: CommunicationEmailReach) {
  const recipients = reachable === 1 ? 'recipient' : 'recipients';
  const missing = missingEmail === 1 ? 'recipient has' : 'recipients have';
  return (
    <Alert severity={missingEmail > 0 || reachable === 0 ? 'warning' : 'info'}>
      Email can reach {reachable} {recipients}.
      {missingEmail > 0 && ` ${missingEmail} selected ${missing} no usable email address.`}
    </Alert>
  );
}
