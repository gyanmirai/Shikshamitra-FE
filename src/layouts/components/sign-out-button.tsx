import type { ButtonProps } from '@mui/material/Button';
import type { Theme, SxProps } from '@mui/material/styles';

import { LoadingButton } from '@mui/lab';
import { Stack, TextField, Typography } from '@mui/material';
import { toast } from 'sonner';
import { useDispatch } from 'react-redux';
import { useRef, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { clearUser } from 'src/redux/auth/authSlice';
import { signOut, getSession, useSession } from 'next-auth/react';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { sendPrivateRequest } from 'src/redux/user/authenticator';
import { useDisableWebPushMutation } from 'src/redux/communication/notification/web-push-api';
import { webPushOwner, removePushDevice, endWebPushSession } from 'src/hooks/notifications/web-push-device';

// ----------------------------------------------------------------------

type Props = ButtonProps & {
  sx?: SxProps<Theme>;
  onClose?: () => void;
  allDevices?: boolean;
};

type SessionWithProfile = { profile?: { tenantid?: string; sub?: string } } | null;

function sessionOwner(session: SessionWithProfile) {
  const profile = session?.profile;
  return profile?.sub ? `${profile.tenantid ?? ''}:${profile.sub}` : null;
}

export function SignOutButton({ onClose, allDevices = false, ...other }: Props) {
  const [loading, setLoading] = useState(false);
  const [confirmedOwner, setConfirmedOwner] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const pending = useRef(false);
  const dispatch = useDispatch();
  const { data } = useSession();
  const profile = (data as SessionWithProfile)?.profile;
  const owner = webPushOwner(profile?.tenantid, profile?.sub);
  const accountOwner = sessionOwner(data as SessionWithProfile);
  const latestOwner = useRef(accountOwner);
  const [disableWebPush] = useDisableWebPushMutation();

  useLayoutEffect(() => {
    latestOwner.current = accountOwner;
  }, [accountOwner]);

  useEffect(() => {
    if (confirmedOwner && confirmedOwner !== accountOwner) {
      setConfirmedOwner(null);
      setPassword('');
    }
  }, [confirmedOwner, accountOwner]);

  const handleLogout = useCallback(async () => {
    if (pending.current || (allDevices && !password)) return;
    pending.current = true;
    try {
      setLoading(true);
      if (allDevices) {
        setPassword('');
        if (!confirmedOwner || confirmedOwner !== accountOwner) {
          toast.error('Your sign-in changed. Reopen the account menu and try again.');
          return;
        }
        await sendPrivateRequest<void>(confirmedOwner, 'me/sessions/revoke-all', { password });
        const currentSession = sessionOwner(await getSession({ broadcast: false }) as SessionWithProfile);
        if ((latestOwner.current && latestOwner.current !== confirmedOwner) ||
            (currentSession && currentSession !== confirmedOwner)) {
          setConfirmedOwner(null);
          toast.error('Your previous account was signed out. Your current sign-in has changed.');
          return;
        }
        setConfirmedOwner(null);
      }
      const pushCleanup = owner
        ? removePushDevice(owner, allDevices ? undefined : (device) =>
            device.id ? disableWebPush({ owner, id: device.id }).unwrap() : Promise.resolve()
          ).catch(() => undefined).then(() => endWebPushSession(owner).catch(() => undefined))
        : Promise.resolve();
      if (!allDevices) await pushCleanup;
      clearCachedAuthSession();
      dispatch(clearUser());
      await signOut({
        // callbackUrl: `/login`,
        redirectTo: '/login',
      });
      await pushCleanup;
      onClose?.();
    } catch {
      toast.error(allDevices ? 'Could not verify your password or complete logout. Try again.' : 'Could not log out. Try again.');
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }, [accountOwner, allDevices, confirmedOwner, disableWebPush, dispatch, onClose, owner, password]);

  return (
    <>
      <LoadingButton
        loading={loading}
        fullWidth
        variant="soft"
        size="large"
        color="error"
        onClick={allDevices ? () => { setPassword(''); setConfirmedOwner(accountOwner); } : handleLogout}
        {...other}
        disabled={other.disabled || (allDevices && !accountOwner)}
      >
        {allDevices ? 'Logout all devices' : 'Logout'}
      </LoadingButton>
      {allDevices && (
        <ConfirmDialog
          open={confirmedOwner !== null && confirmedOwner === accountOwner}
          title="Logout All Devices?"
          content={
            <Stack spacing={2}>
              <Typography variant="body2">
                Every active session for this account will end. Sign in again to continue on any device.
              </Typography>
              <TextField
                fullWidth
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading || confirmedOwner !== accountOwner}
              />
            </Stack>
          }
          icon="warning"
          onClose={() => { setConfirmedOwner(null); setPassword(''); }}
          disableCancel={loading}
          action={
            <LoadingButton loading={loading} disabled={!password || confirmedOwner !== accountOwner} color="error" variant="contained" onClick={handleLogout}>
              Logout all devices
            </LoadingButton>
          }
        />
      )}
    </>
  );
}
