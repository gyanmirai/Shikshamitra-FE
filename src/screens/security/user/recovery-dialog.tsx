import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useRef, useState } from 'react';
import { LoadingButton } from 'src/components/loading-button';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { decideRecovery, requestRecovery } from 'src/redux/user/authenticator';
import {
  Box,
  Alert,
  Radio,
  Stack,
  Button,
  Checkbox,
  TextField,
  Typography,
  RadioGroup,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { getUserAccountLabel } from './user-record';

import type { UserRecord } from './user-record';

type Props = { onClose: () => void } & (
  | { platform: true; user?: never }
  | { platform?: false; user: UserRecord }
);
type Action = 'request' | 'approve' | 'deny';
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export default function RecoveryDialog({ user, platform, onClose }: Props) {
  const actor = useSelector((state: RootState) => state.auth.user);
  const session = actor?.sub ? `${actor.tenantid ?? ''}:${actor.sub}` : '';
  const [owner] = useState(session);
  const [action, setAction] = useState<Action>('request');
  const [caseId, setCaseId] = useState('');
  const [target, setTarget] = useState('');
  const [ticket, setTicket] = useState('');
  const [code, setCode] = useState('');
  const [verified, setVerified] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const wrongWorkspace = platform ? Boolean(actor?.tenantid) : !actor?.tenantid;
  const changed = !owner || owner !== session || wrongWorkspace;
  const requesting = action === 'request';

  const submit = async () => {
    if (pending.current || changed || result) return;
    const userId = platform ? target.trim() : user.id;
    if (platform && (!uuid.test(userId) || userId.toLowerCase() === actor.sub.toLowerCase())) {
      setError('Enter the UUID of a different platform account from the verified case.');
      return;
    }
    if (!uuid.test(caseId.trim())) {
      setError('Enter the case UUID from the restricted case record.');
      return;
    }
    if (!requesting && !ticket.trim()) {
      setError('Enter the review ticket from the requesting administrator.');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the six-digit code from your own authenticator.');
      return;
    }
    if (!verified && action !== 'deny') {
      setError('Confirm the identity check and suspension before continuing.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    setCode('');
    const body = { userId, caseId: caseId.trim(), twoFactorCode: code };
    try {
      if (requesting) {
        const response = await requestRecovery(owner, body);
        if (!response.ticket || typeof response.ticket !== 'string') throw new Error();
        setResult(response.ticket);
      } else {
        const accepted = await decideRecovery(owner, {
          ...body,
          ticket: ticket.trim(),
          approve: action === 'approve',
        });
        if (accepted !== true) throw new Error();
        setTicket('');
        setResult(
          action === 'approve'
            ? 'The recovery ticket was sent to the confirmed email address.'
            : 'Recovery was denied.'
        );
      }
    } catch {
      setError(
        'Recovery could not be confirmed. Check the account, case, your code and the security log before retrying.'
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <CustomDialog
      open
      title={platform ? 'Platform authenticator recovery' : 'Authenticator recovery'}
      maxWidth="sm"
      handleClose={() => {
        if (!busy) onClose();
      }}
      disableClose={busy}
      guardUnsavedChanges={false}
      formProps={{
        noValidate: true,
        onSubmit: (event) => {
          event.preventDefault();
          submit();
        },
      }}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          <Typography variant="subtitle1">
            {platform ? 'Platform accounts only' : getUserAccountLabel(user)}
          </Typography>
          {changed ? (
            <Alert severity="warning">
              Your session changed. Close this window and reopen the account.
            </Alert>
          ) : result ? (
            requesting ? (
              <>
                <Alert severity="success">
                  Send this review ticket to a different administrator through the approved private
                  channel within 20 minutes.
                </Alert>
                <Typography variant="body2">Case {caseId}</Typography>
                <Box
                  component="code"
                  sx={{
                    overflowWrap: 'anywhere',
                    userSelect: 'all',
                    maxHeight: 180,
                    overflow: 'auto',
                  }}
                >
                  {result}
                </Box>
              </>
            ) : (
              <Alert severity="success">{result} The account remains suspended.</Alert>
            )
          ) : (
            <>
              {error && <Alert severity="error">{error}</Alert>}
              <RadioGroup
                row
                aria-label="Recovery action"
                value={action}
                onChange={(event) => {
                  setAction(event.target.value as Action);
                  setVerified(false);
                  setError('');
                  setCode('');
                  setTicket('');
                }}
              >
                <FormControlLabel
                  value="request"
                  control={<Radio />}
                  label="Request review"
                  disabled={busy}
                />
                <FormControlLabel
                  value="approve"
                  control={<Radio />}
                  label="Approve"
                  disabled={busy}
                />
                <FormControlLabel value="deny" control={<Radio />} label="Deny" disabled={busy} />
              </RadioGroup>
              <Alert severity={action === 'approve' ? 'warning' : 'info'}>
                {requesting
                  ? 'Suspend the login first. A new request revokes sessions and invalidates earlier tickets.'
                  : action === 'approve'
                    ? 'Approval invalidates the old authenticator and backup codes immediately. Only the owner receives the setup ticket.'
                    : 'Denial invalidates this review ticket. The login stays suspended.'}
              </Alert>
              {platform && (
                <TextField
                  label="Platform account UUID"
                  helperText="Use the suspended account ID from the verified case."
                  required
                  autoComplete="off"
                  value={target}
                  disabled={busy}
                  onChange={(event) => {
                    setTarget(event.target.value);
                    setVerified(false);
                    setTicket('');
                    setCode('');
                  }}
                />
              )}
              <TextField
                label="Case UUID"
                required
                autoComplete="off"
                value={caseId}
                disabled={busy}
                onChange={(event) => {
                  setCaseId(event.target.value);
                  setVerified(false);
                }}
              />
              {!requesting && (
                <TextField
                  label="Review ticket"
                  type="password"
                  autoComplete="off"
                  required
                  value={ticket}
                  disabled={busy}
                  onChange={(event) => {
                    setTicket(event.target.value);
                    setVerified(false);
                  }}
                />
              )}
              <TextField
                label="Your authenticator code"
                required
                autoComplete="one-time-code"
                value={code}
                disabled={busy}
                slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6 } }}
                onChange={(event) => setCode(event.target.value)}
              />
              {action !== 'deny' && (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={verified}
                      disabled={busy}
                      onChange={(_, checked) => setVerified(checked)}
                    />
                  }
                  label={platform
                    ? 'I independently verified the platform account ID, owner and login suspension.'
                    : 'I independently verified the owner, school and login suspension for this case.'}
                />
              )}
            </>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button type="button" disabled={busy} onClick={onClose}>
          {changed || result ? 'Close' : 'Cancel'}
        </Button>
        {!changed && !result && (
          <LoadingButton type="submit" variant="contained" loading={busy} disabled={busy}>
            {requesting
              ? 'Create review ticket'
              : action === 'approve'
                ? 'Approve recovery'
                : 'Deny recovery'}
          </LoadingButton>
        )}
      </DialogActions>
    </CustomDialog>
  );
}
