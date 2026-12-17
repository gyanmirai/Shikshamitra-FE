'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';
import type {
  SaveEmployeeCompensation,
  EmployeeActivationReadiness,
} from 'src/redux/hr/compensation-revision-api';

import * as Yup from 'yup';
import * as React from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useRouter } from 'src/routes/hooks';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRef, useMemo, useState, useEffect } from 'react';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { emptyStatutoryProfile } from 'src/redux/hr/statutory-profile-api';
import { useGetWorkShiftOptionsQuery } from 'src/redux/hr/work-shifts-api';
import { schemaFieldErrors } from 'src/screens/hr/components/form-validation';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import WorkAssignmentField from 'src/screens/hr/employee-onboarding/work-assignment-field';
import { useFinalizeEmployeeApplicationMutation } from 'src/redux/hr/employeeOnboardingApi';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';
import { shouldClearEmployeeRoleSelection } from 'src/screens/hr/employee/employee-role-options';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  Box,
  Grid,
  Stack,
  Alert,
  Button,
  Checkbox,
  Typography,
  FormHelperText,
  LinearProgress,
  FormControlLabel,
} from '@mui/material';

import { useFinalizeRoles } from './finalize-role-field';
import { buildFinalizeRequest } from './finalize-request';
import { getOnboardingErrorMessage } from './error-message';
import { FinalizePageHeader } from './finalize-page-header';
import { AcademicPermissionCard } from './academic-permission-card';
import { buildFinalizeInitialValues } from './finalize-form-defaults';
import { FinalizePersonalDetails } from './finalize-personal-details';
import { finalizeIssues, type FinalizeIssue } from './finalize-readiness';
import { FinalizeApplicationReview } from './finalize-application-review';
import { FinalizeEmploymentDetails } from './finalize-employment-details';
import { statutoryProfileSchema } from '../employee/statutory-profile-fields';
import { SalaryStructureBuilder } from '../payroll/structure/SalaryStructureBuilder';
import { emptyWorkAssignment, type EmployeeWorkAssignment } from './work-assignment';
import { FinalizeAddress, FinalizeIdentification } from './finalize-identity-address';
import { getLocalMonthKey } from '../payroll/structure/salary-structure-builder-utils';
import {
  finalizeEmployeeFieldsSchema,
  applyFinalizeEmployeeValidation,
} from './finalize-validation';
import {
  isOnboardingAcademicPermissionStepValid,
  buildOnboardingAcademicPermissionScopeRows,
} from './employeeOnboardingAcademicPermission';

import type { FinalizeFormState } from './finalize-validation';
import type { OnboardingSalaryIssue } from '../payroll/structure/SalaryStructureBuilder';

type FinalizedEmployeeResult = {
  id: string;
  name: string;
  activationReadiness?: EmployeeActivationReadiness;
};

const parseStageIds = (value: string) =>
  value
    ?.split(',')
    .map((item) => item.trim())
    .filter(Boolean) || [];

const revealCorrectionAccordions = (target?: HTMLElement | null) => {
  const ancestors: HTMLElement[] = [];
  for (
    let accordion = target?.closest<HTMLElement>('.MuiAccordion-root');
    accordion;
    accordion = accordion.parentElement?.closest<HTMLElement>('.MuiAccordion-root')
  ) {
    ancestors.unshift(accordion);
  }
  ancestors.forEach((accordion) => {
    // Query only this ancestor's summary, never a nested or unrelated disclosure.
    const summary = Array.from(
      accordion.querySelectorAll<HTMLElement>('.MuiAccordionSummary-root')
    ).find((candidate) => candidate.closest('.MuiAccordion-root') === accordion);
    if (summary?.getAttribute('aria-expanded') === 'false') summary.click();
  });
};

export function FinalizeWorkflow({
  application,
  returnHref,
  readReady,
  readError,
  onRetry,
  onFinalized,
}: {
  application: EmployeeApplication;
  returnHref: string;
  readReady: boolean;
  readError: boolean;
  onRetry: () => void;
  onFinalized: (employee: FinalizedEmployeeResult) => void;
}) {
  const open = true;
  const router = useRouter();
  const onClose = () => router.push(returnHref);
  const readyRef = useRef(readReady);
  readyRef.current = readReady;
  const alive = useRef(true);
  const completedRef = useRef(false);
  const [completed, setCompleted] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [step, setStep] = useState(0);
  const [maxStepVisited, setMaxStepVisited] = useState(0);
  const [academicTouched, setAcademicTouched] = useState(false);
  const [reviewTouched, setReviewTouched] = useState(false);
  const [salaryIssues, setSalaryIssues] = useState<OnboardingSalaryIssue[]>([]);
  const [finalizeError, setFinalizeError] = useState('');
  const [previewInvalidation, setPreviewInvalidation] = useState(0);
  const [focusIssue, setFocusIssue] = useState<FinalizeIssue | null>(null);
  const workflowRoot = useRef<HTMLDivElement>(null);
  const [workAssignment, setWorkAssignment] = useState<EmployeeWorkAssignment>(emptyWorkAssignment);
  const [workAssignmentValid, setWorkAssignmentValid] = useState(false);
  const [workAssignmentConfirmed, setWorkAssignmentConfirmed] = useState(false);
  const [workAssignmentDirty, setWorkAssignmentDirty] = useState(false);
  const updateWorkAssignment = (value: EmployeeWorkAssignment) => {
    setWorkAssignment(value);
    setWorkAssignmentConfirmed(false);
    setWorkAssignmentDirty(true);
  };
  const [finalizeSaving, setFinalizeSaving] = useState(false);
  const [salary, setSalary] = useState<SaveEmployeeCompensation | null>(null);
  const [salaryEditor, setSalaryEditor] = useState({ dirty: false, busy: false });
  const finalizationPending = useRef(false);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { data: shiftsData, isLoading: shiftsLoading } = useGetWorkShiftOptionsQuery(undefined);
  const {
    options: organizationOptions,
    byId: organizationOptionsById,
    isLoading: organizationsLoading,
  } = useAcademicOrganizationOptions(currentYear?.id);
  const [finalizeApplication, { isLoading }] = useFinalizeEmployeeApplicationMutation();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canManageSalary = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.compensationRevisionActions.manage
  );
  const canManageEnrollment = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.settings.statutorySchemeActions.manageEnrollment
  );
  const canManageStatutory = canManageSalary && canManageEnrollment;
  const statutoryForm = useFormik({
    initialValues: emptyStatutoryProfile,
    validationSchema: statutoryProfileSchema,
    onSubmit: () => {},
  });

  const initialValues = useMemo(
    () => (application ? buildFinalizeInitialValues(application) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [application?.id, open]
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: initialValues || ({} as FinalizeFormState),
    validationSchema: step === 1 ? finalizeEmployeeFieldsSchema : undefined,
    validateOnChange: true,
    validateOnBlur: true,
    onSubmit: () => {},
  });

  const navigation = useUnsavedNavigation(
    !completed &&
      (formik.dirty || statutoryForm.dirty || salaryEditor.dirty || workAssignmentDirty),
    {
      push: router.push,
      blockNavigation: finalizeSaving || isLoading || salaryEditor.busy,
      description:
        'The onboarding changes and salary preview have not been saved. Discarding or reloading requires entering them again. Finalize saves the staff and salary together.',
    }
  );
  const salaryMonth = [getLocalMonthKey(), formik.values.doj?.slice(0, 7) || ''].sort().at(-1)!;

  // convenience alias
  const form = formik.values;
  useEffect(() => {
    if (!shiftsData?.today || form.shiftEffectiveFrom) return;
    formik.setFieldValue(
      'shiftEffectiveFrom',
      form.doj > shiftsData.today ? form.doj : shiftsData.today,
      false
    );
  }, [shiftsData?.today, form.shiftEffectiveFrom, form.doj, formik]);
  const selectedEmployeeGroup = form.isTeaching ? 0 : 1;
  const { setFieldValue } = formik;
  const roleLookup = useFinalizeRoles(open, selectedEmployeeGroup, form.roleId);
  const { data: rolesData } = roleLookup.query;
  const updateField = (field: keyof FinalizeFormState, value: string | boolean | Dayjs | null) =>
    setFieldValue(field as string, value);

  useEffect(() => {
    if (
      !roleLookup.ready ||
      !rolesData?.items ||
      !shouldClearEmployeeRoleSelection(rolesData.items, form.roleId, selectedEmployeeGroup)
    ) {
      return;
    }

    setFieldValue('roleId', '');
  }, [form.roleId, rolesData?.items, roleLookup.ready, selectedEmployeeGroup, setFieldValue]);

  useEffect(() => {
    if (application && open) {
      completedRef.current = false;
      setCompleted(false);
      setStep(0);
      setMaxStepVisited(0);
      setAcademicTouched(false);
      setWorkAssignment(application.workAssignment || emptyWorkAssignment());
      setWorkAssignmentConfirmed(false);
      setWorkAssignmentDirty(false);
      setFinalizeSaving(false);
      setSalary(null);
      setSalaryEditor({ dirty: false, busy: false });
      statutoryForm.resetForm();
      formik.resetForm({ values: buildFinalizeInitialValues(application) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application?.id, open]);

  useEffect(() => {
    if (step > maxStepVisited) {
      setMaxStepVisited(step);
    }
  }, [step, maxStepVisited]);

  useEffect(() => {
    if (salary && previewInvalidation > 0) setFinalizeError('');
  }, [salary, previewInvalidation]);

  useEffect(() => {
    if (!focusIssue || focusIssue.step !== step) return undefined;
    let focusFrame: number | undefined;
    const frame = requestAnimationFrame(() => {
      const panel = workflowRoot.current?.querySelector<HTMLElement>(
        '[data-onboarding-active-step]'
      );
      panel?.focus();
      panel?.scrollIntoView?.({ block: 'start' });
      if (focusIssue.field) {
        const errors = { [focusIssue.field]: focusIssue.message };
        const targetForm = focusIssue.step === 1 ? formik : statutoryForm;
        targetForm.setFieldTouched(focusIssue.field, true, false);
        targetForm.setFieldError(focusIssue.field, focusIssue.message);
        const field = workflowRoot.current?.querySelector<HTMLElement>(
          `[name="${focusIssue.field}"]`
        );
        revealCorrectionAccordions(field);
        focusFirstFormikError(errors, workflowRoot.current ?? undefined);
        setFocusIssue(null);
      } else if (focusIssue.selector) {
        const target =
          workflowRoot.current?.querySelector<HTMLElement>(focusIssue.selector) ??
          (focusIssue.step === 3
            ? workflowRoot.current?.querySelector<HTMLElement>('[data-onboarding-salary]')
            : panel);
        revealCorrectionAccordions(target);
        // Allow React to render expanded contents before attempting focus.
        focusFrame = requestAnimationFrame(() => {
          target?.scrollIntoView?.({ block: 'center' });
          target?.focus();
          setFocusIssue(null);
        });
      } else {
        setFocusIssue(null);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
    };
    // Only an explicit correction request changes focus, never background revalidation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusIssue, step]);

  if (!application || !initialValues) {
    return null;
  }

  // ── Step-level validation using Yup + formik ──────────────────────────────
  const selectedStageIds = parseStageIds(form.academicPermissionStageIds);
  const academicPermissionScopeRows = buildOnboardingAcademicPermissionScopeRows(
    selectedStageIds,
    organizationOptionsById
  );

  const isStep2Valid = isOnboardingAcademicPermissionStepValid({
    isTeaching: form.isTeaching,
    academicYearId: currentYear?.id,
    isLoading: organizationsLoading,
    scopeRows: academicPermissionScopeRows,
  });

  const validateEmployeeFields = async () => {
    const errors = await applyFinalizeEmployeeValidation(formik);
    if (roleLookup.selectionError) {
      // Query feedback is live on the field; do not persist a temporary failure
      // in Formik after a successful retry restores the selected role.
      if (roleLookup.ready) {
        errors.roleId = roleLookup.selectionError;
        formik.setErrors(errors);
      }
      setStep(1);
      focusFirstFormikError({ ...errors, roleId: roleLookup.selectionError });
      return false;
    }
    if (Object.keys(errors).length > 0) {
      setStep(1);
      focusFirstFormikError(errors);
      return false;
    }

    return true;
  };

  const handleStepperNext = async (
    isLastStep: boolean,
    values: any,
    formikInstance: any,
    setIsLoading: (val: boolean) => void
  ) => {
    if (
      !readyRef.current ||
      completedRef.current ||
      finalizationPending.current ||
      salaryEditor.busy
    )
      return;
    if (step === 0 && (!workAssignmentValid || !workAssignmentConfirmed)) {
      setReviewTouched(true);
      setFocusIssue({
        key: 'assignment',
        step: 0,
        message: '',
        selector: '[data-work-assignment]',
      });
      return;
    }
    if (step === 1) {
      if (!(await validateEmployeeFields())) return;
    }
    if (step === 2 && !isStep2Valid) {
      setAcademicTouched(true);
      return;
    }
    if (!alive.current || !readyRef.current || completedRef.current) return;
    setAcademicTouched(false);
    if (isLastStep) {
      setIsLoading(true);
      try {
        await handleFinalize();
      } finally {
        setIsLoading(false);
      }
    } else {
      setStep((current) => current + 1);
    }
  };

  const isStepClickable = (index: number) =>
    readReady &&
    !completed &&
    !finalizeSaving &&
    !isLoading &&
    !salaryEditor.busy &&
    index <= maxStepVisited;
  const handleStepClick = async (index: number) => {
    if (
      completedRef.current ||
      !readyRef.current ||
      finalizationPending.current ||
      salaryEditor.busy
    )
      return;
    if (index > 0 && (!workAssignmentValid || !workAssignmentConfirmed)) {
      setStep(0);
      return;
    }
    if (index > step && index > 1 && !(await validateEmployeeFields())) {
      return;
    }
    if (index > step && index > 2 && !isStep2Valid) {
      setAcademicTouched(true);
      setStep(2);
      return;
    }

    setAcademicTouched(false);
    setStep(index);
  };

  const staffErrors = schemaFieldErrors(finalizeEmployeeFieldsSchema, form);
  const statutoryErrors = schemaFieldErrors(statutoryProfileSchema, statutoryForm.values);
  const academicError = isStep2Valid
    ? undefined
    : !currentYear?.id
      ? 'Select an academic year before assigning teaching access.'
      : organizationsLoading
        ? 'Wait for academic organizations to finish loading.'
        : academicPermissionScopeRows.unresolvedStageIds.length
          ? 'Some selected academic organizations are unavailable. Review and select available organizations.'
          : 'Select at least one academic organization for teaching access.';
  const issues = finalizeIssues({
    workAssignmentValid,
    workAssignmentConfirmed,
    staffErrors,
    roleError:
      roleLookup.selectionError ||
      (!roleLookup.ready
        ? 'Wait for roles to finish loading, or retry the role lookup.'
        : undefined),
    academicError,
    canManageSalary,
    canManageEnrollment,
    statutoryErrors,
    salaryIssues,
    hasSalary: Boolean(salary),
    salaryMonthCurrent: salary?.effectiveMonth.slice(0, 7) === salaryMonth,
  });
  const canSubmit =
    readReady &&
    !completed &&
    !finalizeSaving &&
    !isLoading &&
    !salaryEditor.busy &&
    issues.length === 0;
  const reviewIssue = (issue: FinalizeIssue) => {
    if (!readReady || completedRef.current || finalizationPending.current || salaryEditor.busy)
      return;
    setMaxStepVisited((current) => Math.max(current, issue.step));
    setStep(issue.step);
    setReviewTouched(true);
    setAcademicTouched(true);
    setFocusIssue(issue);
  };

  const handleFinalize = async () => {
    if (!workAssignmentValid || !workAssignmentConfirmed) {
      setStep(0);
      shikshaMitraToast.warning({
        message: 'Review and confirm the organization / work assignment.',
      });
      return;
    }
    if (
      completedRef.current ||
      !readyRef.current ||
      finalizationPending.current ||
      salaryEditor.busy
    )
      return;
    if (!(await validateEmployeeFields())) {
      return;
    }

    if (form.isTeaching && !isStep2Valid) {
      setAcademicTouched(true);
      setStep(2);
      shikshaMitraToast.warning({
        message:
          'Academic Permission could not be saved. Please wait for organization data to load and try again.',
      });
      return;
    }

    if (canManageStatutory && !statutoryProfileSchema.isValidSync(statutoryForm.values)) {
      await statutoryForm.validateForm();
      statutoryForm.setTouched({
        pfDisabledReason: true,
        esicDisabledReason: true,
        pfNumber: true,
        uanNumber: true,
        esicInsuranceNumber: true,
      });
      return;
    }
    if (!canManageStatutory || !salary || salary.effectiveMonth.slice(0, 7) !== salaryMonth) {
      setStep(3);
      shikshaMitraToast.warning({
        message: 'Preview a valid salary in the final step before finalizing.',
      });
      return;
    }
    if (issues.length) {
      reviewIssue(issues[0]);
      return;
    }
    if (finalizationPending.current) return;
    finalizationPending.current = true;
    setFinalizeSaving(true);
    setFinalizeError('');
    try {
      if (!alive.current || !readyRef.current || completedRef.current) return;
      const result = await finalizeApplication({
        id: application.id,
        body: buildFinalizeRequest({
          application,
          form,
          workAssignment,
          workAssignmentConfirmed,
          academicYearId: currentYear?.id,
          academicScopes: academicPermissionScopeRows.scopeRows,
          salary,
          statutoryProfile: statutoryForm.values,
        }),
      }).unwrap();

      const employeeId = String(result.employee.id || result.application.finalizedEmployeeId || '');
      if (!employeeId) {
        throw new Error('The staff was created, but the staff id was not returned.');
      }
      if (!result.activationReadiness?.compensationRevisionId) {
        throw new Error(
          'Staff was created, but salary persistence could not be verified. Review the staff payroll before continuing.'
        );
      }

      completedRef.current = true;
      if (!alive.current) return;
      setCompleted(true);
      shikshaMitraToast.success({ message: 'Staff and salary saved. Staff remains inactive.' });
      onFinalized({
        id: employeeId,
        name: String(result.employee.fullName || application.fullName || 'Employee'),
        activationReadiness: result.activationReadiness,
      });
    } catch (error) {
      if (!alive.current) return;
      setFinalizeError(
        getOnboardingErrorMessage(
          error,
          'Could not finalize onboarding. Your entries are retained. Review the requirements and retry Finalize.'
        )
      );
      setFocusIssue({
        key: 'server-error',
        step: 3,
        message: '',
        selector: '[data-finalization-error]',
      });
      // Server policy version checks remain authoritative; a stale preview must be rebuilt.
      if (
        ['HR:Payroll:CompensationPreviewStale', 'HR:Payroll:PfManagementChanged'].includes(
          parseApiProblemDetail(error).errorCode ?? ''
        )
      ) {
        setSalary(null);
        setPreviewInvalidation((current) => current + 1);
      }
    } finally {
      finalizationPending.current = false;
      setFinalizeSaving(false);
    }
  };

  const steps = ['Review', 'Staff Fields', 'Academic Permission', 'Salary and Confirm'];
  const stepValid = [
    workAssignmentValid && workAssignmentConfirmed,
    !Object.keys(staffErrors).length && roleLookup.ready && !roleLookup.selectionError,
    isStep2Valid,
    canSubmit,
  ];

  return (
    <Box
      ref={workflowRoot}
      data-testid="employee-onboarding-finalize-page"
      aria-busy={!readReady || finalizeSaving || isLoading || salaryEditor.busy}
      sx={{
        height: 1,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      <FinalizePageHeader
        applicationId={application.id}
        returnHref={returnHref}
        onBack={() => navigation.requestNavigation(onClose)}
        busy={finalizeSaving || isLoading || salaryEditor.busy}
      />
      {navigation.confirmation}
      {(finalizeSaving || isLoading || salaryEditor.busy) && (
        <Typography role="status" variant="body2">
          {salaryEditor.busy
            ? 'Preparing salary. Your entries are retained.'
            : 'Finalizing staff onboarding.'}
        </Typography>
      )}
      {!readReady &&
        (readError ? (
          <Alert
            severity="error"
            action={
              <Button
                size="small"
                type="button"
                disabled={finalizeSaving || isLoading || salaryEditor.busy}
                onClick={onRetry}
              >
                Retry application
              </Button>
            }
          >
            Application details could not be refreshed. Your entries are still here. Retry before
            finalizing.
          </Alert>
        ) : (
          <LinearProgress aria-label="Refreshing onboarding application" />
        ))}
      {completed && (
        <Alert severity="success">
          Staff and salary were saved. Returning to Staff Onboarding. Staff remain inactive.
        </Alert>
      )}
      <Box
        component="fieldset"
        disabled={!readReady || completed || finalizeSaving || isLoading || salaryEditor.busy}
        inert={!readReady || completed || finalizeSaving || isLoading || salaryEditor.busy}
        sx={{
          p: 0,
          m: 0,
          border: 0,
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <CustomStepperWithFormik
          viewMode="vertical"
          completedSteps={stepValid.flatMap((valid, index) =>
            valid && index < maxStepVisited ? [index] : []
          )}
          errors={stepValid.map((valid, index) => !valid && index < maxStepVisited)}
          loadingLabel="Finalizing staff onboarding…"
          scrollbarHeight="auto"
          showSaveButton={false}
          nextButtonLabel="Next"
          onCancel={() => navigation.requestNavigation(onClose)}
          formikInstance={formik}
          initialValues={initialValues}
          steps={steps}
          activeStep={step}
          handleBack={() => {
            if (
              completedRef.current ||
              !readyRef.current ||
              finalizationPending.current ||
              salaryEditor.busy
            )
              return;
            setAcademicTouched(false);
            formik.setTouched({});
            setStep((current) => current - 1);
          }}
          isStepClickable={isStepClickable}
          onStepClick={handleStepClick}
          validateForwardStepClick
          handleNext={handleStepperNext}
          validationSchema={Yup.object({})}
          finalButtonLabel="Finalize"
          saveAndNextButtonProps={{
            loading: finalizeSaving || isLoading,
            disabled: salaryEditor.busy,
            'aria-describedby': step === 3 ? 'onboarding-readiness' : undefined,
          }}
          disableSubmit={!canSubmit}
          backButtonProps={{
            disabled: finalizeSaving || isLoading || salaryEditor.busy || completed,
          }}
          renderItem={({ activeStep: currentStep }) => (
            <Box
              data-onboarding-active-step
              tabIndex={-1}
              aria-label={steps[currentStep]}
              sx={{
                p: { xs: 1.5, md: 2 },
                minWidth: 0,
                width: 1,
                maxWidth: 1200,
                mx: 'auto',
                overflowWrap: 'anywhere',
              }}
            >
              <Typography component="h2" variant="subtitle1" sx={{ mb: 2 }}>
                Step {currentStep + 1} of {steps.length}: {steps[currentStep]}
              </Typography>
              {/* Keep the assignment lookup mounted across steps. Navigation alone must not
                  trigger a refresh that invalidates an otherwise unchanged confirmation. */}
              <Box hidden={currentStep !== 0}>
                <Grid container spacing={1} mb={1}>
                  <Grid size={{ xs: 12 }} data-work-assignment tabIndex={-1}>
                    <WorkAssignmentField
                      value={workAssignment}
                      currentYear={currentYear}
                      onChange={updateWorkAssignment}
                      onValidityChange={setWorkAssignmentValid}
                      disabled={finalizeSaving || isLoading}
                      legacyDepartment={application.departmentAppliedFor}
                      confirmation={{
                        checked: workAssignmentConfirmed,
                        onChange: (checked) => {
                          setWorkAssignmentConfirmed(checked);
                          setWorkAssignmentDirty(true);
                        },
                      }}
                    />
                    {reviewTouched && (!workAssignmentValid || !workAssignmentConfirmed) && (
                      <Alert severity="error" sx={{ mt: 1 }}>
                        {!workAssignmentValid
                          ? 'Resolve the work assignment requirements above, then confirm the assignment.'
                          : 'Confirm the organization / work assignment before continuing.'}
                      </Alert>
                    )}
                  </Grid>
                  <FinalizeApplicationReview
                    application={application}
                    workAssignment={workAssignment}
                  />
                </Grid>
              </Box>

              {currentStep === 1 && (
                <Box>
                  <FinalizePersonalDetails formik={formik} />
                  <FinalizeIdentification formik={formik} />
                  <FinalizeEmploymentDetails
                    formik={formik}
                    roleLookup={roleLookup}
                    disabled={finalizeSaving || isLoading}
                    shiftsData={shiftsData}
                    shiftsLoading={shiftsLoading}
                  />
                  <FinalizeAddress formik={formik} />
                </Box>
              )}

              {currentStep === 2 && (
                <Box>
                  <SectionCard title="Academic Permission">
                    <Grid size={{ xs: 12 }}>
                      {!form.isTeaching ? (
                        <HrNotice severity="info">
                          Academic Permission is not required for non-teaching staff.
                        </HrNotice>
                      ) : !currentYear?.id ? (
                        <Alert severity="warning">
                          Academic year is not set. Please configure an academic year first.
                        </Alert>
                      ) : organizationsLoading ? (
                        <LinearProgress />
                      ) : organizationOptions.length === 0 ? (
                        <HrNotice severity="info">
                          No organizations found for the current academic year.
                        </HrNotice>
                      ) : (
                        <Box>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                            Select access permissions separately from the work assignment. Your
                            selections are retained when moving between steps.
                          </Typography>
                          {academicTouched && selectedStageIds?.length === 0 && (
                            <FormHelperText error sx={{ mb: 1, ml: 0 }}>
                              At least one organization must be selected.
                            </FormHelperText>
                          )}
                          {academicTouched &&
                            selectedStageIds.length > 0 &&
                            !academicPermissionScopeRows.isValid && (
                              <FormHelperText error sx={{ mb: 1, ml: 0 }}>
                                Selected organization data is still loading. Please wait and try
                                again.
                              </FormHelperText>
                            )}
                          <Box sx={{ maxHeight: 320, overflowY: 'auto', pr: 0.5, mt: 1 }}>
                            <Grid container spacing={1}>
                              {organizationOptions.map((option) => {
                                const isChecked = selectedStageIds?.includes(option.id);
                                return (
                                  <Grid key={option.id} size={{ xs: 12, sm: 6, md: 4 }}>
                                    <AcademicPermissionCard
                                      name={option.name || option.label}
                                      detail={[option.mediumName, option.boardName]
                                        .filter(Boolean)
                                        .join(' · ')}
                                      checked={isChecked}
                                      disabled={
                                        !readReady ||
                                        completed ||
                                        finalizeSaving ||
                                        isLoading ||
                                        salaryEditor.busy
                                      }
                                      onChange={(checked) => {
                                        const next = checked
                                          ? [...selectedStageIds, option.id]
                                          : selectedStageIds.filter((id) => id !== option.id);
                                        updateField('academicPermissionStageIds', next.join(','));
                                      }}
                                    />
                                  </Grid>
                                );
                              })}
                            </Grid>
                          </Box>
                        </Box>
                      )}
                    </Grid>
                  </SectionCard>
                </Box>
              )}

              <Box
                data-onboarding-salary
                tabIndex={-1}
                component="fieldset"
                disabled={finalizeSaving || isLoading}
                inert={finalizeSaving || isLoading}
                sx={{
                  display: currentStep === 3 ? 'block' : 'none',
                  mt: 2,
                  border: 0,
                  p: 0,
                  minWidth: 0,
                }}
              >
                {canManageStatutory && (
                  <SalaryStructureBuilder
                    formik={formik}
                    dateOfJoining={form.doj}
                    initialMonth={salaryMonth}
                    onboarding={{
                      statutoryForm,
                      onSalaryChange: setSalary,
                      onReadinessChange: setSalaryIssues,
                      invalidatePreviewKey: previewInvalidation,
                    }}
                    onEditorStateChange={setSalaryEditor}
                  />
                )}
              </Box>
              {currentStep === 3 && (
                <Stack spacing={2} sx={{ mt: 2 }}>
                  <Typography variant="subtitle1" component="h3" fontWeight={600}>
                    Final Review
                  </Typography>
                  <Typography variant="body2">
                    Review these choices, then select Finalize to save {form.firstName}{' '}
                    {form.lastName} and their salary.
                  </Typography>
                  <Stack>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={form.useSubmittedPhoto}
                          disabled={finalizeSaving || isLoading || !application.hasPhoto}
                          onChange={(event) =>
                            updateField('useSubmittedPhoto', event.target.checked)
                          }
                        />
                      }
                      label="Use submitted photo as profile picture"
                    />
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={form.attachResumeAsDocument}
                          disabled={finalizeSaving || isLoading || !application.hasResume}
                          onChange={(event) =>
                            updateField('attachResumeAsDocument', event.target.checked)
                          }
                        />
                      }
                      label="Attach submitted resume to staff documents"
                    />
                  </Stack>
                  <HrNotice severity="info">
                    Finalize saves the staff and salary together. The staff remains Inactive until
                    an authorized HR user activates them. Logging in does not activate staff.
                  </HrNotice>
                  {finalizeError && (
                    <Alert data-finalization-error tabIndex={-1} severity="error" role="alert">
                      {finalizeError} Your entries are retained. Review the requirements and retry
                      Finalize.
                    </Alert>
                  )}
                  <Box
                    id="onboarding-readiness"
                    role="region"
                    aria-label="Finalization requirements"
                    sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 1.5 }}
                  >
                    <Typography component="h3" variant="subtitle2">
                      {issues.length ? 'Before You Finalize' : 'Ready to Finalize'}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      role="status"
                      sx={{ mt: 0.5 }}
                    >
                      {!readReady
                        ? 'Refresh the application details before finalizing.'
                        : finalizeSaving || isLoading
                          ? 'Finalizing staff onboarding.'
                          : completed
                            ? 'Staff and salary were saved.'
                            : salaryEditor.busy
                              ? 'Wait for salary setup to finish.'
                              : issues.length
                                ? `${issues.length} requirement${issues.length === 1 ? '' : 's'} need attention. Select a requirement to review it.`
                                : 'All required details and the current salary preview are ready.'}
                    </Typography>
                    {issues.length > 0 && (
                      <Box component="ul" sx={{ pl: 2.5, mb: 0, mt: 1 }}>
                        {issues.map((issue) => (
                          <Box component="li" key={issue.key} sx={{ mb: 0.5 }}>
                            {issue.key.endsWith('permission') ? (
                              <Typography variant="body2">{issue.message}</Typography>
                            ) : (
                              <Button
                                type="button"
                                size="small"
                                color="inherit"
                                disabled={
                                  !readReady || finalizeSaving || isLoading || salaryEditor.busy
                                }
                                onClick={() => reviewIssue(issue)}
                                sx={{
                                  height: 'auto',
                                  textAlign: 'left',
                                  justifyContent: 'flex-start',
                                  whiteSpace: 'normal',
                                }}
                              >
                                Review: {issue.message}
                              </Button>
                            )}
                          </Box>
                        ))}
                      </Box>
                    )}
                  </Box>
                </Stack>
              )}
            </Box>
          )}
        />
      </Box>
    </Box>
  );
}
