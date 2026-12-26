import type { FormEvent } from 'react';

import { useRef, useState, useEffect } from 'react';
import { signIn, getSession } from 'next-auth/react';
import { LoadingButton } from 'src/components/loading-button';
import { getLoginErrorMessage } from 'src/constants/auth-errors';
import { StudentFeedback } from 'src/components/student-feedback';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Stack,
  Radio,
  Button,
  Skeleton,
  TextField,
  Typography,
  RadioGroup,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { TurnstileChallenge } from './turnstile-challenge';
import {
  type PublicInquiryReceipt,
  readPublicInquirySubmission,
} from './public-inquiry-submission';

type VerifiedChild = { studentId: string; studentName: string; relationship: 'father' | 'mother' };

export type SiblingReview = {
  admissionOfferingId: string;
  guardianPhone: string;
  guardianEmail?: string | null;
  parentRelationship?: string | null;
  captchaRequired: boolean;
  captchaSiteKey?: string | null;
  submit: (
    studentId: string,
    accessToken: string,
    captchaToken: string | null
  ) => Promise<Response>;
};

const sessionMessage = 'Sign in with your parent account for this school to link a sibling.';
const retryMessage = 'We could not check your family details. Please try again.';
const submitMessage = 'We could not send the inquiry. Please try again.';

async function getParentAccessToken() {
  const session = (await getSession({ broadcast: false })) as { accessToken?: string } | null;
  return session?.accessToken;
}

export function VerifiedSiblingDialog({
  inquiryUrl,
  review,
  onClose,
  onSubmitted,
}: {
  inquiryUrl: string;
  review: SiblingReview;
  onClose: () => void;
  onSubmitted: (receipt: PublicInquiryReceipt) => void;
}) {
  const [step, setStep] = useState<'checking' | 'signIn' | 'retry' | 'children'>('checking');
  const [attempt, setAttempt] = useState(0);
  const [children, setChildren] = useState<VerifiedChild[]>([]);
  const [studentId, setStudentId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const action = useRef(false);

  const { admissionOfferingId, guardianPhone, guardianEmail, parentRelationship } = review;
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function checkParent() {
      try {
        const accessToken = await getParentAccessToken();
        if (!active) return;
        if (!accessToken) {
          setStep('signIn');
          return;
        }
        const response = await fetch(`${inquiryUrl}/verified-parent-context`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            admissionOfferingId,
            guardianPhone,
            guardianEmail,
            parentRelationship,
          }),
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!active) return;
        if (response.status === 401 || response.status === 403) {
          setMessage(sessionMessage);
          setStep('signIn');
          return;
        }
        if (!response.ok) throw new Error(retryMessage);
        const result = (await response.json()) as { children: VerifiedChild[] };
        if (!active) return;
        setChildren(result.children);
        setStudentId(result.children.length === 1 ? result.children[0].studentId : '');
        setStep('children');
      } catch {
        if (active) {
          setMessage(retryMessage);
          setStep('retry');
        }
      }
    }
    checkParent();
    return () => {
      active = false;
      controller.abort();
    };
  }, [admissionOfferingId, attempt, guardianEmail, guardianPhone, inquiryUrl, parentRelationship]);

  const checkAgain = () => {
    setStep('checking');
    setMessage('');
    setChildren([]);
    setStudentId('');
    setAttempt((previous) => previous + 1);
  };

  const handleSignIn = async (event: FormEvent) => {
    event.preventDefault();
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setMessage('');
    const data = new FormData(event.currentTarget as HTMLFormElement);
    try {
      const result = await signIn('credentials', {
        organizationName: String(data.get('organization')).trim(),
        email: String(data.get('email')).trim(),
        password: String(data.get('password')),
        redirect: false,
      });
      if (result?.ok && !result.error) checkAgain();
      else setMessage(getLoginErrorMessage(result?.code));
    } catch {
      setMessage('Unable to sign in. Please try again.');
    } finally {
      action.current = false;
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!studentId || action.current || (review.captchaRequired && !captchaToken)) return;
    action.current = true;
    setBusy(true);
    setMessage('');
    try {
      const accessToken = await getParentAccessToken();
      if (!accessToken) {
        checkAgain();
        return;
      }
      const response = await review.submit(studentId, accessToken, captchaToken);
      if (response.status === 401 || response.status === 403) {
        checkAgain();
        setMessage('Please review your sibling selection and try again.');
      } else onSubmitted(await readPublicInquirySubmission(response, submitMessage));
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : submitMessage);
    } finally {
      if (review.captchaRequired) {
        setCaptchaToken(null);
        setCaptchaReset((value) => value + 1);
      }
      action.current = false;
      setBusy(false);
    }
  };

  return (
    <CustomDialog
      open
      title="Link a sibling"
      handleClose={onClose}
      guardUnsavedChanges={false}
      disableClose={busy}
      hasForm={step === 'signIn'}
      formProps={{ onSubmit: handleSignIn }}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          {step === 'checking' && (
            <Stack
              role="status"
              aria-label="Checking parent account"
              aria-busy
              sx={skeletonReducedMotionSx}
            >
              <Skeleton variant="text" width="65%" />
              <Skeleton variant="rounded" height={40} />
            </Stack>
          )}
          {step === 'signIn' && (
            <>
              {!message && <Typography variant="body2">{sessionMessage}</Typography>}
              <TextField
                name="organization"
                label="School code"
                required
                size="small"
                disabled={busy}
              />
              <TextField
                name="email"
                label="Email or username"
                autoComplete="username"
                required
                size="small"
                disabled={busy}
              />
              <TextField
                name="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                size="small"
                disabled={busy}
              />
            </>
          )}
          {step === 'children' &&
            (children.length ? (
              <RadioGroup
                aria-label="Sibling already at the school"
                value={studentId}
                onChange={(_, value) => setStudentId(value)}
              >
                {children.map((child) => (
                  <FormControlLabel
                    key={child.studentId}
                    value={child.studentId}
                    control={<Radio size="small" />}
                    label={child.studentName}
                    disabled={busy}
                  />
                ))}
              </RadioGroup>
            ) : (
              <Typography variant="body2">
                No children on this account match the parent contact details you entered. Check the
                details or send the inquiry without linking a sibling.
              </Typography>
            ))}
          {step === 'children' && children.length > 0 && review.captchaRequired && (
            <TurnstileChallenge
              siteKey={review.captchaSiteKey}
              resetKey={captchaReset}
              onTokenChange={setCaptchaToken}
            />
          )}
          {message && (
            <StudentFeedback notificationKey="STU-0682" presentation="persistent" severity="error">
              {message}
            </StudentFeedback>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions disableSpacing sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button type="button" variant="outlined" size="small" onClick={onClose} disabled={busy}>
          Back to form
        </Button>
        {step === 'retry' && (
          <Button type="button" variant="contained" size="small" onClick={checkAgain}>
            Retry
          </Button>
        )}
        {step === 'signIn' && (
          <LoadingButton type="submit" variant="contained" size="small" loading={busy}>
            Sign in
          </LoadingButton>
        )}
        {step === 'children' && children.length > 0 && (
          <LoadingButton
            type="button"
            variant="contained"
            size="small"
            loading={busy}
            disabled={!studentId || (review.captchaRequired && !captchaToken)}
            onClick={confirm}
          >
            Add as sibling
          </LoadingButton>
        )}
      </DialogActions>
    </CustomDialog>
  );
}
