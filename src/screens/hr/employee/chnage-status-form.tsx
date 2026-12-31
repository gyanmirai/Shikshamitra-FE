import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import React, { useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LoadingButton } from 'src/components/loading-button';
import { DialogScrollContent } from 'src/components/customDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { EmployeeStatusType } from 'src/enums/employee-status-type';
import { useGetStaffExitImpactQuery } from 'src/redux/hr/staff-exit-api';
import { useGetEmployeeActivationReadinessQuery } from 'src/redux/hr/compensation-revision-api';
import {
  useUpdateEmployeeStatusMutation,
  useGetEmployeeStatusDeactivationCheckQuery,
} from 'src/redux/hr/employeeApi';
import {
  Box,
  Alert,
  Stack,
  Dialog,
  Button,
  TextField,
  IconButton,
  Typography,
  Autocomplete,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { HrSetupLink } from '../recovery/hr-setup-controls';
import { normalizeHrFailure } from '../recovery/hr-failure';
import { StaffExitImpactNotice } from './staff-exit-impact-notice';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';
import { StaffLibraryClearanceNotice } from './StaffLibraryClearanceNotice';
import {
  getEmployeeStatusOptions,
  isTerminalEmployeeStatus,
  activationBlockerMessage,
  isNonActiveEmployeeStatus,
  createChangeStatusValidationSchema,
} from './change-status-utils';

function errorFields(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? { ...value } : {};
}

const MANAGER_DEACTIVATION_WARNING =
  'This staff member is currently assigned as a Reporting Manager for active staff members. Please assign a new manager to their team before making this staff member inactive.';

const MANAGER_DEACTIVATION_CHECK_ERROR =
  'Unable to verify reporting-manager assignments. Please try again.';

const REPORTING_MANAGER_ACTIVE_REPORTS_ERROR_CODE = 'HR:Employee:010032';

const ChangeStatusForm = ({
  handleClose,
  employeeId,
  status,
  employeeName,
  lastWorkingDay,
  awaitingRehireApproval,
  joiningDate,
  onStatusUpdated,
}: {
  handleClose: () => void;
  employeeId: string;
  status: EmployeeStatusType;
  employeeName: string;
  lastWorkingDay?: string;
  awaitingRehireApproval?: boolean;
  joiningDate?: string;
  onStatusUpdated?: () => void;
}) => {
  const options = getEmployeeStatusOptions(status);
  const exited = isTerminalEmployeeStatus(status);
  const today = dayjs(indiaToday());
  const defaultEffectiveDate =
    lastWorkingDay &&
    dayjs(lastWorkingDay).isValid() &&
    !dayjs(lastWorkingDay).isAfter(today, 'day')
      ? dayjs(lastWorkingDay)
      : today;
  const [warningOpen, setWarningOpen] = useState(false);
  const [activationError, setActivationError] = useState('');
  const [rejectedBlockers, setRejectedBlockers] = useState<string[]>([]);
  const [requiresActivationRecheck, setRequiresActivationRecheck] = useState(false);
  const [updateStatus, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEmployeeStatusMutation,
    popupConfig: { error: false },
  });
  const formik = useFormik<{
    status: { label: EmployeeStatusType | string; value: number; description: string };
    effectiveDate: Dayjs | null;
    remarks: string;
  }>({
    validateOnMount: true,
    initialValues: {
      status: { label: EmployeeStatusType[status || 0], value: status, description: '' },
      effectiveDate: status === EmployeeStatusType.Active ? null : defaultEffectiveDate,
      remarks: '',
    },
    validationSchema: createChangeStatusValidationSchema(joiningDate),
    onSubmit: async (values) => {
      if (disableStatusUpdate) return;
      setActivationError('');
      try {
        await updateStatus({
          id: employeeId,
          body: {
            employeeStatusType: values.status.value,
            remarks: values.remarks,
            effectiveDate:
              values.status.value === EmployeeStatusType.Active
                ? null
                : values.effectiveDate?.format('YYYY-MM-DD'),
          },
        }).unwrap();
        onStatusUpdated?.();
        handleClose();
        shikshaMitraToast.success({
          message: `Status updated to ${EmployeeStatusType[values.status.value]} for ${employeeName}.`,
          compact: true,
        });
      } catch (error) {
        const response = errorFields(error);
        const data = errorFields(response.data);
        const failure = errorFields(data.error);
        const knownReportingManagerBlock =
          data.code === REPORTING_MANAGER_ACTIVE_REPORTS_ERROR_CODE ||
          failure.code === REPORTING_MANAGER_ACTIVE_REPORTS_ERROR_CODE ||
          String(data.message || response.error || '').includes(
            REPORTING_MANAGER_ACTIVE_REPORTS_ERROR_CODE
          );

        if (knownReportingManagerBlock) {
          setWarningOpen(true);
          return;
        }

        setActivationError(normalizeHrFailure(error).message);
        if (
          values.status.value === EmployeeStatusType.Active &&
          status !== EmployeeStatusType.Active
        ) {
          const details = errorFields(failure.data);
          setRequiresActivationRecheck(true);
          setRejectedBlockers(
            failure?.code === 'HR:Employee:010201' &&
              details?.employeeId === employeeId &&
              Array.isArray(details.blockerCodes)
              ? details.blockerCodes
                  .filter(
                    (code: unknown): code is string =>
                      typeof code === 'string' && /^[A-Z][A-Z_]{1,79}$/.test(code)
                  )
                  .slice(0, 20)
              : []
          );
          await recheckActivation();
        }
      }
    },
  });
  const theme = useTheme();
  const selectedStatus = formik.values.status?.value;
  const activating =
    selectedStatus === EmployeeStatusType.Active && status !== EmployeeStatusType.Active;
  const activation = useGetEmployeeActivationReadinessQuery(employeeId, {
    skip: !activating || !employeeId,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const activationBlocked =
    activating &&
    (requiresActivationRecheck ||
      activation.isFetching ||
      activation.isError ||
      !activation.currentData?.canActivate);
  const recheckActivation = async () => {
    try {
      const result = await activation.refetch();
      if (result?.data && !result.error) {
        setRejectedBlockers([]);
        setRequiresActivationRecheck(false);
      }
    } catch {
      setRequiresActivationRecheck(true);
    }
  };
  const isNonActiveSelected = isNonActiveEmployeeStatus(selectedStatus);
  const {
    data: deactivationCheck,
    currentData: currentDeactivationCheck,
    isLoading: deactivationCheckLoading,
    isFetching: deactivationCheckFetching,
    isError: deactivationCheckError,
  } = useGetEmployeeStatusDeactivationCheckQuery(employeeId, {
    skip: !employeeId || !isNonActiveSelected,
    refetchOnMountOrArgChange: true,
  });
  const isCheckingManagerReports = isNonActiveSelected
    ? deactivationCheckLoading || deactivationCheckFetching
    : false;
  const hasDeactivationCheckError = isNonActiveSelected && deactivationCheckError;
  const hasActiveReports =
    isNonActiveSelected &&
    !isCheckingManagerReports &&
    !hasDeactivationCheckError &&
    deactivationCheck?.canDeactivate === false;
  const exitDay =
    !exited &&
    isTerminalEmployeeStatus(selectedStatus) &&
    formik.values.effectiveDate?.isValid() &&
    !formik.errors.effectiveDate
      ? formik.values.effectiveDate.format('YYYY-MM-DD')
      : undefined;
  const exitImpact = useGetStaffExitImpactQuery(
    { employeeId, lastDay: exitDay ?? '' },
    { skip: !employeeId || !exitDay, refetchOnMountOrArgChange: true }
  );
  const exitImpactPending = Boolean(exitDay) && (exitImpact.isFetching || exitImpact.isError);
  const disableStatusUpdate =
    exitImpactPending ||
    exited || hasActiveReports || isCheckingManagerReports || hasDeactivationCheckError || activationBlocked;

  useEffect(() => {
    if (hasActiveReports) {
      setWarningOpen(true);
      return;
    }

    if (hasDeactivationCheckError || !isNonActiveSelected || deactivationCheck?.canDeactivate) {
      setWarningOpen(false);
    }
  }, [
    deactivationCheck?.canDeactivate,
    hasActiveReports,
    hasDeactivationCheckError,
    isNonActiveSelected,
  ]);

  return (
    <>
      <DialogScrollContent>
        <Stack spacing={2}>
          <Autocomplete
            disabled={exited}
            options={options}
            value={formik.values.status}
            onChange={(_, newValue) => {
              if (!newValue) {
                return;
              }

              formik.setValues(
                {
                  ...formik.values,
                  status: newValue,
                  effectiveDate:
                    newValue.value === EmployeeStatusType.Active
                      ? null
                      : formik.values.effectiveDate || defaultEffectiveDate,
                },
                true
              );
            }}
            size="small"
            disableClearable
            getOptionLabel={(option) => String(option.label)}
            renderOption={(props, option) => {
              const { key, ...optionProps } = props as typeof props & { key: React.Key };
              return (
                <Box
                  component="li"
                  key={key}
                  {...optionProps}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}
                >
                  {option.label}
                  <Box sx={{ marginLeft: 'auto' }}>
                    <CustomTooltip title={option.description} placement="right">
                      <IconButton
                        size="small"
                        sx={{
                          color:
                            option.value === EmployeeStatusType.Active
                              ? theme.palette.success.main
                              : option.value === EmployeeStatusType.Inactive
                                ? theme.palette.error.main
                                : option.value === EmployeeStatusType.Left
                                  ? theme.palette.info.main
                                  : option.value === EmployeeStatusType.Retired
                                    ? theme.palette.grey[500]
                                    : theme.palette.grey[500],
                        }}
                      >
                        <Iconify icon="mdi:information" width={20} />
                      </IconButton>
                    </CustomTooltip>
                  </Box>
                </Box>
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                label="Select Status"
                fullWidth
                error={formik.touched.status && Boolean(formik.errors.status)}
                helperText={formik.touched.status && formik.errors.status?.value}
              />
            )}
          />
          {isTerminalEmployeeStatus(formik.values.status.value) && (
            <Alert severity="warning">
              {exited
                ? 'This staff member has left or retired. Their employment status is final.'
                : 'This will disable sign-in immediately and record the last working day in the Service Book. A later correction needs a second person’s approval in the Service Book. Complete clearance separately.'}
            </Alert>
          )}
          {selectedStatus === EmployeeStatusType.Inactive && (
            <Alert severity="warning">
              {status === EmployeeStatusType.Inactive
                ? 'Saving Inactive turns off sign-in until this staff member is marked Active.'
                : 'This will turn off sign-in and end open sessions immediately. Marking this staff member Active again turns sign-in back on.'}
            </Alert>
          )}
          {formik.values.status.value !== EmployeeStatusType.Active && (
            <DatePicker
              label="Effective Date"
              maxDate={today}
              minDate={joiningDate ? dayjs(joiningDate.slice(0, 10)) : undefined}
              format="DD-MM-YYYY"
              value={formik.values.effectiveDate}
              onChange={(newValue) => {
                formik.setFieldTouched('effectiveDate', true, false);
                formik.setFieldValue('effectiveDate', newValue);
              }}
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  error: formik.touched.effectiveDate && Boolean(formik.errors.effectiveDate),
                  helperText:
                    formik.touched.effectiveDate && typeof formik.errors.effectiveDate === 'string'
                      ? formik.errors.effectiveDate
                      : 'Applies to Inactive, Left and Retired statuses.',
                },
              }}
            />
          )}
          {exitDay && (
            <StaffExitImpactNotice
              impact={exitImpact.currentData}
              isFetching={exitImpact.isFetching}
              isError={exitImpact.isError}
              onRetry={exitImpact.refetch}
            />
          )}
          <TextField
            fullWidth
            size="small"
            label="Remarks"
            name="remarks"
            value={formik.values.remarks}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={Boolean(formik.errors.remarks)}
            helperText={formik.errors.remarks}
            multiline
            rows={4}
          />
          {hasDeactivationCheckError && (
            <Alert severity="error" variant="outlined">
              {MANAGER_DEACTIVATION_CHECK_ERROR}
            </Alert>
          )}
          {isCheckingManagerReports && (
            <Typography color="text.secondary" variant="body2" role="status">
              Checking reporting-manager assignments…
            </Typography>
          )}
          {!isCheckingManagerReports &&
            !hasDeactivationCheckError &&
            (formik.values.status.value === EmployeeStatusType.Left ||
              formik.values.status.value === EmployeeStatusType.Retired) && (
              <StaffLibraryClearanceNotice check={currentDeactivationCheck} />
            )}
          {activating && (
            <Alert severity={activation.isError ? 'error' : 'warning'} variant="outlined">
              <Stack spacing={1}>
                {awaitingRehireApproval && (
                  <Typography variant="body2">
                    This is a new employment period. Activating this returning staff member approves
                    any pending sign-in access. Confirm their new payroll setup and permissions first.
                  </Typography>
                )}
                <Typography variant="body2">
                  {activation.isFetching
                    ? 'Checking activation requirements…'
                    : activation.isError
                      ? 'Unable to check activation requirements. Retry before activating this staff member.'
                      : requiresActivationRecheck
                        ? 'Recheck activation requirements before trying again. The staff member remains inactive.'
                        : activation.currentData?.canActivate
                          ? 'The current activation checks pass. The server will validate again when you update the status.'
                          : 'This staff member remains inactive until the required salary and statutory setup is complete.'}
                </Typography>
                {rejectedBlockers.length > 0 && (
                  <Typography variant="body2">
                    The last activation attempt reported these requirements. Recheck after
                    completing setup.
                  </Typography>
                )}
                {(rejectedBlockers.length
                  ? rejectedBlockers
                  : !activation.isFetching && !activation.isError
                    ? (activation.currentData?.blockerCodes ?? [])
                    : []
                ).map((code) => (
                  <Box key={code}>
                    <Typography variant="body2">{activationBlockerMessage(code)}</Typography>
                    <HrSetupLink
                      setup={
                        code.startsWith('ESI_') && code !== 'ESI_POLICY_REQUIRED'
                          ? 'staffPayroll'
                          : 'salary'
                      }
                      employeeId={employeeId}
                    />
                  </Box>
                ))}
                <Button
                  size="small"
                  disabled={activation.isFetching || isLoading}
                  onClick={recheckActivation}
                >
                  Recheck activation requirements
                </Button>
                <Typography variant="caption">
                  Setup opens in a new tab. Return here and recheck before activating.
                </Typography>
              </Stack>
            </Alert>
          )}
          {activationError && (
            <Alert severity="error" variant="outlined">
              {activationError}
            </Alert>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button
          variant="outlined"
          onClick={handleClose}
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <LoadingButton
          data-testid="hr-employee-status-update-button"
          startIcon={<Iconify icon={GlobalIcons.edit} width={16} height={16} />}
          loading={isLoading || formik.isSubmitting}
          disabled={disableStatusUpdate || !formik.isValid || formik.isSubmitting}
          variant="contained"
          type="submit"
          size="small"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            formik.handleSubmit();
          }}
        >
          Update
        </LoadingButton>
      </DialogActions>
      <Dialog
        data-testid="hr-employee-manager-deactivation-warning-dialog"
        open={warningOpen}
        onClose={() => setWarningOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <Box sx={{ px: 2, py: 1.75, borderBottom: (t) => `1px solid ${t.palette.divider}` }}>
          <Typography variant="h6" fontWeight={700}>
            Cannot Deactivate Manager
          </Typography>
        </Box>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {MANAGER_DEACTIVATION_WARNING}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" size="small" onClick={() => setWarningOpen(false)}>
            OK
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ChangeStatusForm;
