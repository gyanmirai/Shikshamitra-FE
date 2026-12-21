import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import CustomSelect from 'src/components/custom-select';
import FileUploader from 'src/components/custom-upload';
import ShakingTextField from 'src/components/shaking-text-field';
import { DialogScrollContent } from 'src/components/customDialog';
import { EmployeeStatusType } from 'src/enums/employee-status-type';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { HrSetupLink, HrSetupRefresh } from 'src/screens/hr/recovery/hr-setup-controls';
import {
  Box,
  Grid,
  Chip,
  Stack,
  Alert,
  Switch,
  Button,
  Backdrop,
  TextField,
  Typography,
  DialogActions,
  CircularProgress,
  FormControlLabel,
} from '@mui/material';

import { useLeaveRequestForm, type AddLeaveRequestProps } from './use-leave-request-form';
import {
  type EmployeeOption,
  HALF_DAY_SESSION_OPTIONS,
  buildEmployeeSelectOptions,
} from './leave-request.utils';

type EmployeeSearchResult = Omit<EmployeeOption, 'label'> & { fullName: string; employeeIdentifier?: string | null };

const AddLeaveRequest = (props: AddLeaveRequestProps) => {
  const { handleClose } = props;
  const {
    form,
    isSelfMode,
    getEmployees,
    shouldUseAdminSelectionRules,
    hasResolvedEffectivePreviewEmployee,
    isEffectivePreviewEmployeeResolutionBlocked,
    effectivePolicyPreview,
    hasBlockingEffectivePolicyState,
    effectivePolicyError,
    hasNoAllowedPaidTypes,
    refetchEffectivePolicy,
    visiblePaidTypeOptions,
    isEffectivePolicyFetching,
    policyBlocker,
    unavailable,
    hasLeaveNoticePeriodError,
    leaveNoticePeriodMessage,
    requestedUnits,
    leaveBalanceWarning,
    halfDayCapability,
    shiftRelativeEnabled,
    shiftPreviewQuery,
    halfDayPreview,
    isLeaveRequestSubmitting,
  } = useLeaveRequestForm(props);
  const {
    initialValues,
    errors,
    touched,
    setValues,
    setFieldValue,
    setFieldTouched,
    values,
    handleSubmit,
    resetForm,
    isSubmitting,
  } = form;
  const submitDisabled = isLeaveRequestSubmitting || hasLeaveNoticePeriodError;
  const halfDaySessionError = touched.halfDaySession ? errors.halfDaySession : undefined;
  const shiftHalfError = touched.shiftHalf ? errors.shiftHalf : undefined;
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!submitDisabled) handleSubmit(event);
      }}
      sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}
    >
      <Backdrop
        open={isLeaveRequestSubmitting}
        sx={{
          zIndex: (theme) => theme.zIndex.modal + 1,
          color: 'primary.main',
          backgroundColor: 'rgba(255, 255, 255, 0.45)',
          backdropFilter: 'blur(2px)',
        }}
      >
        <Stack spacing={1.5} alignItems="center">
          <CircularProgress color="inherit" />
          <Typography variant="body2" fontWeight={600} color="text.primary">
            Submitting...
          </Typography>
        </Stack>
      </Backdrop>
      <DialogScrollContent>
        <BackPopUpChecked initialValues={initialValues} currentValues={values}>
          <Grid container spacing={3}>
            {!isSelfMode && (
              <Grid size={{ xs: 12 }}>
                <ShakingTextField error={!!touched.employee && !!errors.employee}>
                  <PaginatedSearchSelect
                    label="Staff *"
                    fetchOptions={async (query, page) => {
                      if (page > 1) return { data: [], hasMore: false };
                      const res = await getEmployees({
                        page: 1,
                        pageSize: 500,
                        search: query,
                        status: EmployeeStatusType.Active,
                      }).unwrap();
                      const items: EmployeeOption[] = (
                        Array.isArray(res) ? res : res?.items || []
                      ).map((item: EmployeeSearchResult) => ({
                        label: item.employeeIdentifier ? `${item.fullName} (${item.employeeIdentifier})` : item.fullName,
                        id: item.id,
                        status: item.status ?? item.employeeStatusType,
                      }));
                      return {
                        data: buildEmployeeSelectOptions(items, shouldUseAdminSelectionRules),
                        hasMore: false,
                      };
                    }}
                    value={values.employee}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    renderOption={(prop, option) => (
                      <li {...prop} key={option.id}>
                        {option.label}
                      </li>
                    )}
                    getOptionLabel={(option) => option?.label || ''}
                    minChars={0}
                    onChange={(_, value) => setFieldValue('employee', value)}
                    debounceMs={400}
                    error={!!touched.employee && !!errors.employee}
                    helperText={(touched.employee && (errors.employee as string)) || 'Search by staff name or code.'}
                    size="small"
                  />
                </ShakingTextField>
              </Grid>
            )}

            {hasResolvedEffectivePreviewEmployee ? (
              <Grid size={{ xs: 12 }}>
                <Stack spacing={1}>
                  {isEffectivePreviewEmployeeResolutionBlocked ? (
                    <Alert severity="warning">
                      Resolving staff profile for leave policy preview. Please wait.
                    </Alert>
                  ) : null}
                  {effectivePolicyPreview?.leavePolicy ? (
                    <Chip
                      size="small"
                      color="primary"
                      variant="outlined"
                      sx={{ alignSelf: 'flex-start' }}
                      label={`Effective leave policy: ${
                        effectivePolicyPreview.leavePolicy.name ||
                        effectivePolicyPreview.leavePolicy.policyTitle ||
                        effectivePolicyPreview.leavePolicy.title ||
                        '-'
                      }`}
                    />
                  ) : null}
                  {hasBlockingEffectivePolicyState ? (
                    <Alert severity="warning">
                      No effective leave policy is assigned to this staff member for the selected
                      date.
                      <HrSetupLink setup="assignments" disabled={isSubmitting} />
                      <HrSetupRefresh
                        refresh={() => refetchEffectivePolicy().unwrap()}
                        disabled={isSubmitting}
                      />
                    </Alert>
                  ) : null}
                  {effectivePolicyError ? (
                    <Alert severity="warning">
                      Could not resolve the staff leave policy. Resolve the effective leave policy
                      before submitting.
                      <HrSetupRefresh
                        refresh={() => refetchEffectivePolicy().unwrap()}
                        disabled={isSubmitting}
                      />
                    </Alert>
                  ) : null}
                  {hasNoAllowedPaidTypes ? (
                    <Alert severity="warning">
                      The effective leave policy has no active paid or unpaid buckets for the
                      selected date.
                      <HrSetupLink setup="leave" disabled={isSubmitting} />
                      <HrSetupRefresh
                        refresh={() => refetchEffectivePolicy().unwrap()}
                        disabled={isSubmitting}
                      />
                    </Alert>
                  ) : null}
                </Stack>
              </Grid>
            ) : null}

            <Grid size={{ xs: 12 }}>
              <ShakingTextField error={!!touched.paidType && !!errors.paidType}>
                <CustomSelect
                  isLoading={
                    isEffectivePreviewEmployeeResolutionBlocked || isEffectivePolicyFetching
                  }
                  options={
                    unavailable
                      ? [
                          ...visiblePaidTypeOptions,
                          {
                            id: values.paidType,
                            name: 'Previously selected leave type (unavailable)',
                          },
                        ]
                      : visiblePaidTypeOptions
                  }
                  disabledValues={unavailable ? [values.paidType] : []}
                  label="Paid Type *"
                  value={values.paidType}
                  name="paidType"
                  valueKey="id"
                  disabled={Boolean(policyBlocker)}
                  labelKey="name"
                  error={!!touched.paidType && !!errors.paidType}
                  helperText={(touched.paidType && errors.paidType) || ''}
                  onChange={(value) => {
                    const paidType = typeof value === 'string' ? value : '';
                    setFieldValue('paidType', paidType);
                  }}
                />
              </ShakingTextField>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <ShakingTextField
                error={hasLeaveNoticePeriodError || (!!touched.startDate && !!errors.startDate)}
              >
                <DatePicker
                  label="Start Date *"
                  value={values.startDate}

                  format="DD/MM/YYYY"
                  disablePast
                  onChange={(value) => {
                    setFieldValue('startDate', value);
                    if (values.halfDay) {
                      setFieldValue('endDate', value);
                    }
                  }}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      size: 'small',
                      error:
                        hasLeaveNoticePeriodError || (!!touched.startDate && !!errors.startDate),
                      helperText: hasLeaveNoticePeriodError
                        ? leaveNoticePeriodMessage
                        : touched.startDate && (errors.startDate as string),
                    },
                  }}
                />
              </ShakingTextField>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <ShakingTextField error={!!touched.endDate && !!errors.endDate}>
                <DatePicker
                  label="End Date *"
                  value={values.endDate}
                  disabled={values.halfDay}
                  format="DD/MM/YYYY"
                  disablePast
                  minDate={values.startDate || undefined}
                  onChange={(value) => setFieldValue('endDate', value)}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      size: 'small',
                      error: !!touched.endDate && !!errors.endDate,
                      helperText: touched.endDate && (errors.endDate as string),
                    },
                  }}
                />
              </ShakingTextField>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                justifyContent="space-between"
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  px: 1.5,
                  py: 1,
                }}
              >
                <FormControlLabel
                  control={
                    <Switch
                      checked={values.halfDay}

                      onChange={(event) => {
                        const { checked } = event.target;
                        setValues((previous) => ({
                          ...previous,
                          halfDay: checked,
                          halfDaySession: checked ? previous.halfDaySession : null,
                          shiftHalf: checked ? previous.shiftHalf : null,
                          endDate:
                            checked && previous.startDate ? previous.startDate : previous.endDate,
                        }));
                        if (!checked) {
                          setFieldTouched('halfDaySession', false, false);
                          setFieldTouched('shiftHalf', false, false);
                        }
                      }}
                    />
                  }
                  label="Half day"
                />
                <Typography variant="body2" color="text.secondary">
                  Estimated requested days: {requestedUnits} (final days checked on submission)
                </Typography>
              </Stack>
            </Grid>

            {values.halfDay && shiftRelativeEnabled && (
              <Grid size={{ xs: 12 }}>
                <ShakingTextField error={Boolean(shiftHalfError)}>
                  <CustomSelect
                    name="shiftHalf"
                    label="Half of the shift"
                    value={values.shiftHalf ?? ''}
                    options={[
                      { id: 'first', name: 'First half' },
                      { id: 'second', name: 'Second half' },
                    ]}
                    valueKey="id"
                    labelKey="name"
                    required
                    fullWidth
                    size="small"
                    disabled={isLeaveRequestSubmitting}
                    error={Boolean(shiftHalfError)}
                    helperText={shiftHalfError}
                    onBlur={() => setFieldTouched('shiftHalf')}
                    onChange={(value) =>
                      setFieldValue('shiftHalf', value === 'first' || value === 'second' ? value : null)
                    }
                  />
                </ShakingTextField>
                {shiftPreviewQuery.isFetching ? (
                  <Typography role="status" variant="body2" color="text.secondary">
                    Loading shift hours…
                  </Typography>
                ) : shiftPreviewQuery.isError ? (
                  <Alert severity="warning" action={<Button onClick={() => shiftPreviewQuery.refetch()}>Retry</Button>}>
                    Shift hours are unavailable for this date.
                  </Alert>
                ) : halfDayPreview ? (
                  <Typography variant="body2" color="text.secondary" aria-live="polite">
                    Leave {halfDayPreview.leaveStart} to {halfDayPreview.leaveEnd}.
                    {' '}Expected work {halfDayPreview.expectedWorkStart} to {halfDayPreview.expectedWorkEnd}
                    {' '}({halfDayPreview.schoolTimeZoneId}).
                  </Typography>
                ) : null}
              </Grid>
            )}
            {values.halfDay && !shiftRelativeEnabled && !halfDayCapability.isFetching && !halfDayCapability.isError && (
              <Grid size={{ xs: 12 }}>
                <ShakingTextField error={Boolean(halfDaySessionError)}>
                  <CustomSelect
                    name="halfDaySession"
                    label="Half-day session"
                    value={values.halfDaySession ?? ''}
                    options={HALF_DAY_SESSION_OPTIONS}
                    valueKey="id"
                    labelKey="name"
                    required
                    fullWidth
                    size="small"
                    disabled={isLeaveRequestSubmitting}
                    error={Boolean(halfDaySessionError)}
                    helperText={halfDaySessionError}
                    onBlur={() => setFieldTouched('halfDaySession')}
                    onChange={(value) => {
                      const selected = HALF_DAY_SESSION_OPTIONS.find(
                        ({ id }) => id === Number(value)
                      );
                      setFieldValue('halfDaySession', selected?.id ?? null);
                    }}
                  />
                </ShakingTextField>
              </Grid>
            )}
            {values.halfDay && halfDayCapability.isError && (
              <Grid size={{ xs: 12 }}>
                <Alert severity="warning" action={<Button onClick={() => halfDayCapability.refetch()}>Retry</Button>}>
                  Leave settings are unavailable.
                </Alert>
              </Grid>
            )}

            {leaveBalanceWarning ? (
              <Grid size={{ xs: 12 }}>
                <Alert severity="warning">{leaveBalanceWarning}</Alert>
              </Grid>
            ) : null}

            <Grid size={{ xs: 12 }}>
              <ShakingTextField error={touched.reason && Boolean(errors.reason)}>
                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  name="reason"
                  label="Reason for leave *"
                  value={values.reason}
                  onChange={(e) => setFieldValue('reason', e.target.value)}

                  error={touched.reason && Boolean(errors.reason)}
                  helperText={touched.reason && errors.reason}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FileUploader
                value={values.docs}
                multiple={false}
                onChange={(value) => {
                  setFieldValue('docs', value);
                }}
                primaryText="Upload Supporting Document"
                secondaryText="Accepted: PNG, JPG, PDF (max 5MB)"
              />
            </Grid>
          </Grid>
        </BackPopUpChecked>
      </DialogScrollContent>
      <DialogActions>
        <Button
          variant="outlined"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          disabled={isLeaveRequestSubmitting}
          onClick={(e) => {
            handleClose?.(e, false);
            resetForm();
          }}
        >
          Cancel
        </Button>
        <Button
          loading={isLeaveRequestSubmitting}
          startIcon={<Iconify icon={GlobalIcons.submit} width={20} height={20} />}
          disabled={submitDisabled}
          type="submit"
          size="small"
          variant="contained"
        >
          Submit
        </Button>
      </DialogActions>
    </Box>
  );
};

export default AddLeaveRequest;
