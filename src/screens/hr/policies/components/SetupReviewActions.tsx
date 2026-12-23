import type { HrSetupReview, HrSetupReviewSection } from 'src/redux/hr/hr-setup-review-api';

import { Stack, Button, Typography } from '@mui/material';

export function SetupReviewActions({
  data,
  section,
  saving,
  busy,
  sampleHasDates,
  dateInvalid,
  acknowledge,
  onRunSample,
  onRefresh,
}: {
  data: HrSetupReview;
  section: { id: HrSetupReviewSection; label: string };
  saving: boolean;
  busy: boolean;
  sampleHasDates: boolean;
  dateInvalid: boolean;
  acknowledge: () => void;
  onRunSample: () => void;
  onRefresh: () => void;
}) {
  const isSample = section.id === 'sample';
  return (
    <>
      <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
        {data.canReview && data.reviewState !== 'reviewed' ? (
          <Button
            size="small"
            variant="soft"
            color="primary"
            aria-label={
              isSample ? 'Record check for staff policies' : `Record review for ${section.label}`
            }
            loading={saving}
            disabled={busy || dateInvalid}
            onClick={acknowledge}
          >
            {isSample ? 'Record check' : 'Record review'}
          </Button>
        ) : null}
        {isSample && !sampleHasDates ? (
          <Button size="small" disabled={busy} onClick={onRunSample}>
            Run sample again
          </Button>
        ) : null}
        <Button size="small" disabled={busy} onClick={onRefresh}>
          Refresh
        </Button>
      </Stack>
      <Typography variant="caption" color="text.secondary">
        Starter setup {data.tenantStarterEnabled ? 'on' : 'off'} ·{' '}
        {data.starterInitialized ? 'Year setup recorded' : 'Year setup unrecorded'}
      </Typography>
    </>
  );
}
