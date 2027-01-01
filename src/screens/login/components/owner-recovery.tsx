import type { AuthenticatorSetup } from 'src/redux/user/authenticator';

import { useRef, useState } from 'react';
import { Box, Alert, Stack, Button, TextField, Typography } from '@mui/material';

import { AuthCard } from './auth-card';
import { AuthSubmitButton } from './auth-submit-button';

type Props = { initialSchool: string; onClose: () => void };

export function OwnerRecovery({ initialSchool, onClose }: Props) {
  const [school, setSchool] = useState(initialSchool);
  const [ticket, setTicket] = useState('');
  const [value, setValue] = useState('');
  const [setup, setSetup] = useState<AuthenticatorSetup>();
  const [codes, setCodes] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const done = codes.length > 0;

  const submit = async () => {
    if (pending.current || done) return;
    if (setup ? !/^\d{6}$/.test(value) : !ticket.trim() || !value) {
      setError(
        setup ? 'Enter the six-digit code.' : 'Enter your email ticket and current password.'
      );
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    setValue('');
    try {
      const step = setup ? 'confirm' : 'begin';
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/security/assisted-recovery/${step}`,
        {
          method: 'POST',
          credentials: 'omit',
          redirect: 'error',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            ...(school.trim() ? { __tenant: school.trim() } : {}),
          },
          body: JSON.stringify(
            setup
              ? { ticket: setup.ticket, code: value }
              : { ticket: ticket.trim(), password: value }
          ),
        }
      );
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!setup) {
        if (
          typeof result.setupKey !== 'string' ||
          !result.setupKey ||
          typeof result.ticket !== 'string' ||
          !result.ticket
        ) {
          setError(
            'Check the school code, password and email ticket. If the ticket expired, contact your administrator.'
          );
          return;
        }
        setTicket('');
        setSetup({ setupKey: result.setupKey, ticket: result.ticket });
      } else if (
        Array.isArray(result.recoveryCodes) &&
        result.recoveryCodes.length === 10 &&
        result.recoveryCodes.every((item: unknown) => typeof item === 'string' && item.length > 0)
      ) {
        setSetup(undefined);
        setCodes(result.recoveryCodes);
      } else {
        setError('Check your authenticator code. Contact your administrator if setup expired.');
      }
    } catch {
      setError('Unable to verify recovery. Contact your administrator before starting a new case.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <AuthCard
      headingId="recovery-heading"
      title={done ? 'Save your recovery codes' : 'Replace your authenticator'}
      description={
        done
          ? 'Save these single-use codes in a private password manager. You will only see them once.'
          : setup
            ? 'Enter this private key in your authenticator app as a time-based account. Verify it within 10 minutes.'
            : 'If you lost your device and backup codes, contact your administrator. After approval, use the ticket emailed to you within 15 minutes.'
      }
    >
      <Stack
        spacing={2}
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        noValidate
      >
        {error && <Alert severity="error">{error}</Alert>}
        {done ? (
          <>
            <Box
              component="ul"
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 1,
                p: 0,
                listStyle: 'none',
                fontFamily: 'monospace',
                overflowWrap: 'anywhere',
              }}
            >
              {codes.map((code) => (
                <li key={code}>{code}</li>
              ))}
            </Box>
            <Alert severity="success">
              Your authenticator is ready. Contact your administrator to reactivate your account
              before signing in.
            </Alert>
          </>
        ) : (
          <>
            {setup ? (
              <Typography
                component="code"
                sx={{ overflowWrap: 'anywhere', userSelect: 'all', fontFamily: 'monospace' }}
              >
                {setup.setupKey}
              </Typography>
            ) : (
              <>
                <TextField
                  label="School code"
                  value={school}
                  disabled={busy}
                  onChange={(event) => setSchool(event.target.value)}
                />
                <TextField
                  label="Email ticket"
                  required
                  type="password"
                  autoComplete="off"
                  value={ticket}
                  disabled={busy}
                  onChange={(event) => setTicket(event.target.value)}
                />
              </>
            )}
            <TextField
              key={setup ? 'code' : 'password'}
              required
              label={setup ? 'Authenticator code' : 'Current password'}
              type={setup ? 'text' : 'password'}
              autoComplete={setup ? 'one-time-code' : 'current-password'}
              slotProps={{ htmlInput: setup ? { inputMode: 'numeric', maxLength: 6 } : {} }}
              disabled={busy}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
            <AuthSubmitButton disabled={busy} loading={busy}>
              {setup ? 'Verify authenticator' : 'Continue recovery'}
            </AuthSubmitButton>
          </>
        )}
        <Button type="button" disabled={busy} onClick={onClose}>
          {done ? 'I saved my codes' : 'Back to sign in'}
        </Button>
      </Stack>
    </AuthCard>
  );
}
