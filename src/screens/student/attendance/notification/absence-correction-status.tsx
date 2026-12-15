import type { AcademicNotificationRuleRow } from 'src/redux/academic-notifications/response-adapters';

import { Alert, Stack, Button, Typography } from '@mui/material';

export type AbsenceCorrection = {
  checking: boolean;
  rule?: AcademicNotificationRuleRow;
  retry: () => void;
  configure: (rule: AcademicNotificationRuleRow) => void;
};

export function AbsenceCorrectionStatus({ checking, rule, retry, configure, busy }: AbsenceCorrection & { busy: boolean }) {
  if (checking) {
    return <Typography role="status" variant="body2" color="text.secondary">Checking the Absence updated rule…</Typography>;
  }
  if (!rule) {
    return (
      <Alert severity="error" action={<Button size="small" color="inherit" onClick={retry} disabled={busy}>Retry</Button>}>
        The Absence updated rule status could not be checked.
      </Alert>
    );
  }
  const enabled = rule.state === 'enabled';
  const enabledMessage = rule.item.isInherited
    ? 'Absence updated is enabled for this scope through inheritance.'
    : 'Absence updated is enabled for this scope.';

  return (
    <Alert severity={enabled ? 'success' : 'warning'} role={enabled ? 'status' : 'alert'}>
      <Stack gap={1} alignItems="flex-start">
        {enabled ? enabledMessage : 'Absence updated is off for this scope. Enable it so guardians receive corrections.'}
        <Button type="button" size="small" variant="outlined" color="inherit" onClick={() => configure(rule)} disabled={busy}>
          Configure Absence updated
        </Button>
      </Stack>
    </Alert>
  );
}
