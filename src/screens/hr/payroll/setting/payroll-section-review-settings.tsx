import type {
  PayrollSectionRoute,
  PayrollSectionOptions,
} from 'src/redux/runPayroll/payroll-approval-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { usePayrollSectionReviewersQuery } from 'src/redux/runPayroll/payroll-approval-api';

function SectionReviewers({ route }: { route: PayrollSectionRoute }) {
  const query = usePayrollSectionReviewersQuery(route, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  if (query.isFetching) {
    return (
      <Typography variant="body2" color="text.secondary" aria-live="polite">
        Checking eligible reviewers…
      </Typography>
    );
  }
  if (query.isError) {
    return (
      <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
        Eligible reviewers could not be loaded.
      </Alert>
    );
  }
  if (!query.currentData?.length) {
    return (
      <Alert severity="warning">
        No eligible reviewers. Assign an eligible member to this role before submitting payroll.
      </Alert>
    );
  }
  const reviewers = query.currentData;
  return (
    <Box component="details" sx={{ typography: 'body2', minWidth: 0, overflowWrap: 'anywhere' }}>
      <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main' }}>
        {reviewers.length === 1 ? '1 eligible reviewer' : `${reviewers.length} eligible reviewers`}
      </Box>
      <Box component="ul" sx={{ m: 0, pl: 2 }}>
        {reviewers.map((reviewer) => (
          <li key={reviewer.id}>{reviewer.name}</li>
        ))}
      </Box>
    </Box>
  );
}

export function PayrollSectionReviewSettings({
  options,
  routes,
  disabled,
  onChange,
  retry,
}: {
  options?: PayrollSectionOptions;
  routes: PayrollSectionRoute[];
  disabled: boolean;
  onChange: (routes: PayrollSectionRoute[]) => void;
  retry?: () => void;
}) {
  const stages = options?.stages ?? [];
  const roles = options?.roles ?? [];
  const available = Boolean(stages.length && roles.length);
  const update = (index: number, changes: Partial<PayrollSectionRoute>) =>
    onChange(routes.map((route, i) => (i === index ? { ...route, ...changes } : route)));
  return (
    <FormSectionCard
      title="Section Reviewers"
      icon={GlobalIcons.family}
      actionFullWidthOnMobile
      descriptionTooltip="Choose one role per school section. Only eligible users with access to the submitted staff can review a batch. Viewing salary amounts requires separate permission."
      action={
        <Button
          size="small"
          variant="outlined"
          sx={{ width: { xs: '100%', md: 'auto' } }}
          startIcon={<Iconify icon={GlobalIcons.addIcon} />}
          disabled={disabled || !available || Boolean(retry) || routes.length >= stages.length}
          onClick={() => onChange([...routes, { stageId: '', roleId: '' }])}
        >
          Add section
        </Button>
      }
    >
      {retry ? (
        <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>
          Payroll sections and review roles could not be loaded.
        </Alert>
      ) : !options ? (
        <Skeleton variant="rounded" height={56} aria-label="Loading payroll sections and roles" />
      ) : !available ? (
        <Alert severity="info">
          Set up school sections and review roles before configuring section review.
        </Alert>
      ) : !routes.length ? (
        <Typography variant="body2" color="text.secondary">
          Add at least one section and choose who reviews its payroll.
        </Typography>
      ) : (
        routes.map((route, index) => {
          const stage = stages.find((option) => option.id === route.stageId);
          const role = roles.find((option) => option.id === route.roleId);
          const stageMissing = Boolean(route.stageId && !stage);
          const roleMissing = Boolean(route.roleId && !role);
          return (
            <Box
              key={index}
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  md: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 0.8fr) auto',
                },
                gap: 1.5,
                alignItems: 'start',
                '& + &': { borderTop: 1, borderColor: 'divider', pt: 2 },
              }}
            >
              <ShakingTextField error={stageMissing}>
                <CustomSelect
                  label="School section"
                  size="small"
                  required
                  fullWidth
                  value={stage?.id ?? ''}
                  options={stages}
                  labelKey="name"
                  valueKey="id"
                  disabledValues={routes.filter((_, i) => i !== index).map((item) => item.stageId)}
                  error={stageMissing}
                  helperText={
                    stageMissing ? 'Section unavailable. Choose another section.' : undefined
                  }
                  disabled={disabled}
                  onChange={(id) => update(index, { stageId: String(id) })}
                />
              </ShakingTextField>
              <ShakingTextField error={roleMissing}>
                <CustomSelect
                  label="Review role"
                  size="small"
                  required
                  fullWidth
                  value={role?.id ?? ''}
                  options={roles}
                  labelKey="name"
                  valueKey="id"
                  error={roleMissing}
                  helperText={roleMissing ? 'Role unavailable. Choose another role.' : undefined}
                  disabled={disabled}
                  onChange={(id) => update(index, { roleId: String(id) })}
                />
              </ShakingTextField>
              <Stack sx={{ pt: { md: 1 } }}>
                {stage && role ? (
                  <SectionReviewers route={route} />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Select a section and role to see reviewers.
                  </Typography>
                )}
              </Stack>
              <Button
                size="small"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.delete} />}
                sx={{ justifySelf: 'start', mt: { md: 0.5 } }}
                disabled={disabled}
                aria-label={`Remove ${stage?.name ?? 'section'} route`}
                onClick={() => onChange(routes.filter((_, i) => i !== index))}
              >
                Remove
              </Button>
            </Box>
          );
        })
      )}
    </FormSectionCard>
  );
}
