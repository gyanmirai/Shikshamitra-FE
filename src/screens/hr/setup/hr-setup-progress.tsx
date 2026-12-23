import type { HrSetupReadiness } from 'src/redux/hr/hr-setup-readiness-api';

import { Label } from 'src/components/label';
import { Stack, Typography, LinearProgress } from '@mui/material';

export function HrSetupProgress({ readiness }: { readiness?: HrSetupReadiness }) {
  const totalChecks = readiness?.checks.length ?? 0;
  const totalCompletedChecks =
    readiness?.checks.filter((check) => check.state === 'ready').length ?? 0;
  const remainingChecks = totalChecks - totalCompletedChecks;
  const completionText = `${totalCompletedChecks} of ${totalChecks} setup items complete`;

  return (
    <Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">
        Finish setup for attendance, leave and payroll. You can close this window and return to your
        saved progress.
      </Typography>
      {totalChecks > 0 && (
        <Stack spacing={0.75}>
          <Stack
            direction="row"
            useFlexGap
            spacing={1}
            justifyContent="space-between"
            alignItems="center"
            flexWrap="wrap"
          >
            <Typography variant="body2">{completionText}</Typography>
            <Label color={readiness?.isReady ? 'success' : 'default'}>
              {readiness?.isReady
                ? 'Ready to finish'
                : `${remainingChecks} ${remainingChecks === 1 ? 'item' : 'items'} remaining`}
            </Label>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={(totalCompletedChecks / totalChecks) * 100}
            aria-label="Saved HR setup completion"
            aria-valuetext={completionText}
            color="success"
          />
        </Stack>
      )}
    </Stack>
  );
}
