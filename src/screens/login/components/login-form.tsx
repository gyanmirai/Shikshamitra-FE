import { useState } from 'react';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { SESSION_EXPIRED_MESSAGE } from 'src/redux/auth/session-recovery';

import { AuthCard } from './auth-card';
import { LoginHelp } from './login-help';
import { OwnerRecovery } from './owner-recovery';
import { LoginCredentials } from './login-credentials';
import { AuthSubmitButton } from './auth-submit-button';

import type { useLoginForm } from '../hooks/use-login-form';

type Props = {
  form: ReturnType<typeof useLoginForm>;
  onPasswordFocusChange?: (focused: boolean) => void;
};

export function LoginForm({ form, onPasswordFocusChange }: Props) {
  const [assisted, setAssisted] = useState(false);
  const { method, code, setCode, changeMethod } = form;
  const recovery = method === 'recovery';
  const { formik, tenantInactive, sessionExpired, errorMessage, handleSchoolCodeChange } = form;

  if (assisted) {
    return <OwnerRecovery initialSchool={formik.values.organization} onClose={() => setAssisted(false)} />;
  }

  return (
    <Box sx={{ width: 1, maxWidth: 440, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <AuthCard
        headingId="login-heading"
        title={method ? 'Verify your sign-in' : 'Enter your workspace'}
        description={
          !method
            ? 'Sign in to continue to your school workspace.'
            : recovery
              ? 'Enter an unused recovery code saved when you set up two-step verification.'
              : 'Enter the six-digit code from your authenticator app.'
        }
      >
        <Box
          component="form"
          noValidate
          onSubmit={formik.handleSubmit}
          onPointerDownCapture={(event) =>
            onPasswordFocusChange?.(
              event.target instanceof Element &&
                Boolean(event.target.closest('[data-login-password]'))
            )
          }
          onFocusCapture={(event) =>
            onPasswordFocusChange?.(Boolean(event.target.closest('[data-login-password]')))
          }
          onBlurCapture={(event) => {
            if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) {
              onPasswordFocusChange?.(false);
            }
          }}
          aria-busy={formik.isSubmitting}
        >
          <Stack spacing={2}>
            {tenantInactive && (
              <Alert severity="warning">
                This school is inactive. Contact the platform administrator.
              </Alert>
            )}
            {sessionExpired && !tenantInactive && <Alert severity="warning">{SESSION_EXPIRED_MESSAGE}</Alert>}
            {errorMessage && <Alert severity="error">{errorMessage}</Alert>}
            {method ? (
              <TextField
                key={method}
                label={recovery ? 'Recovery code' : 'Authenticator code'}
                type={recovery ? 'password' : 'text'}
                autoComplete={recovery ? 'off' : 'one-time-code'}
                slotProps={{ htmlInput: { inputMode: recovery ? 'text' : 'numeric', maxLength: recovery ? 128 : 6 } }}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                disabled={formik.isSubmitting}
                required
                fullWidth
                autoFocus
              />
            ) : (
              <>
                <LoginCredentials formik={formik} handleSchoolCodeChange={handleSchoolCodeChange} />
                <Link
                  component={RouterLink}
                  href="/forgot-password"
                  underline="hover"
                  aria-disabled={formik.isSubmitting || undefined}
                  tabIndex={formik.isSubmitting ? -1 : undefined}
                  sx={(theme) => ({
                    alignSelf: 'flex-end',
                    color: 'primary.dark',
                    fontSize: '0.8125rem',
                    minHeight: 44,
                    display: 'inline-flex',
                    alignItems: 'center',
                    pointerEvents: formik.isSubmitting ? 'none' : 'auto',
                    ...theme.applyStyles('dark', { color: 'primary.light' }),
                    '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: 2 },
                  })}
                >
                  Forgot password?
                </Link>
              </>
            )}
            <AuthSubmitButton
              loading={formik.isSubmitting}
              disabled={formik.isSubmitting}
              endIcon={!formik.isSubmitting && <Iconify icon="mdi:arrow-right" width={18} />}
            >
              {formik.isSubmitting ? 'Signing in...' : method ? 'Verify and sign in' : 'Sign in'}
            </AuthSubmitButton>
            <Button
              type="button"
              disabled={formik.isSubmitting}
              onClick={() => {
                changeMethod();
                setAssisted(true);
              }}
            >
              Lost your authenticator and recovery codes?
            </Button>
            {method && (
              <Stack>
                <Button
                  type="button"
                  disabled={formik.isSubmitting}
                  onClick={() => changeMethod(recovery ? 'authenticator' : 'recovery')}
                >
                  {recovery ? 'Use an authenticator code' : 'Use a recovery code'}
                </Button>
                <Button type="button" disabled={formik.isSubmitting} onClick={() => changeMethod()}>
                  Back to sign in
                </Button>
              </Stack>
            )}
          </Stack>
        </Box>
      </AuthCard>
      <LoginHelp disabled={formik.isSubmitting} />
    </Box>
  );
}
