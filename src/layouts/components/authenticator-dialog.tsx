import { signOut, useSession } from 'next-auth/react';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { useRef, useState } from 'react';
import { LoadingButton } from 'src/components/loading-button';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { submitAuthenticator, type AuthenticatorSetup } from 'src/redux/user/authenticator';
import { Box, Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';

type Props = { onClose: () => void; requiredForAccess?: boolean };

export function AuthenticatorDialog({ onClose, requiredForAccess }: Props) {
  const { data } = useSession();
  const profile = (data as { profile?: { sub?: string; tenantid?: string } } | null)?.profile;
  const owner = profile?.sub ? `${profile.tenantid ?? ''}:${profile.sub}` : '';
  return <Enrollment key={owner} owner={owner} onClose={onClose} requiredForAccess={requiredForAccess} />;
}

function Enrollment({ owner, onClose, requiredForAccess }: Props & { owner: string }) {
  const [setup, setSetup] = useState<AuthenticatorSetup>();
  const [codes, setCodes] = useState<string[]>([]);
  const [replacing, setReplacing] = useState(false);
  const [recovery, setRecovery] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const submit = async () => {
    if (pending.current || enabled || !owner) return;
    if (!value || (setup && !/^\d{6}$/.test(value))) {
      setError(setup ? 'Enter the six-digit code.' : 'Enter your current password.');
      return;
    }
    if (replacing && !setup && !recovery.trim()) {
      setError('Enter an unused recovery code.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    setValue('');
    setRecovery('');
    try {
      if (!setup) {
        const result = await submitAuthenticator(owner, {
          step: 'begin', password: value, recoveryCode: replacing ? recovery.trim() : undefined,
        });
        if (result.alreadyEnabled) setEnabled(true);
        else if (result.setupKey && result.ticket) {
          setSetup({ setupKey: result.setupKey, ticket: result.ticket });
        } else setError(replacing ? 'Check your password and recovery code.' : 'Check your password and try again.');
      } else {
        const result = await submitAuthenticator(owner, { step: 'confirm', ticket: setup.ticket, code: value });
        if (result.recoveryCodes?.length) {
          setSetup(undefined);
          setCodes(result.recoveryCodes);
          setEnabled(true);
        } else setError('Check the code. If setup has expired, close this window and start again.');
      }
    } catch {
      setError('Unable to verify your account. Close this window and try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const showingCodes = codes.length > 0;
  const finish = () => {
    if (showingCodes && !requiredForAccess) {
      clearCachedAuthSession();
      signOut({ callbackUrl: '/login' });
    }
    onClose();
  };
  return (
    <CustomDialog
      open
      title="Two-step verification"
      handleClose={() => { if (!busy && !showingCodes) onClose(); }}
      disableClose={busy || showingCodes}
      maxWidth="sm"
      guardUnsavedChanges={false}
      formProps={{ noValidate: true, onSubmit: (event) => { event.preventDefault(); submit(); } }}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          {requiredForAccess && !enabled && (
            <Alert severity="info">
              This account requires two-step verification. Set up an authenticator app to continue.
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {enabled ? (
            <>
              <Alert severity="success">Two-step verification is on.</Alert>
              {showingCodes && (
                <>
                  <Typography variant="body2">
                    {replacing && 'Your old authenticator and recovery codes have expired. '}
                    Save these codes in a private password manager before closing. Each code works once.
                    You will not see this list again. Sign in again after saving your codes.
                  </Typography>
                  <Box component="ul" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1, p: 0, listStyle: 'none', fontFamily: 'monospace' }}>
                    {codes.map((code) => <li key={code}>{code}</li>)}
                  </Box>
                </>
              )}
            </>
          ) : (
            <>
              {setup ? (
                <>
                  <Typography variant="body2">
                    In your authenticator app, add a time-based account for ShikshaMitra.
                    Enter this private setup key, then verify the code within 10 minutes.
                  </Typography>
                  <Box component="code" sx={{ overflowWrap: 'anywhere', userSelect: 'all' }}>{setup.setupKey}</Box>
                </>
              ) : replacing ? (
                <Alert severity="warning">
                  Continuing uses one recovery code, even if you cancel later. Your current app stays
                  active until you verify the new one. Then all old codes expire and you must sign in again.
                </Alert>
              ) : (
                <Typography variant="body2">
                  Use an authenticator app to get a six-digit code each time you sign in.
                  Confirm your password to start.
                </Typography>
              )}
              <TextField
                key={setup ? 'code' : 'password'}
                label={setup ? 'Authenticator code' : 'Current password'}
                autoComplete={setup ? 'one-time-code' : 'current-password'}
                type={setup ? 'text' : 'password'}
                slotProps={{ htmlInput: setup ? { inputMode: 'numeric', maxLength: 6 } : {} }}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                fullWidth
                required
                disabled={busy}
              />
              {replacing && !setup && (
                <TextField
                  label="Unused recovery code"
                  type="password"
                  autoComplete="off"
                  value={recovery}
                  onChange={(event) => setRecovery(event.target.value)}
                  fullWidth
                  required
                  disabled={busy}
                />
              )}
            </>
          )}
          {!requiredForAccess && !setup && !showingCodes && !replacing && (
            <Button type="button" disabled={busy} onClick={() => {
              setReplacing(true);
              setEnabled(false);
              setValue('');
              setError('');
            }}>
              Replace authenticator
            </Button>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        {enabled ? (
          <Button variant="contained" onClick={finish} type="button">
            {showingCodes ? 'I saved my codes' : 'Done'}
          </Button>
        ) : (
          <>
            <Button disabled={busy} type="button" onClick={onClose}>
              {requiredForAccess ? 'Sign out' : 'Cancel'}
            </Button>
            <LoadingButton type="submit" disabled={busy || !owner} loading={busy} variant="contained">
              {setup ? (replacing ? 'Confirm replacement' : 'Enable verification') : 'Continue'}
            </LoadingButton>
          </>
        )}
      </DialogActions>
    </CustomDialog>
  );
}
