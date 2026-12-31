'use client';

import type { EsiEnrollment, EsiStatutoryOverride } from 'src/redux/hr/statutory-scheme-api';

import { Close } from '@mui/icons-material';
import {
  Box,
  Chip,
  Grid,
  Alert,
  Button,
  Drawer,
  Select,
  Switch,
  Divider,
  MenuItem,
  Skeleton,
  TextField,
  IconButton,
  InputLabel,
  Typography,
  FormControl,
  FormControlLabel,
} from '@mui/material';

import { formatEsiCurrency } from './esi-statutory-utils';
import { StatutoryProfileEditor } from '../../employee/statutory-profile-editor';
import { useEsiEnrollment, type EsiEnrollmentDrawerProps } from './use-esi-enrollment';

const overrideLabels: Record<EsiStatutoryOverride['overrideType'], string> = {
  ForceCovered: 'Forced covered',
  ForceNotCovered: 'Forced not covered',
  EmployeeAmount: 'Staff amount',
  EmployerAmount: 'Employer amount',
};

export function EsiEnrollmentDrawer(props: EsiEnrollmentDrawerProps) {
  const {
    employee,
    open,
    onSaved,
    canManageEnrollment,
    canApproveOverride,
    onAddOverride,
    showStatutoryEditor = true,
  } = props;
  const {
    employeeId,
    enrollmentQuery,
    overridesQuery,
    enrollmentData,
    updateState,
    form,
    setForm,
    statutoryState,
    setStatutoryState,
    busy,
    requestNavigation,
    confirmation,
    close,
    showPwdRelief,
    formInvalid,
    save,
  } = useEsiEnrollment(props);
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={close}
      slotProps={{
        paper: {
          sx: { width: { xs: '100%', sm: 520 }, maxWidth: '100vw' },
        },
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0 }}>
        <Box
          sx={{
            flexShrink: 0,
            px: 2.5,
            py: 2,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 2,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box minWidth={0}>
            <Typography variant="h6">Staff ESIC details</Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              {employee?.employeeName}
              {employee?.employeeIdentifier ? ` · ${employee.employeeIdentifier}` : ''}
            </Typography>
          </Box>
          <IconButton
            aria-label="Close staff ESIC details"
            disabled={busy}
            onClick={close}
            sx={{ width: 44, height: 44 }}
          >
            <Close />
          </IconButton>
        </Box>

        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            p: 2.5,
            display: 'grid',
            alignContent: 'start',
            gap: 2.5,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
          }}
        >
          {employee?.statutoryWages !== undefined && (
            <Box>
              <Typography variant="subtitle1" gutterBottom>
                Contribution details
              </Typography>
              <Grid container spacing={1.25}>
                {[
                  ['Coverage', employee?.coverageDecisionLabel || 'Not available'],
                  ['Salary used for ESIC', formatEsiCurrency(employee?.statutoryWages || 0)],
                  ['Staff deduction', formatEsiCurrency(employee?.employeeContribution || 0)],
                  ['Employer contribution', formatEsiCurrency(employee?.employerContribution || 0)],
                ].map(([label, value]) => (
                  <Grid key={label} size={{ xs: 6 }}>
                    <Typography variant="caption" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {value}
                    </Typography>
                  </Grid>
                ))}
              </Grid>
            </Box>
          )}

          {employee?.statutoryWages !== undefined && <Divider />}

          {showStatutoryEditor && open && employeeId && (
            <Box sx={{ mb: 2 }}>
              <StatutoryProfileEditor
                employeeId={employeeId}
                guardNavigation={false}
                onEditorStateChange={setStatutoryState}
                onSaved={() => {
                  enrollmentQuery.refetch();
                  onSaved?.();
                }}
              />
            </Box>
          )}
          <Box>
            <Typography variant="subtitle1" gutterBottom>
              Coverage details
            </Typography>
            {!enrollmentData && enrollmentQuery.isFetching ? (
              <Box display="grid" gap={1}>
                <Skeleton height={56} />
                <Skeleton height={56} />
                <Skeleton height={56} />
              </Box>
            ) : null}
            {enrollmentQuery.isError ? (
              <Alert
                severity="error"
                action={
                  <Button size="small" onClick={() => enrollmentQuery.refetch()}>
                    Retry
                  </Button>
                }
              >
                Enrollment details could not be loaded.
              </Alert>
            ) : null}
            {enrollmentData ? (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth size="small" disabled={!canManageEnrollment || busy}>
                    <InputLabel>Wage ceiling category</InputLabel>
                    <Select
                      label="Wage ceiling category"
                      value={form.wageCeilingCategory}
                      onChange={(event) => {
                        const wageCeilingCategory = event.target
                          .value as EsiEnrollment['wageCeilingCategory'];
                        setForm((current) => ({
                          ...current,
                          wageCeilingCategory,
                          ...(wageCeilingCategory === 'Standard'
                            ? {
                                employerShareReliefEligible: false,
                                employerShareReliefFrom: '',
                                employerShareReliefTo: '',
                                disabilityEvidenceReference: '',
                              }
                            : {}),
                        }));
                      }}
                    >
                      <MenuItem value="Standard">Standard</MenuItem>
                      <MenuItem value="PersonWithDisability">Person with disability</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                {showPwdRelief ? (
                  <>
                    <Grid size={{ xs: 12 }}>
                      <FormControlLabel
                        disabled={!canManageEnrollment || busy}
                        control={
                          <Switch
                            checked={form.employerShareReliefEligible}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                employerShareReliefEligible: event.target.checked,
                              }))
                            }
                          />
                        }
                        label="Employer-share relief applies"
                      />
                    </Grid>
                    {form.employerShareReliefEligible ? (
                      <>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField
                            fullWidth
                            required
                            disabled={!canManageEnrollment || busy}
                            type="date"
                            label="Relief from"
                            value={form.employerShareReliefFrom}
                            error={!form.employerShareReliefFrom}
                            slotProps={{ inputLabel: { shrink: true } }}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                employerShareReliefFrom: event.target.value,
                              }))
                            }
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField
                            fullWidth
                            disabled={!canManageEnrollment || busy}
                            type="date"
                            label="Relief to"
                            value={form.employerShareReliefTo}
                            slotProps={{ inputLabel: { shrink: true } }}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                employerShareReliefTo: event.target.value,
                              }))
                            }
                          />
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                          <TextField
                            fullWidth
                            required
                            disabled={!canManageEnrollment || busy}
                            label="Disability evidence reference"
                            value={form.disabilityEvidenceReference}
                            error={!form.disabilityEvidenceReference?.trim()}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                disabilityEvidenceReference: event.target.value,
                              }))
                            }
                          />
                        </Grid>
                      </>
                    ) : null}
                  </>
                ) : null}

                <Grid size={{ xs: 12 }}>
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    disabled={!canManageEnrollment || busy}
                    label="Notes"
                    value={form.statusReason}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, statusReason: event.target.value }))
                    }
                  />
                </Grid>
              </Grid>
            ) : null}
          </Box>

          {onAddOverride && (
            <>
              <Divider />
              <Box>
                <Box display="flex" justifyContent="space-between" alignItems="center" gap={2}>
                  <Typography variant="subtitle1">Audited overrides</Typography>
                  {canApproveOverride ? (
                    <Button
                      onClick={() => requestNavigation(onAddOverride)}
                      disabled={busy}
                      size="small"
                    >
                      Add override
                    </Button>
                  ) : null}
                </Box>
                {overridesQuery.isFetching ? <Skeleton height={72} /> : null}
                {overridesQuery.isError ? (
                  <Alert severity="error">Override history could not be loaded.</Alert>
                ) : null}
                {!overridesQuery.isFetching &&
                !overridesQuery.isError &&
                !overridesQuery.data?.length ? (
                  <Typography variant="body2" color="text.secondary">
                    No audited overrides for this staff member.
                  </Typography>
                ) : null}
                <Box display="grid" gap={1} mt={1}>
                  {(overridesQuery.data || []).map((item) => (
                    <Box
                      key={item.id}
                      sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 1.5 }}
                    >
                      <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
                        <Chip size="small" label={overrideLabels[item.overrideType]} />
                        <Typography variant="caption" color="text.secondary">
                          {item.effectiveFrom.slice(0, 10)} to {item.effectiveTo.slice(0, 10)}
                        </Typography>
                      </Box>
                      <Typography variant="body2" mt={0.75}>
                        {item.reason}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            </>
          )}
        </Box>

        {canManageEnrollment ? (
          <Box
            sx={{
              flexShrink: 0,
              flexWrap: 'wrap',
              px: 2.5,
              py: 2,
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 1,
              borderTop: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              position: 'sticky',
              bottom: 0,
            }}
          >
            {statutoryState.dirty && (
              <Typography variant="caption" color="text.secondary" sx={{ width: 1 }}>
                Save registration details above before updating coverage.
              </Typography>
            )}
            <Button size="small" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button
              variant="contained"
              size="small"
              onClick={save}
              disabled={
                formInvalid ||
                busy ||
                statutoryState.dirty ||
                !enrollmentData ||
                enrollmentQuery.isError
              }
            >
              {updateState.isLoading ? 'Saving…' : 'Save enrollment'}
            </Button>
          </Box>
        ) : null}
      </Box>
      {confirmation}
    </Drawer>
  );
}
