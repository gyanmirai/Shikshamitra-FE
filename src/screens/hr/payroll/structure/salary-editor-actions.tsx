import { useId } from 'react';
import { Stack, Button, Typography } from '@mui/material';

import type { SalaryReadiness } from './salary-editor-readiness';

type Props = {
  readiness: SalaryReadiness;
  guidedSetup: boolean;
  setupStep: number;
  onboarding: boolean;
  inPortal: boolean;
  busy: boolean;
  saving: boolean;
  reviewReason: boolean;
  footerStatus: string;
  onSave: () => void;
  onFocusSection: (section: 'salary' | 'statutory' | 'preview', selector?: string) => void;
};

export function SalaryEditorActions({
  readiness,
  guidedSetup,
  setupStep,
  onboarding,
  inPortal,
  busy,
  saving,
  reviewReason,
  footerStatus,
  onSave,
  onFocusSection,
}: Props) {
  const footerStatusId = useId();
  const {
    canReviewSave,
    needsPreview,
    amountInvalid,
    amountTooHigh,
    reviewStatutory,
    salaryDetailsReady,
    canSave,
  } = readiness;
  const review = () => {
    if (reviewReason) onFocusSection('salary', '[name="customizationReason"]');
    else if (needsPreview) onFocusSection('preview');
    else
      onFocusSection(
        reviewStatutory ? 'statutory' : 'salary',
        amountInvalid || amountTooHigh ? '[name="monthlyAmount"]' : undefined
      );
  };
  return (
    <>
      <Typography
        id={footerStatusId}
        variant="caption"
        color="text.secondary"
        role="status"
        aria-live="polite"
        sx={
          inPortal
            ? {
                gridColumn: { xs: '1 / -1', sm: 2 },
                gridRow: 1,
                justifySelf: 'end',
                maxWidth: { xs: 'calc(100% - 72px)', sm: '100%' },
              }
            : { alignSelf: 'center', flexBasis: { xs: '100%', sm: 'auto' } }
        }
      >
        {footerStatus}
        {canReviewSave && (
          <Button size="small" color="inherit" onClick={review}>
            {reviewReason
              ? 'Review customization reason'
              : reviewStatutory
                ? 'Review statutory deductions'
                : needsPreview
                  ? 'Go to salary preview'
                  : 'Review salary details'}
          </Button>
        )}
      </Typography>

      {guidedSetup && (
        <Stack
          direction="row"
          spacing={1}
          sx={
            inPortal
              ? {
                  gridColumn: { xs: setupStep === 2 ? 1 : 2, sm: 4 },
                  gridRow: { xs: 2, sm: 1 },
                  justifySelf: 'end',
                }
              : undefined
          }
        >
          {setupStep > 0 && (
            <Button
              size="small"
              disabled={busy}
              onClick={() => onFocusSection(setupStep === 2 ? 'statutory' : 'salary')}
            >
              Back
            </Button>
          )}
          {setupStep < 2 && (
            <Button
              size="small"
              variant="contained"
              disabled={busy || !salaryDetailsReady || (setupStep !== 0 && reviewStatutory)}
              onClick={() => onFocusSection(setupStep === 0 ? 'statutory' : 'preview')}
            >
              Next
            </Button>
          )}
        </Stack>
      )}
      {!onboarding && (!guidedSetup || setupStep === 2) && (
        <Button
          size="small"
          variant="contained"
          onClick={onSave}
          aria-describedby={footerStatusId}
          loading={saving}
          sx={
            inPortal
              ? { gridColumn: { xs: 2, sm: 5 }, gridRow: { xs: 2, sm: 1 }, justifySelf: 'end' }
              : undefined
          }
          disabled={!canSave}
        >
          Save salary
        </Button>
      )}
    </>
  );
}
