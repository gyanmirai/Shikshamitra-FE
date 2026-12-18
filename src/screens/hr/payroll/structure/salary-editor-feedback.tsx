import type { HrFailure } from 'src/screens/hr/recovery/hr-failure';

import { HrSetupLink } from 'src/screens/hr/recovery/hr-setup-controls';
import { Box, Grid, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';

export function SalaryEditorSkeleton() {
  return (
    <Box aria-busy="true" aria-label="Loading staff salary" display="grid" gap={2.5}>
      <Grid container spacing={2}>
        {[6, 3, 3].map((width, index) => (
          <Grid key={index} size={{ xs: 12, md: width }}>
            <Skeleton width="40%" height={20} />
            <Skeleton variant="rounded" height={40} />
          </Grid>
        ))}
        {['Earnings', 'Deductions'].map((title) => (
          <Grid key={title} size={{ xs: 12, md: 6 }}>
            <Typography variant="subtitle1">{title}</Typography>
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} height={40} />
            ))}
          </Grid>
        ))}
      </Grid>
      <Box display="flex" justifyContent="flex-end">
        <Button size="small" variant="contained" disabled>
          Preview salary
        </Button>
      </Box>
    </Box>
  );
}

type FailureProps = {
  operationError: string;
  operationFailure: HrFailure | null;
  operationSection: 'salary' | 'statutory';
  canManage: boolean;
  busy: boolean;
  hasConflict: boolean;
  historyRefreshing: boolean;
  reloadSalaryHistory: () => Promise<void>;
  focusSection: (section: 'salary' | 'statutory') => void;
  employeeId?: string;
};
export function SalaryEditorFailure({
  operationError,
  operationFailure,
  operationSection,
  canManage,
  busy,
  hasConflict,
  historyRefreshing,
  reloadSalaryHistory,
  focusSection,
  employeeId,
}: FailureProps) {
  if (!operationError) return null;
  return (
    <Alert
      severity="error"
      action={
        hasConflict ? (
          <Button
            size="small"
            disabled={busy}
            loading={historyRefreshing}
            onClick={reloadSalaryHistory}
          >
            Reload salary history
          </Button>
        ) : undefined
      }
    >
      {operationError}
      {operationFailure && (
        <Stack spacing={1}>
          {operationFailure.fields.map((field, index) => (
            <Typography key={`${field.name}-${index}`} variant="body2">
              {field.name}: {field.message}
            </Typography>
          ))}
          <Typography variant="body2">{operationFailure.guidance}</Typography>
          {canManage && (
            <Button size="small" disabled={busy} onClick={() => focusSection(operationSection)}>
              {operationSection === 'statutory'
                ? 'Review statutory deductions'
                : 'Review salary details'}
            </Button>
          )}
          {operationFailure.setup && (
            <HrSetupLink setup={operationFailure.setup} employeeId={employeeId} disabled={busy} />
          )}
        </Stack>
      )}
    </Alert>
  );
}
