import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useDispatch, useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetBoardsQuery } from 'src/redux/board/boardApi';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Alert, Button, Typography } from '@mui/material';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { HrSetupCoordinator } from 'src/screens/hr/setup/hr-setup-coordinator';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { normalizeHrFailure, staffCreationSetupMessage } from 'src/screens/hr/recovery/hr-failure';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { compressExplicitAcademicSelection } from 'src/utils/academicHierarchyUtils';
import { buildUserScopeBulkAssignPayload } from 'src/utils/userScopeBulkAssignPayload';
import {
  useUpdateEmployeeMutation,
  useAddAccessControlMutation,
  useAddBasicInformationMutation,
  useUpdateFamilyInformationMutation,
  useUpdateAdditionalInformationMutation,
  useUpdateExperienceInformationMutation,
  useUpdateReportingManagerByEmployeeIdMutation,
} from 'src/redux/hr/employeeApi';

import { FormSlider } from './employee-form-slider';
import { PayrollProfileWorkspace } from './payroll-profile-workspace';
import { buildWorkExperiencePayload } from './work-experience-payload';
import { applyEmployeeCreateResponseToFormValues } from './employee-form-state';
import { personalInformationInitialValues } from './personal-info-initial-values';
import {
  PayrollEditDetails,
  type PayrollEditState,
  type PayrollEditHandle,
} from './payroll-edit-details';
import {
  steps,
  getEmployeeUserId,
  getSavedEmployeeId,
  getResolvedEmployeeIdentity,
} from './employee-form-steps';
import {
  validations,
  reportingManagerValidationSchema,
  getPersonalInformationValidationSchema,
} from './employee-form-validation';
import {
  buildFamilyInfoRequest,
  buildPersonalInfoCreatePayload,
  buildProfilePersonalInfoUpdatePayload,
} from './personal-info-update-payload';
import {
  payrollInitialValues,
  documentsInitialValues,
  workExperienceInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  academicPermissionInitialValues,
  assignReportingManagerInitialValues,
} from './employee-form-initial-values';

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
const EmployeeForm = ({ editData, handleClose, onCreated, initialStep = 0, onBusyChange }: any) => {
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
  const formikRef = React.useRef<any>(null);
  const resetCurrentStepRef = React.useRef<(() => void) | null>(null);

  const [addEmployee] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddBasicInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateFamilyInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateFamilyInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateAdditionalInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateAdditionalInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateExperienceInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateExperienceInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateEmployee] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEmployeeMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });

  const [updateReportingManager] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateReportingManagerByEmployeeIdMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });

  const [addAccessControl] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddAccessControlMutation,
    popupConfig: { error: false },
  });
  const {
    data: academicPermissionBoardsData,
    currentData: currentAcademicPermissionBoardsData,
    isFetching: academicPermissionBoardsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBoardsQuery,
    options: { skip: activeStep !== 7 },
  });
  const activeAcademicPermissionBoardsData =
    currentAcademicPermissionBoardsData ??
    (!academicPermissionBoardsFetching ? academicPermissionBoardsData : undefined);
  const allBoardsForAcademicPermission = useMemo(
    () =>
      activeAcademicPermissionBoardsData?.items?.filter(
        (board: any) => board.academicYearId === currentYear?.id
      ),
    [activeAcademicPermissionBoardsData?.items, currentYear?.id]
  );

  const initialValues = useMemo(
    () => ({
      ...personalInformationInitialValues(editData),
      userId: editData?.userId ?? null,
      employeeId: editData?.id ?? '',
      ...familyInformationInitialValues(),
      ...additionalDetailsInitialValues(),
      ...documentsInitialValues(),
      ...workExperienceInitialValues(),
      ...payrollInitialValues(),
      ...assignReportingManagerInitialValues(),
      ...academicPermissionInitialValues(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editData?.id]
  );
  const employeeValidations = useMemo(
    () => [
      getPersonalInformationValidationSchema({
        requirePhoto: false,
        requireIdentity: !(editData?.id || initialValues.employeeId),
      }),
      ...validations.slice(1, 6),
      reportingManagerValidationSchema,
      validations[7],
    ],
    [editData?.id, initialValues.employeeId]
  );

  const handleBasicInformation = useCallback(
    async (values: any, formik: any) => {
      if (!values.employeeId) {
        const body = buildPersonalInfoCreatePayload(values);
        const formData = new FormData();
        formData.append('Data', JSON.stringify(body));

        if (values.photoFile instanceof File) {
          formData.append('ProfilePicture', values.photoFile);
        }

        const resp = await addEmployee({ body: formData }).unwrap();
        const nextValues = applyEmployeeCreateResponseToFormValues(formik.values, resp);
        setCreatedEmployeeId(nextValues.employeeId);
        formik.setFieldValue('employeeId', nextValues.employeeId);
        formik.setFieldValue('userId', nextValues.userId);
        return getResolvedEmployeeIdentity(nextValues, editData);
      }
      return getResolvedEmployeeIdentity(values, editData);
    },
    [addEmployee, editData]
  );

  const handleFamilyInformation = useCallback(
    async (values: any, formik: any) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before family information can be updated.');
      }

      const res = await updateFamilyInfo(buildFamilyInfoRequest(values, employeeId)).unwrap();
      return res;
    },
    [editData, updateFamilyInfo]
  );

  const handleAdditionalDetails = useCallback(
    async (values: any, formik: any) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before additional details can be updated.');
      }

      const res = await updateAdditionalInfo({
        employeeId,
        body: {
          bplCardNo: values.bplCardNo,
          personWithDisability: values.personWithDisability === 'Yes',
          secondLanguage: values.secondLanguage,
          isLibraryMember: values.libraryMember,
          isTransportMember: values.transportMember,
        },
      }).unwrap();
      return res;
    },
    [editData, updateAdditionalInfo]
  );

  const handleWorkExperience = useCallback(
    async (values: any, formik: any) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before work experience can be updated.');
      }

      const res = await updateExperienceInfo({
        employeeId,
        body: values.experiences.map(buildWorkExperiencePayload),
      }).unwrap();
      return res;
    },
    [editData, updateExperienceInfo]
  );
  const handelUpdateEmployee = useCallback(
    async (values: any, formik: any, id: any) => {
      const body = buildProfilePersonalInfoUpdatePayload(values, {
        initialValues: formik.initialValues,
      });

      const res = await updateEmployee({
        id,
        body,
      }).unwrap();

      return res;
    },
    [updateEmployee]
  );

  const handleReportingManager = useCallback(
    async (values: any, formik: any, id: any) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before reporting manager can be updated.');
      }

      const res = await updateReportingManager({
        id: employeeId,
        body: {
          reportingManagerId: values?.reportingManager,
          reportingManagerKind: values?.reportingManagerKind ?? 'Employee',
        },
      }).unwrap();
      return res;
    },
    [editData, updateReportingManager]
  );

  const handleAcademicPermission = useCallback(
    async (values: any, formik: any, id: any) => {
      const userId = getEmployeeUserId(values, editData);
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before academic permissions can be updated.');
      }
      if (!userId) {
        shikshaMitraToast.info({
          message: 'Academic permission was skipped because this staff member has no linked user.',
        });
        return null;
      }
      if (!currentYear?.id) {
        throw new Error('Academic year is required to save academic permissions.');
      }
      if (!allBoardsForAcademicPermission?.length) {
        throw new Error('Academic hierarchy is required to save academic permissions.');
      }

      const normalizedSelection = compressExplicitAcademicSelection(
        values.academicPermission,
        allBoardsForAcademicPermission
      );
      formik.setFieldValue('academicPermissionSelectedData', normalizedSelection, false);

      const res = await addAccessControl({
        ...buildUserScopeBulkAssignPayload({
          academicYearId: currentYear.id,
          userIds: [userId],
          selection: values.academicPermission,
          allBoards: allBoardsForAcademicPermission,
        }),
        employeeId,
      }).unwrap();
      return res;
    },
    [addAccessControl, allBoardsForAcademicPermission, currentYear?.id, editData]
  );

  const handleSave = useCallback(
    async (
      isLastStep: boolean,
      values: any,
      formik: any,
      setIsLoading: (val: boolean) => void,
      isSaveButton: boolean = false
    ) => {
      if (inlinePayroll) {
        setPayrollSubmitting(true);
        setIsLoading(true);
        onBusyChange?.(true);
        try {
          if (
            (!statutoryEditRef.current || (await statutoryEditRef.current.save())) &&
            (await payrollEditRef.current?.save())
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
      let saveSucceeded = false;
      let resolvedEmployeeId = values.employeeId;
      let resolvedUserId = getEmployeeUserId(values, editData);

      try {
        setIsLoading(true);
        if (editData && activeStep === 0) {
          await handelUpdateEmployee(values, formik, editData.id);
          if (isSaveButton) {
            shikshaMitraToast.success({ message: 'Staff details updated successfully' });
          }
          saveSucceeded = true;
        } else if (activeStep === 0) {
          if (values.employeeId) {
            await handelUpdateEmployee(values, formik, values.employeeId);
            if (isSaveButton) {
              shikshaMitraToast.success({ message: 'Staff details updated successfully' });
            }
          } else {
            const identity = await handleBasicInformation(values, formik);
            resolvedEmployeeId = identity.employeeId;
            resolvedUserId = identity.userId;
            if (isSaveButton) {
              shikshaMitraToast.success({ message: 'Staff added successfully' });
            }
          }
          saveSucceeded = true;
        } else if (activeStep === 1) {
          await handleFamilyInformation(values, formik);
          if (isSaveButton) {
            shikshaMitraToast.success({ message: 'Family information updated successfully' });
          }
          saveSucceeded = true;
        } else if (activeStep === 2) {
          await handleAdditionalDetails(values, formik);
          shikshaMitraToast.success({ message: 'Additional details updated successfully' });
          saveSucceeded = true;
        } else if (activeStep === 3) {
          saveSucceeded = true;
        } else if (activeStep === 4) {
          await handleWorkExperience(values, formik);
          if (isSaveButton) {
            shikshaMitraToast.success({ message: 'Work experience updated successfully' });
          }
          saveSucceeded = true;
        } else if (activeStep === 5) {
          saveSucceeded = true;
        } else if (activeStep === 6) {
          await handleReportingManager(values, formik, values.employeeId);
          if (isSaveButton) {
            shikshaMitraToast.success({ message: 'Reporting manager updated successfully' });
          }
          saveSucceeded = true;
        } else if (activeStep === 7) {
          await handleAcademicPermission(values, formik, values.employeeId);
          shikshaMitraToast.success(
            isSaveButton
              ? { message: 'Academic permissions updated successfully' }
              : { message: `Staff ${editData ? 'updated' : 'added'}  successfully` }
          );
          saveSucceeded = true;
        }

        if (saveSucceeded) {
          if (!editData) {
            setCompletedSteps((prev) =>
              prev.includes(activeStep) ? prev : [...prev, activeStep].sort((a, b) => a - b)
            );
          }
          formik.resetForm({
            values: {
              ...formik.values,
              employeeId: resolvedEmployeeId,
              userId: resolvedUserId || formik.values.userId,
            },
          });
          // Do not reset the initialized flag on the last step; the form is about to close
          // the form and clearing it would cause the useEffect to re-fire with cached
          // API data, producing a double-render / double-save appearance.
          if (!isLastStep || isSaveButton) {
            resetCurrentStepRef.current?.();
          }
        }

        if (!isSaveButton && !isLastStep) {
          setActiveStep(activeStep + 1);
        }
      } catch (error) {
        const failure = normalizeHrFailure(error);
        const creatingStaff = activeStep === 0 && !editData && !values.employeeId;
        const setupMessage = creatingStaff && failure.kind !== 'unconfirmed'
          ? staffCreationSetupMessage(parseApiProblemDetail(error).errorCode)
          : undefined;
        setShowSetupRecovery(creatingStaff && (Boolean(setupMessage) || failure.kind === 'unconfirmed'));
        setSaveError(
          setupMessage ?? (failure.kind === 'unconfirmed'
            ? 'We could not confirm the save. Check the staff directory before retrying to avoid a duplicate.'
            : failure.message)
        );
        setIsLoading(false);
        return;
      }
      if (isLastStep && saveSucceeded) {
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
      inlinePayroll,
      editData,
      handleBasicInformation,
      onBusyChange,
      dispatch,
      handleClose,
      onCreated,
      handelUpdateEmployee,
      handleFamilyInformation,
      handleAdditionalDetails,
      handleWorkExperience,
      handleReportingManager,
      handleAcademicPermission,
      resetCurrentStepRef,
    ]
  );

  const canNavigateToStep = useCallback(
    (step: number) => {
      if (editData) {
        return true;
      }
      return step === activeStep || completedSteps.includes(step);
    },
    [activeStep, completedSteps, editData]
  );
  const academicPermissionHierarchyReady =
    activeStep === 7 &&
    Boolean(
      currentYear?.id &&
      Array.isArray(allBoardsForAcademicPermission) &&
      allBoardsForAcademicPermission.length > 0 &&
      !academicPermissionBoardsFetching
    );
  useEffect(() => {
    if (inlinePayroll) onBusyChange?.(payrollBusy || payrollSubmitting);
  }, [inlinePayroll, payrollBusy, payrollSubmitting, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  const disableStepperSubmit =
    activeStep === 7
      ? !(academicPermissionSubmitReady && academicPermissionHierarchyReady)
      : !isChanges;

  return (
    <>
      <CustomStepperWithFormik
        showSaveButton={inlinePayroll ? payrollDirty : isChanges}
        saveAndNextButtonProps={
          inlinePayroll
            ? { disabled: !payrollState.ready, loading: payrollBusy || payrollSubmitting }
            : undefined
        }
        disableSubmit={disableStepperSubmit}
        key={editData?.id || 'new'}
        initialValues={initialValues}
        steps={steps}
        viewMode="vertical"
        activeStep={activeStep}
        completedSteps={!editData ? completedSteps : undefined}
        isStepClickable={canNavigateToStep}
        handleBack={() => {
          if (inlinePayroll && payrollDirty) setPendingStep(activeStep - 1);
          else setActiveStep(activeStep - 1);
        }}
        validationSchema={employeeValidations[activeStep]}
        onStepClick={(step) => {
          if (step === activeStep || !canNavigateToStep(step)) {
            return;
          }
          if (isChanges) {
            setPendingStep(step);
          } else {
            setActiveStep(step);
          }
        }}
        isDisabledLabel={!editData}
        validateOnChange
        handleNext={(
          isLastStep: boolean,
          value: any,
          formik: any,
          setIsLoading: (val: boolean) => void
        ) => handleSave(isLastStep, value, formik, setIsLoading)}
        onSave={(
          isLastStep: boolean,
          value: any,
          formik: any,
          setIsLoading: (val: boolean) => void
        ) => handleSave(isLastStep, value, formik, setIsLoading, true)}
        renderItem={({ activeStep: step, formik }: any) => {
          formikRef.current = formik;
          return (
            <>
              <SyncReduxDirty
                formik={formik}
                dirtyOverride={inlinePayroll ? payrollDirty : undefined}
              />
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

const SyncReduxDirty = ({ formik, dirtyOverride }: { formik: any; dirtyOverride?: boolean }) => {
  const dispatch = useDispatch();
  useEffect(() => {
    if (dirtyOverride !== undefined) {
      dispatch(setIsChanges(dirtyOverride));
      return;
    }
    let isReallyDirty = false;

    if (formik.dirty) {
      isReallyDirty = Object.keys(formik.values).some((key) => {
        const val1 = formik.values[key];
        const val2 = formik.initialValues[key];

        if (val1 === val2) return false;

        if (val1 instanceof FormData || val2 instanceof FormData) return false;

        if (dayjs.isDayjs(val1) || dayjs.isDayjs(val2)) {
          if (dayjs.isDayjs(val1) && dayjs.isDayjs(val2)) {
            return val1.format('YYYY-MM-DD') !== val2.format('YYYY-MM-DD');
          }
          return val1 !== val2;
        }

        if (key === 'mobileNo' || key === 'secondaryMobileNo') {
          const clean1 = (val1 || '').replace(/[^0-9]/g, '');
          const clean2 = (val2 || '').replace(/[^0-9]/g, '');

          if (clean1 !== clean2) {
            if (!clean2 && clean1.length <= 2) return false;
            return true;
          }
          return false;
        }

        if (Array.isArray(val1) && Array.isArray(val2)) {
          return JSON.stringify(val1) !== JSON.stringify(val2);
        }

        if (val1 && val2 && typeof val1 === 'object' && typeof val2 === 'object') {
          return JSON.stringify(val1) !== JSON.stringify(val2);
        }
        return val1 !== val2;
      });
    }
    dispatch(setIsChanges(isReallyDirty));
  }, [dispatch, dirtyOverride, formik.dirty, formik.values, formik.initialValues]);

  return null;
};
