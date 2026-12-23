import type { HrSetupCheck, HrSetupReadiness } from 'src/redux/hr/hr-setup-readiness-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Chip, Alert, Stack, Button, Typography } from '@mui/material';

import { setupCheckLabels, setupTaskForCheck } from './hr-setup-model';

const checkStatusLabels = {
  ready: 'Complete',
  missing: 'Needs setup',
  inactive: 'Inactive',
  invalid: 'Needs review',
  conflicting: 'Conflicting setup',
  unknown: 'Waiting for academic year',
};

function SetupWarning({ message }: { message: string }) {
  return (
    <Alert
      role="status"
      severity="warning"
      variant="outlined"
      sx={{
        bgcolor: 'background.paper',
        borderColor: 'divider',
        color: 'text.primary',
        '& .MuiAlert-icon': { color: 'text.secondary' },
      }}
    >
      {message}
    </Alert>
  );
}

export function SetupCompletion({ readiness }: { readiness?: HrSetupReadiness }) {
  return (
    <>
      {readiness?.isReady ? (
        <Alert severity="success">
          Your school’s HR setup is ready. Set up salary for each staff member before activation.
        </Alert>
      ) : (
        <Alert severity="warning">
          Some setup still needs attention. Complete the unresolved steps, then check again.
        </Alert>
      )}
      {readiness?.checks.map((check) =>
        check.warning ? <SetupWarning key={check.code} message={check.warning} /> : null
      )}
    </>
  );
}

const canCollapse = (check: HrSetupCheck) => check.state === 'ready' && !check.warning;

export function HrSetupChecks({
  checks,
  readiness,
  disabled,
  onOpen,
}: {
  checks: HrSetupCheck[];
  readiness: HrSetupReadiness;
  disabled: boolean;
  onOpen: (task: string) => void;
}) {
  const completed = checks.filter(canCollapse);
  const renderCheck = (check: HrSetupCheck) => {
    const task = setupTaskForCheck(readiness, check.code);
    return (
      <Box key={check.code} data-testid={`hr-setup-check-${check.code}`}>
        <FormSectionCard
          title={setupCheckLabels[check.code] || check.code}
          titleTypographyProps={{ component: 'h3' }}
          icon={
            check.step === 'policies'
              ? GlobalIcons.calendar
              : check.step === 'staff'
                ? GlobalIcons.family
                : GlobalIcons.documentIcon
          }
          descriptionTooltip="Status reflects the saved school configuration. Opening a setup does not mark it complete."
          action={
            <Chip
              size="small"
              variant="soft"
              color={check.state === 'ready' ? 'success' : 'warning'}
              label={checkStatusLabels[check.state]}
            />
          }
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {check.warning ? (
                <SetupWarning message={check.warning} />
              ) : (
                <Typography variant="body2" color="text.secondary">
                  {check.code === 'pf-coverage' && check.state === 'missing'
                    ? 'Confirm whether PF applies to your school.'
                    : check.reason}
                </Typography>
              )}
              {check.state !== 'ready' && !check.canConfigure && check.code !== 'academic-year' && (
                <Typography variant="body2">An administrator must complete this step.</Typography>
              )}
            </Box>
            {check.canConfigure && check.code !== 'academic-year' && (
              <Button
                size="small"
                variant="outlined"
                sx={{ flexShrink: 0 }}
                disabled={disabled}
                startIcon={<Iconify icon={GlobalIcons.edit} />}
                onClick={() => onOpen(task)}
              >
                {task !== check.code
                  ? 'Set up calendar first'
                  : check.state === 'ready'
                    ? `Review ${setupCheckLabels[check.code] || 'configuration'}`
                    : `Configure ${setupCheckLabels[check.code] || 'configuration'}`}
              </Button>
            )}
          </Stack>
        </FormSectionCard>
      </Box>
    );
  };
  return (
    <>
      {checks.filter((check) => !canCollapse(check)).map(renderCheck)}
      {completed.length > 0 && (
        <Box component="details">
          <Typography component="summary" variant="subtitle2" sx={{ cursor: 'pointer' }}>
            View completed setup ({completed.length})
          </Typography>
          <Stack spacing={2} sx={{ mt: 1.5 }}>
            {completed.map(renderCheck)}
          </Stack>
        </Box>
      )}
    </>
  );
}
