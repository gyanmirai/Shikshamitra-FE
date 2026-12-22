'use client';

import type { RootState } from 'src/redux/store';
import type { EsiEmployeeImpact } from 'src/redux/hr/statutory-scheme-api';
import type { EsiConfigurationSettings } from 'src/redux/hr/esi-configuration-api';

import Link from 'next/link';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetEsiConfigurationQuery } from 'src/redux/hr/esi-configuration-api';
import {
  Box,
  Grid,
  Chip,
  Stack,
  Alert,
  Radio,
  Button,
  Skeleton,
  TextField,
  RadioGroup,
  Typography,
} from '@mui/material';

import EsiOverrideDialog from './esi-override-dialog';
import { esiRequestError } from './esi-request-error';
import { EsiEnrollmentDrawer } from './esi-enrollment-drawer';
import { useEsiConfiguration } from './use-esi-configuration';
import { EsiConfigurationEmployees } from './esi-configuration-employees';
import { formatEsiCurrency, formatPayrollMonth } from './esi-statutory-utils';
import { esiCalculationHelp, EsiAutomaticCalculation } from './esi-automatic-calculation';

export { isStalePreviewError } from './use-esi-configuration';
const calculationModes = [
  {
    value: 'payroll',
    label: 'Calculate in ShikshaMitra',
    description: 'Automatically calculate contributions for eligible staff.',
  },
  {
    value: 'external',
    label: 'Handle externally',
    description: 'Exclude ESIC contributions from payroll and payslips.',
  },
];

const settingsWorkspaceSx = {
  flex: '1 1 0%',
  maxHeight: '100%',
  minHeight: 0,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  border: 1,
  borderColor: 'divider',
  borderRadius: 2,
  bgcolor: 'background.paper',
} as const;

const settingsStatusSx = {
  color: 'text.primary',
  bgcolor: 'background.paper',
  borderColor: 'divider',
  alignItems: 'center',
  '& .MuiAlert-icon': { color: 'text.secondary' },
  '& .MuiAlert-action': { alignSelf: 'center', pt: 0, color: 'text.primary' },
};

const settingsFooterSx = {
  flexShrink: 0,
  display: 'flex',
  justifyContent: 'flex-end',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1,
  borderTop: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  px: { xs: 1.5, sm: 2 },
  pt: 1,
  pb: 'max(8px, env(safe-area-inset-bottom, 0px))',
};

export default function EsiStatutorySettings() {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.settings.statutorySchemes
  );
  const query = useGetEsiConfigurationQuery(undefined, { skip: !canView });
  if (!canView)
    return (
      <HrNotice role="alert" severity="info">
        You do not have access to ESIC settings.
      </HrNotice>
    );
  if (query.data?.current) return <ConfigurationForm settings={query.data} />;
  if (query.isError || query.data)
    return (
      <Alert
        severity="error"
        action={
          <Button size="small" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      >
        ESIC settings could not be loaded.
      </Alert>
    );
  return (
    <Box aria-busy="true" aria-label="Loading ESIC settings" sx={settingsWorkspaceSx}>
      <Stack spacing={2} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: { xs: 1.5, sm: 2 } }}>
        <FormSectionCard
          icon="mdi:hand-coin-outline"
          title="Contributions"
          descriptionTooltip="School ESIC payroll settings."
        >
          <Grid container spacing={2}>
            <Grid size={12}>
              <Skeleton width={190} height={36} />
            </Grid>
            {[0, 1].map((key) => (
              <Grid key={key} size={{ xs: 12, sm: 6 }}>
                <Skeleton variant="rounded" height={40} />
              </Grid>
            ))}
          </Grid>
        </FormSectionCard>
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} height={44} />
        ))}
      </Stack>
      <Box component="footer" sx={settingsFooterSx}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
          disabled
        >
          Cancel
        </Button>
        <SubmitButton
          buttonText="Save"
          disabled
          startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
        />
      </Box>
    </Box>
  );
}

function ConfigurationForm({ settings }: { settings: EsiConfigurationSettings }) {
  const {
    canEdit,
    canManageEnrollment,
    canApproveOverride,
    error,
    form,
    busy,
    navigation,
    previewDraft,
    month,
    rules,
    attention,
    refreshPreview,
    field,
    resetSettings,
  } = useEsiConfiguration(settings);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [employee, setEmployee] = useState<EsiEmployeeImpact | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [employees, setEmployees] = useState<'all' | 'needsAttention' | null>(null);
  return (
    <>
      <Box
        component="form"
        aria-label="ESIC settings form"
        onSubmit={form.handleSubmit}
        noValidate
        sx={settingsWorkspaceSx}
      >
        <Stack
          role="region"
          aria-label="ESIC school settings"
          spacing={2}
          sx={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            overscrollBehaviorY: 'contain',
            scrollPaddingBlock: 2,
            p: { xs: 1.5, sm: 2 },
          }}
        >
          <FormBusyRegion busy={busy} label="Saving ESIC settings…">
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              <FormSectionCard
                icon="mdi:hand-coin-outline"
                title="Contributions"
                sx={{ minWidth: 0, flexShrink: 0 }}
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                descriptionTooltip={esiCalculationHelp(rules.data)}
                action={
                  settings.history.length > 0 && (
                    <Button
                      type="button"
                      size="small"
                      variant="outlined"
                      startIcon={<Iconify icon={GlobalIcons.history} width={18} />}
                      aria-label={historyOpen ? 'Hide History' : 'Change History'}
                      aria-expanded={historyOpen}
                      aria-controls="esi-change-history"
                      disabled={busy}
                      onClick={() => setHistoryOpen(!historyOpen)}
                    >
                      {historyOpen ? 'Hide History' : 'History'}
                    </Button>
                  )
                }
              >
                <RadioGroup
                  aria-label="How does your school handle ESIC contributions?"
                  name="enabled"
                  value={form.values.enabled ? 'payroll' : 'external'}
                  onChange={(_, value) => form.setFieldValue('enabled', value === 'payroll')}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                    gap: 1.5,
                  }}
                >
                  {calculationModes.map(({ value, label, description }) => {
                    const selected = form.values.enabled === (value === 'payroll');
                    return (
                      <Stack
                        key={value}
                        component="label"
                        direction="row"
                        alignItems="flex-start"
                        spacing={1}
                        sx={{
                          p: 1.5,
                          border: 1,
                          borderRadius: 1.5,
                          borderColor: selected ? 'primary.main' : 'divider',
                          bgcolor: selected ? 'action.selected' : 'background.paper',
                          cursor: canEdit && !busy ? 'pointer' : 'default',
                          '&:has(:focus-visible)': {
                            outline: '2px solid',
                            outlineColor: 'text.primary',
                            outlineOffset: 2,
                          },
                        }}
                      >
                        <Radio
                          size="small"
                          value={value}
                          disabled={!canEdit || busy}
                          sx={{ p: 0, mt: 0.25 }}
                          slotProps={{
                            input: {
                              'aria-labelledby': `esi-label-${value}`,
                              'aria-describedby': `esi-description-${value}`,
                            },
                          }}
                        />
                        <Box component="span">
                          <Typography
                            component="span"
                            display="block"
                            variant="subtitle2"
                            id={`esi-label-${value}`}
                          >
                            {label}
                          </Typography>
                          <Typography
                            component="span"
                            display="block"
                            variant="body2"
                            color="text.secondary"
                            id={`esi-description-${value}`}
                          >
                            {description}
                          </Typography>
                        </Box>
                      </Stack>
                    );
                  })}
                </RadioGroup>
                {form.values.enabled && <EsiAutomaticCalculation rules={rules} />}
              </FormSectionCard>
              <FormSectionCard
                icon="mdi:clipboard-list-outline"
                title="Payroll details"
                descriptionTooltip="The effective month sets when payroll changes begin. The coverage start date records when the school first came under ESIC."
              >
                <Grid container columnSpacing={2} rowSpacing={3} sx={{ pt: 0.5 }}>
                  <Grid size={{ xs: 12, sm: form.values.enabled ? 4 : 6, md: 4 }}>
                    <TextField
                      label="Changes effective from"
                      type="month"
                      size="small"
                      fullWidth
                      value={form.values.effectiveMonth ?? ''}
                      disabled={!canEdit || busy}
                      slotProps={{ inputLabel: { shrink: true } }}
                      error={Boolean(form.errors.effectiveMonth)}
                      helperText={form.errors.effectiveMonth}
                      onChange={(event) => {
                        const effectiveMonth = event.target.value;
                        const version =
                          [...settings.history]
                            .sort((a, b) => b.effectiveMonth.localeCompare(a.effectiveMonth))
                            .find(
                              (item) => !item.isCancelled && item.effectiveMonth <= effectiveMonth
                            ) ?? settings.current;
                        form.setFieldValue('effectiveMonth', effectiveMonth);
                        if (version)
                          form.setFieldValue('concurrencyStamp', version.concurrencyStamp);
                      }}
                    />
                  </Grid>
                  {form.values.enabled && (
                    <>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField
                          label="ESIC registration number"
                          {...field('registrationNumber')}
                          slotProps={{ inputLabel: { shrink: true } }}
                          placeholder="Optional"
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField
                          label="Coverage start date"
                          type="date"
                          slotProps={{ inputLabel: { shrink: true } }}
                          {...field('coveredSince')}
                        />
                      </Grid>
                    </>
                  )}
                </Grid>
                <Typography variant="body2" color="text.secondary">
                  Locked payroll and issued payslips stay unchanged.
                  {form.values.enabled &&
                    ' Registration number and coverage start date are optional.'}
                </Typography>
              </FormSectionCard>
              {form.values.enabled &&
                form.dirty &&
                previewDraft &&
                attention.data &&
                typeof attention.data.summary.employeeContributionTotal === 'number' && (
                  <Alert
                    role="status"
                    severity={attention.isError ? 'error' : 'info'}
                    variant="outlined"
                    sx={attention.isError ? undefined : settingsStatusSx}
                  >
                    {attention.isFetching
                      ? 'Updating draft impact…'
                      : `Draft impact: ${attention.data.summary.coveredEmployeeCount} staff covered. Employee ESIC ${formatEsiCurrency(attention.data.summary.employeeContributionTotal)}, employer ESIC ${formatEsiCurrency(attention.data.summary.employerContributionTotal)}.`}{' '}
                    Staff issues remain visible for review before payroll locking.
                  </Alert>
                )}
              {historyOpen && (
                <FormSectionCard
                  icon={GlobalIcons.history}
                  title="Change History"
                  sx={{ minWidth: 0, flexShrink: 0 }}
                  titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                  descriptionTooltip="Saved ESIC settings by effective payroll month. Superseded settings remain in the history."
                >
                  <Stack
                    id="esi-change-history"
                    spacing={1}
                    divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}
                  >
                    {settings.history.map((version) => (
                      <Typography key={version.id} variant="body2">
                        {version.effectiveMonth === '1900-01'
                          ? 'School default'
                          : formatPayrollMonth(version.effectiveMonth)}
                        : {version.enabled ? 'Calculated in ShikshaMitra' : 'Handled externally'}
                        {version.isCancelled ? ' (superseded)' : ''}
                      </Typography>
                    ))}
                  </Stack>
                </FormSectionCard>
              )}
              {form.values.enabled &&
                attention.data?.summary.blockingIssues?.some(
                  (issue) => issue.resolutionTarget === 'earningClassifications'
                ) && (
                  <Alert
                    severity="warning"
                    variant="outlined"
                    sx={settingsStatusSx}
                    action={
                      <Button
                        component={Link}
                        href={hrPaths.payroll.settings.earningComponents}
                        size="small"
                        color="inherit"
                      >
                        Review earnings
                      </Button>
                    }
                  >
                    Review ESIC treatment for salary components before running payroll.
                  </Alert>
                )}
              {form.values.enabled && settings.current?.enabled && (
                <Box>
                  <Alert
                    role="status"
                    variant="outlined"
                    severity={
                      (attention.data?.summary.employeesNeedingAttention ?? 0) > 0
                        ? 'warning'
                        : 'info'
                    }
                    sx={settingsStatusSx}
                    action={
                      <Button
                        type="button"
                        size="small"
                        color="inherit"
                        variant="outlined"
                        disabled={busy || attention.isError || !attention.data}
                        aria-expanded={Boolean(employees)}
                        aria-controls="esi-staff-review"
                        onClick={() =>
                          setEmployees(
                            employees
                              ? null
                              : (attention.data?.summary.employeesNeedingAttention ?? 0) > 0
                                ? 'needsAttention'
                                : 'all'
                          )
                        }
                      >
                        {employees ? 'Hide Staff' : 'Review Staff'}
                      </Button>
                    }
                  >
                    {attention.isError
                      ? 'Staff review is unavailable.'
                      : !attention.data
                        ? 'Checking staff ESIC status…'
                        : (attention.data.summary.employeesNeedingAttention ?? 0) > 0
                          ? `${attention.data.summary.employeesNeedingAttention} staff need attention before payroll.`
                          : 'No staff issues found for this payroll month.'}
                  </Alert>
                  {attention.isError && (
                    <Alert
                      severity="error"
                      action={
                        <Button size="small" onClick={() => attention.refetch()}>
                          Retry
                        </Button>
                      }
                    >
                      {esiRequestError(
                        attention.error,
                        'Staff details could not be loaded. Retry to check again.'
                      )}
                    </Alert>
                  )}
                  {employees && (
                    <Box id="esi-staff-review" sx={{ mt: 2 }}>
                      <EsiConfigurationEmployees
                        key={employees}
                        month={month}
                        readiness={employees}
                        canManageEnrollment={canManageEnrollment}
                        canApproveOverride={canApproveOverride}
                        onOpenEmployee={setEmployee}
                      />
                    </Box>
                  )}
                </Box>
              )}
            </Stack>
          </FormBusyRegion>
        </Stack>
        {canEdit && (
          <Box component="footer" role="group" aria-label="ESIC form actions" sx={settingsFooterSx}>
            {form.dirty && (
              <Chip
                size="small"
                color="warning"
                variant="soft"
                role="status"
                label="Unsaved changes"
                sx={{ mr: 'auto' }}
              />
            )}
            <Button
              type="button"
              size="small"
              variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
              disabled={busy}
              onClick={resetSettings}
            >
              Cancel
            </Button>
            <SubmitButton
              buttonText="Save"
              loading={busy}
              disabled={busy || !form.dirty}
              startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
            />
          </Box>
        )}
      </Box>
      <EsiEnrollmentDrawer
        employee={employee}
        open={Boolean(employee) && !overrideOpen}
        canManageEnrollment={canManageEnrollment}
        canApproveOverride={canApproveOverride}
        onClose={() => setEmployee(null)}
        onSaved={refreshPreview}
        onAddOverride={() => setOverrideOpen(true)}
      />
      {canApproveOverride && (
        <EsiOverrideDialog
          employee={employee}
          month={month}
          open={overrideOpen}
          onClose={() => setOverrideOpen(false)}
          onSaved={refreshPreview}
        />
      )}
      {navigation.confirmation}
    </>
  );
}
