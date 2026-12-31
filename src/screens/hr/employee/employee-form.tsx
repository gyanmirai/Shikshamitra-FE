import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useDispatch, useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Alert, Button, Typography } from '@mui/material';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { HrSetupCoordinator } from 'src/screens/hr/setup/hr-setup-coordinator';

import { useStaffSteps } from './use-staff-steps';
import { FormSlider } from './employee-form-slider';
import { SyncReduxDirty } from './sync-employee-dirty';
import { getEmployeeUserId } from './employee-form-steps';
import { payrollDetailsAccess } from './payroll-profile-utils';
import { PayrollProfileWorkspace } from './payroll-profile-workspace';
import { useEmployeeFormCommands } from './use-employee-form-commands';
import { saveStaffSection, staffSaveFailure } from './save-staff-section';
import {
  PayrollEditDetails,
  type PayrollEditState,
  type PayrollEditHandle,
} from './payroll-edit-details';
import {
  validations,
  reportingManagerValidationSchema,
  getPersonalInformationValidationSchema,
} from './employee-form-validation';
import {
  payrollInitialValues,
  documentsInitialValues,
  employeeFormInitialValues,
  workExperienceInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  academicPermissionInitialValues,
  assignReportingManagerInitialValues,
} from './employee-form-initial-values';

import type { EmployeeEditRecord } from './types';
import type { EmployeeFormValues } from './employee-form-initial-values';
import type { StatutoryProfileEditHandle } from './statutory-profile-editor';

export { personalInformationInitialValues } from './personal-info-initial-values';

export {
  getEmployeeUserId,
  payrollInitialValues,
  documentsInitialValues,
  workExperienceInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  academicPermissionInitialValues,
  assignReportingManagerInitialValues,
};
const EmployeeForm = ({
  editData,
  handleClose,
  onCreated,
  initialStep = 0,
  onBusyChange,
  createOnly = false,
  previousEmployment,
}: {
  editData?: EmployeeEditRecord | null;
  handleClose: (event: null, submitted?: boolean) => void;
  onCreated?: (employee: { id: string; name: string }) => void;
  initialStep?: number;
  onBusyChange?: (busy: boolean) => void;
  createOnly?: boolean;
  previousEmployment?: { id: string; name: string; lastWorkingDay: string };
}) => {
  const dispatch = useDispatch();
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const [activeStep, setActiveStep] = useState(editData && initialStep === 5 ? 5 : 0);
  const [createdEmployeeId, setCreatedEmployeeId] = useState('');
  const savedEmployeeId = editData?.id || createdEmployeeId;
  const payrollEditRef = React.useRef<PayrollEditHandle>(null);
  const statutoryEditRef = React.useRef<StatutoryProfileEditHandle>(null);
  const [statutoryState, setStatutoryState] = useState({ dirty: false, busy: false });
  const [payrollSubmitting, setPayrollSubmitting] = useState(false);
  const [payrollState, setPayrollState] = useState<PayrollEditState>({
    dirty: false,
    busy: false,
    ready: false,
  });
  const canEditPayrollDetails = useSelector(
    (state: RootState) => payrollDetailsAccess(state.auth?.permissions).canEdit
  );
  const inlinePayroll = Boolean(savedEmployeeId && activeStep === 5);
  const payrollDirty = payrollState.dirty || statutoryState.dirty;
  const payrollBusy = payrollState.busy || statutoryState.busy;
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [pendingStep, setPendingStep] = useState<number | null>(null);
  const [saveError, setSaveError] = useState('');
  const [showSetupRecovery, setShowSetupRecovery] = useState(false);
  useEffect(() => {
    setSaveError('');
    setShowSetupRecovery(false);
  }, [activeStep, editData?.id]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [academicPermissionSubmitReady, setAcademicPermissionSubmitReady] = useState(false);
  const formikRef = React.useRef<FormikProps<EmployeeFormValues>>(null);
  const resetCurrentStepRef = React.useRef<(() => void) | null>(null);

  const commands = useEmployeeFormCommands({
    editData,
    previousEmploymentId: previousEmployment?.id,
    activeStep,
    currentYear,
    setCreatedEmployeeId,
  });
  const { allBoardsForAcademicPermission, academicPermissionBoardsFetching } = commands;
  const initialValues = useMemo(
    () => employeeFormInitialValues(editData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editData?.id]
  );
  const employeeValidations = useMemo(
    () => [
      getPersonalInformationValidationSchema({
        requirePhoto: false,
        afterExit: previousEmployment?.lastWorkingDay,
        requireIdentity: !(editData?.id || initialValues.employeeId),
      }),
      ...validations.slice(1, 6),
      reportingManagerValidationSchema,
      validations[7],
    ],
    [editData?.id, initialValues.employeeId, previousEmployment?.lastWorkingDay]
  );

  const [readyProfileStep, setReadyProfileStep] = useState<number | null>(null);
  const profileReadPending =
    activeStep === 7
      ? !academicPermissionSubmitReady ||
        academicPermissionBoardsFetching ||
        !allBoardsForAcademicPermission?.length
      : Boolean(editData?.id && !inlinePayroll && activeStep !== readyProfileStep);
  const handleSave = useCallback(
    async (
      isLastStep: boolean,
      values: EmployeeFormValues,
      formik: FormikProps<EmployeeFormValues>,
      setIsLoading: (val: boolean) => void,
      isSaveButton: boolean = false
    ) => {
      if (profileReadPending) {
        setIsLoading(false);
        return;
      }
      if (inlinePayroll) {
        setPayrollSubmitting(true);
        setIsLoading(true);
        onBusyChange?.(true);
        try {
          if (
            (!statutoryEditRef.current || (await statutoryEditRef.current.save())) &&
            (!canEditPayrollDetails || (await payrollEditRef.current?.save()))
          ) {
            dispatch(setIsChanges(false));
            if (!editData) setCompletedSteps((prev) => [...new Set([...prev, 5])]);
            if (!isSaveButton) setActiveStep(6);
          }
        } finally {
          setPayrollSubmitting(false);
          setIsLoading(false);
          onBusyChange?.(false);
        }
        return;
      }
      setSaveError('');
      setShowSetupRecovery(false);
      let resolvedEmployeeId: string;
      try {
        setIsLoading(true);
        const { baseline, message } = await saveStaffSection({
          step: activeStep,
          values,
          formik,
          editData,
          commands,
          saveInPlace: isSaveButton,
        });
        resolvedEmployeeId = baseline.employeeId;
        if (message) shikshaMitraToast.success({ message });
        if (!editData) {
          setCompletedSteps((prev) =>
            prev.includes(activeStep) ? prev : [...prev, activeStep].sort((a, b) => a - b)
          );
        }
        formik.resetForm({ values: baseline });

        if (!isSaveButton && !isLastStep) {
          // Read a fresh snapshot on return. An in-place save keeps the acknowledged
          // values so a delayed refetch cannot replace a newer draft.
          resetCurrentStepRef.current?.();
          setActiveStep(activeStep + 1);
        }
      } catch (error) {
        setIsLoading(false);
        const failure = staffSaveFailure(
          error,
          activeStep === 0 && !editData && !values.employeeId
        );
        setShowSetupRecovery(failure.showRecovery);
        setSaveError(failure.message);
        return;
      }
      if (isLastStep) {
        setIsSubmitted(true);
        if (!editData && resolvedEmployeeId && onCreated) {
          onCreated({
            id: resolvedEmployeeId,
            name: [values.firstName, values.middleName, values.lastName].filter(Boolean).join(' '),
          });
          return;
        }
        handleClose(null, true);
        return;
      }
      setIsLoading(false);
    },
    [
      activeStep,
      profileReadPending,
      inlinePayroll,
      canEditPayrollDetails,
      editData,
      commands,
      onBusyChange,
      dispatch,
      handleClose,
      onCreated,
      resetCurrentStepRef,
    ]
  );

  const navigation = useStaffSteps({
    activeStep,
    completedSteps,
    editing: Boolean(editData),
    createOnly,
    busy: inlinePayroll && (payrollBusy || payrollSubmitting),
    onNavigate: (step) => {
      if (inlinePayroll ? payrollDirty : isChanges) {
        setPendingStep(step);
        return;
      }
      resetCurrentStepRef.current?.();
      setActiveStep(step);
    },
  });
  useEffect(() => {
    if (inlinePayroll) onBusyChange?.(payrollBusy || payrollSubmitting);
  }, [inlinePayroll, payrollBusy, payrollSubmitting, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  const disableStepperSubmit = profileReadPending || (activeStep !== 7 && !isChanges);

  return (
    <>
      <CustomStepperWithFormik
        showSaveButton={
          !createOnly && !profileReadPending && (inlinePayroll ? payrollDirty : isChanges)
        }
        finalButtonLabel={previousEmployment ? 'Rehire Staff' : createOnly ? 'Add Staff' : undefined}
        saveAndNextButtonProps={
          profileReadPending
            ? { disabled: true }
            : inlinePayroll
              ? {
                  disabled: canEditPayrollDetails && !payrollState.ready,
                  loading: payrollBusy || payrollSubmitting,
                }
              : undefined
        }
        disableSubmit={disableStepperSubmit}
        key={editData?.id || 'new'}
        initialValues={initialValues}
        {...navigation}
        viewMode="vertical"
        activeStep={activeStep}
        completedSteps={!editData ? completedSteps : undefined}
        handleBack={() => navigation.onStepClick(activeStep - 1)}
        validationSchema={employeeValidations[activeStep]}
        isDisabledLabel={!editData}
        validateOnChange
        handleNext={handleSave}
        onSave={(last, values, formik, setLoading) =>
          handleSave(last, values, formik, setLoading, true)
        }
        renderItem={({ activeStep: step, formik }) => {
          formikRef.current = formik;
          return (
            <>
              <SyncReduxDirty
                formik={formik}
                dirtyOverride={inlinePayroll ? payrollDirty : undefined}
              />
              {previousEmployment && (
                <Alert severity="info" sx={{ m: 1 }}>
                  Start a new employment period for {previousEmployment.name}. Enter the same PAN,
                  Aadhaar and date of birth. Choose a joining date after {previousEmployment.lastWorkingDay}
                  {' '}and no later than today. Payroll and sign-in approval start fresh.
                </Alert>
              )}
              {inlinePayroll ? (
                <Box sx={{ p: { xs: 1, sm: 2 }, minWidth: 0 }}>
                  <PayrollProfileWorkspace
                    employeeId={savedEmployeeId}
                    employeeName={
                      editData?.fullName ||
                      [formik.values.firstName, formik.values.lastName].filter(Boolean).join(' ')
                    }
                    origin="staff-edit"
                    actionsDisabled={payrollState.busy}
                    statutoryEditorRef={statutoryEditRef}
                    onStatutoryStateChange={setStatutoryState}
                    detailsContent={(values, canEdit) => (
                      <PayrollEditDetails
                        ref={payrollEditRef}
                        key={savedEmployeeId}
                        employeeId={savedEmployeeId}
                        initialValues={values}
                        canEdit={canEdit}
                        onStateChange={setPayrollState}
                      />
                    )}
                  />
                </Box>
              ) : (
                !isSubmitted && (
                  <FormSlider
                    step={step}
                    formik={formik}
                    editData={editData}
                    resetCurrentStepRef={resetCurrentStepRef}
                    isSubmitted={isSubmitted}
                    onAcademicPermissionReadyChange={setAcademicPermissionSubmitReady}
                    onProfileReadyChange={setReadyProfileStep}
                  />
                )
              )}
              {saveError && (
                <Alert
                  severity="error"
                  onClose={() => setSaveError('')}
                  sx={{ position: 'sticky', bottom: 0, zIndex: 1, overflowWrap: 'anywhere' }}
                >
                  {saveError}
                  {showSetupRecovery && (
                    <Box sx={{ mt: 1 }}>
                      <HrSetupCoordinator recovery />
                    </Box>
                  )}
                </Alert>
              )}
            </>
          );
        }}
      />

      <ConfirmDialog
        open={pendingStep !== null}
        onClose={() => setPendingStep(null)}
        icon="warning"
        title="Alert"
        content={
          <Typography variant="body2">
            You have unsaved changes on this step. If you navigate away, your changes will be lost.
            Are you sure you want to continue?
          </Typography>
        }
        action={
          <Button
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.tick} />}
            sx={{
              bgcolor: 'grey.900',
              color: 'common.white',
              '&:hover': { bgcolor: 'grey.800' },
            }}
            size="small"
            onClick={() => {
              if (pendingStep !== null) {
                resetCurrentStepRef.current?.();
                formikRef.current?.resetForm();
                dispatch(setIsChanges(false));
                setActiveStep(pendingStep);
                setPendingStep(null);
              }
            }}
          >
            Yes
          </Button>
        }
      />
    </>
  );
};

export default EmployeeForm;
