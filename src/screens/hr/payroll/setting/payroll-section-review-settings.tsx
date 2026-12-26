import type { RootState } from 'src/redux/store';
import type {
  PayrollSectionRoute,
  PayrollSectionOptions,
} from 'src/redux/runPayroll/payroll-approval-api';

import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { usePayrollSectionReviewersQuery } from 'src/redux/runPayroll/payroll-approval-api';

function SectionReviewers({
  route,
  finalApproverId,
}: {
  route: PayrollSectionRoute;
  finalApproverId: string | null;
}) {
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
  const reviewers = query.currentData?.filter((reviewer) => reviewer.id !== finalApproverId);
  if (!reviewers?.length) {
    return (
      <Alert severity="warning">
        {query.currentData?.length
          ? 'Only the final approver has this role and review access. Assign another eligible reviewer.'
          : 'No eligible reviewers. Assign an eligible member to this role before submitting payroll.'}
      </Alert>
    );
  }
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
  finalApproverId,
  hasAlternate,
  disabled,
  onChange,
  retry,
}: {
  options?: PayrollSectionOptions;
  routes: PayrollSectionRoute[];
  finalApproverId: string | null;
  hasAlternate: boolean;
  disabled: boolean;
  onChange: (routes: PayrollSectionRoute[]) => void;
  retry?: () => void;
}) {
  const yearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const { stages, grouped } = useMemo(() => {
    const choices = options?.stages ?? [];
    // Routes are school-wide. Reorder the menu only, keeping every saved ID selectable.
    const selected = choices.filter((stage) => yearId && stage.academicYearId === yearId);
    const other = choices.filter((stage) => !yearId || stage.academicYearId !== yearId);
    return {
      stages: [
        ...selected.map((stage) => ({ ...stage, yearGroup: 'Selected academic year' })),
        ...other.map((stage) => ({ ...stage, yearGroup: 'Other academic years' })),
      ],
      grouped: selected.length > 0 && other.length > 0,
    };
  }, [options?.stages, yearId]);
  const roles = options?.roles ?? [];
  const available = Boolean(stages.length && roles.length);
  const update = (index: number, changes: Partial<PayrollSectionRoute>) =>
    onChange(routes.map((route, i) => (i === index ? { ...route, ...changes } : route)));
  const addSection = (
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
  );
  return (
    <FormSectionCard
      title="Section Reviewers"
      icon={GlobalIcons.family}
      actionFullWidthOnMobile
      descriptionTooltip="Choose one role per section. Reviewers need access to all submitted staff. They cannot review their own pay or a batch they submitted. Viewing salary amounts requires separate permission."
      action={routes.length > 0 && addSection}
      contentSx={{ containerType: 'inline-size', height: '100%' }}
    >
      {finalApproverId && routes.length > 0 && (
        <Typography variant="body2" color="text.secondary">
          Reviewer counts exclude the selected final approver.
          {hasAlternate &&
            ' An alternate can review a section only when someone else approves the batch.'}
        </Typography>
      )}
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
        <Stack
          alignItems="center"
          justifyContent="center"
          spacing={1.5}
          sx={{
            flexGrow: 1,
            p: 2,
            textAlign: 'center',
            borderRadius: 1.5,
            border: '1px dashed',
            borderColor: 'divider',
          }}
        >
          <Typography variant="body2" color="text.secondary">
            Add at least one section and choose who reviews its payroll.
          </Typography>
          {addSection}
        </Stack>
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
                gridTemplateColumns: 'minmax(0, 1fr)',
                '@container (min-width: 520px)': {
                  gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr) auto',
                  '& [data-reviewers]': { gridColumn: '1 / -1', gridRow: 2 },
                },
                '@container (min-width: 760px)': {
                  '&:not(:has([role="alert"]))': {
                    gridTemplateColumns:
                      'minmax(0, 1.3fr) minmax(0, 1fr) minmax(140px, 0.7fr) auto',
                    '& [data-reviewers]': { gridColumn: 'auto', gridRow: 'auto', pt: 1 },
                  },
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
                  renderValue={() => (
                    <Box
                      component="span"
                      sx={{ display: 'block', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                    >
                      {stage?.name}
                    </Box>
                  )}
                  options={stages}
                  groupKey={grouped ? 'yearGroup' : undefined}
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
                  renderValue={() => (
                    <Box
                      component="span"
                      sx={{ display: 'block', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                    >
                      {role?.name}
                    </Box>
                  )}
                  options={roles}
                  labelKey="name"
                  valueKey="id"
                  error={roleMissing}
                  helperText={roleMissing ? 'Role unavailable. Choose another role.' : undefined}
                  disabled={disabled}
                  onChange={(id) => update(index, { roleId: String(id) })}
                />
              </ShakingTextField>
              <Stack data-reviewers>
                {stage && role ? (
                  <SectionReviewers route={route} finalApproverId={finalApproverId} />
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
                sx={{ justifySelf: 'start', '@container (min-width: 600px)': { mt: 0.5 } }}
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
