'use client';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { useId, useRef, useState, useEffect } from 'react';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { Stack, Button, TextField, Typography } from '@mui/material';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { useSetStudentOnboardingIdentifierLockMutation } from 'src/redux/student/onboarding/student-onboarding-api';

import { getOnboardingErrorMessage } from './student-onboarding-messages';

export default function StudentIdentifierLockControls({
  academicYearId,
  divisionId,
  identifierType,
  isLocked,
  canLock,
  canUnlock,
  disabled = false,
  onInteractionChange,
}: {
  academicYearId?: string;
  divisionId?: string;
  identifierType: 'gr' | 'roll';
  isLocked?: boolean;
  canLock: boolean;
  canUnlock: boolean;
  disabled?: boolean;
  onInteractionChange?: (active: boolean) => void;
}) {
  const [action, setAction] = useState<'lock' | 'unlock' | null>(null);
  const [save, saving] = useSetStudentOnboardingIdentifierLockMutation();
  const savingRef = useRef(false);
  const titleId = useId();
  const scopeId = `${titleId}-scope`;
  useEffect(() => {
    onInteractionChange?.(Boolean(action));
    return () => onInteractionChange?.(false);
  }, [action, onInteractionChange]);
  const label = identifierType === 'gr' ? 'GR numbers' : 'Roll numbers';
  const form = useFormik({
    initialValues: { reason: '' },
    validationSchema: Yup.object({
      reason:
        action === 'unlock'
          ? Yup.string()
              .trim()
              .required('Unlock reason is required.')
              .max(1000, 'Keep the reason within 1000 characters.')
          : Yup.string().max(1000, 'Keep the reason within 1000 characters.'),
    }),
    onSubmit: async (values) => {
      if (
        !academicYearId ||
        !divisionId ||
        !action ||
        saving.isLoading ||
        savingRef.current ||
        (action === 'lock' ? !canLock : !canUnlock)
      )
        return;
      savingRef.current = true;
      try {
        await save({
          academicYearId,
          divisionId,
          identifierType,
          isLocked: action === 'lock',
          reason: values.reason.trim() || undefined,
        }).unwrap();
        shikshaMitraToast.success({
          message: `${label} ${action === 'lock' ? 'locked' : 'unlocked'} for this division.`,
        });
        setAction(null);
        form.resetForm();
      } catch (error) {
        form.setStatus(
          getOnboardingErrorMessage(
            error,
            'Could not change the number lock. Refresh and try again.'
          )
        );
      } finally {
        savingRef.current = false;
      }
    },
  });
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    guardContextChanges: true,
    renderConfirmation: renderUnsavedConfirmation,
    blockNavigation: saving.isLoading,
  });
  const close = () => {
    if (!savingRef.current)
      requestNavigation(() => {
        setAction(null);
        form.resetForm();
      });
  };
  const nextAction = isLocked ? 'unlock' : 'lock';
  const nextIcon = isLocked ? 'mdi:lock-open-outline' : 'mdi:lock-outline';
  const unlocking = action === 'unlock';
  const actionLabel = unlocking ? 'Unlock' : 'Lock';
  const title = `${actionLabel} ${identifierType === 'gr' ? 'GR Numbers' : 'Roll Numbers'}`;
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color="error"
        startIcon={<Iconify icon={nextIcon} width={18} />}
        disabled={
          disabled ||
          saving.isLoading ||
          isLocked === undefined ||
          (isLocked ? !canUnlock : !canLock) ||
          !academicYearId ||
          !divisionId
        }
        onClick={() => setAction(nextAction)}
      >
        {isLocked ? 'Unlock' : 'Lock'}
      </Button>
      <ConfirmDialog
        open={Boolean(action)}
        onClose={close}
        icon="warning"
        showCloseButton
        aria-labelledby={titleId}
        aria-describedby={scopeId}
        title={
          <Stack component="span" direction="row" alignItems="center">
            <span id={titleId}>{title}</span>
            <InfoTooltipIcon
              compact
              nearIcon
              disabled={saving.isLoading}
              label={`${title} information`}
              title={
                unlocking
                  ? 'Unlocking restores the school’s numbering rules.'
                  : 'New students receive the next available number while the division is locked.'
              }
            />
          </Stack>
        }
        content={
          <Stack spacing={1.5}>
            <Typography id={scopeId} variant="body2">
              Applies to the entire division.
            </Typography>
            {unlocking && (
              <ShakingTextField error={Boolean(form.touched.reason && form.errors.reason)}>
                <TextField
                  fullWidth
                  required
                  multiline
                  minRows={3}
                  size="small"
                  label="Unlock reason"
                  slotProps={{ inputLabel: { shrink: true } }}
                  name="reason"
                  value={form.values.reason}
                  onChange={form.handleChange}
                  onBlur={form.handleBlur}
                  error={Boolean(form.touched.reason && form.errors.reason)}
                  helperText={form.touched.reason ? form.errors.reason : undefined}
                  disabled={saving.isLoading}
                />
              </ShakingTextField>
            )}
            {form.status && (
              <StudentFeedback notificationKey="STU-0969" presentation="toast" severity="error">
                {form.status}
              </StudentFeedback>
            )}
          </Stack>
        }
        action={
          <Button
            type="button"
            variant="contained"
            loading={saving.isLoading}
            onClick={() => form.submitForm()}
            startIcon={<Iconify icon={unlocking ? 'mdi:lock-open-outline' : 'mdi:lock-outline'} />}
          >
            {actionLabel}
          </Button>
        }
      />
      {confirmation}
    </>
  );
}
