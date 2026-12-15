import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { Card, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';

import { AdmissionInquiryFamilyReview } from '../admission-inquiry-family-review';

import type { useInquiryFamilyConfirmation } from './use-inquiry-family-confirmation';

export function InquiryFamilyConfirmationBody({
  state,
  fromList,
  readOnly,
  locked,
}: {
  state: ReturnType<typeof useInquiryFamilyConfirmation>;
  fromList: boolean;
  readOnly: boolean;
  locked: boolean;
}) {
  const { formik } = state;
  const content = (
    <Stack spacing={2}>
      {state.loading ? (
        <Stack spacing={2} role="status" aria-label="Loading family matches">
          {fromList ? (
            <>
              <FamilyReviewSectionSkeleton valueWidth="60%" />
              <FamilyReviewSectionSkeleton valueWidth="45%" />
            </>
          ) : (
            <>
              <Skeleton variant="rounded" height={56} />
              <Skeleton variant="rounded" height={56} />
            </>
          )}
        </Stack>
      ) : state.candidates.length ? (
        <AdmissionInquiryFamilyReview
          families={state.families}
          selectedFamily={state.selectedFamily}
          guardianPhone={state.reviewInput?.guardianPhone ?? ''}
          guardianEmail={state.reviewInput?.guardianEmail ?? undefined}
          disabled={fromList ? state.saving || state.needsTargetRefresh : locked}
          error={formik.touched.family || formik.submitCount ? formik.errors.family : undefined}
          onSelect={(familyId) => formik.setFieldValue('family', familyId)}
          currentChild={fromList ? state.target : undefined}
          linked={fromList && state.linked}
          readOnly={readOnly}
        />
      ) : (
        !state.requestError && (
          <Typography variant="body2" color="text.secondary">
            {fromList
              ? 'No other children are available to review for this inquiry.'
              : 'No available family matches were found. Edit the parent contact details or reload matches.'}
          </Typography>
        )
      )}
      {state.staleTarget && (
        <Alert severity="warning">
          This inquiry changed. Reload matches and select the family again.
        </Alert>
      )}
      {!state.loading && state.entryReason && <Alert severity="warning">{state.entryReason}</Alert>}
      {state.requestError && state.requestError !== state.entryReason && (
        <Alert severity="error">{state.requestError}</Alert>
      )}
      {!state.loading && (state.requestError || state.staleTarget || !state.candidates.length) && (
        <Button
          type="button"
          size="small"
          variant="text"
          startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
          disabled={state.saving || (!fromList && Boolean(state.entryReason))}
          onClick={state.reload}
          sx={{ alignSelf: 'flex-start' }}
        >
          Reload matches
        </Button>
      )}
    </Stack>
  );

  return readOnly && !state.saving ? (
    content
  ) : (
    <FormBusyRegion busy={state.saving} label="Confirming sibling family…">
      {content}
    </FormBusyRegion>
  );
}

function FamilyReviewSectionSkeleton({ valueWidth }: { valueWidth: string }) {
  return (
    <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, boxShadow: 'none' }}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ minHeight: 44 }}>
          <Skeleton variant="rounded" width={28} height={28} animation={false} />
          <Skeleton width="55%" animation={false} />
        </Stack>
        <Stack spacing={0.5}>
          <Skeleton width={valueWidth} animation={false} />
          <Skeleton width="35%" animation={false} />
        </Stack>
      </Stack>
    </Card>
  );
}
