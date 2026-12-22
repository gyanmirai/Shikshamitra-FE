import type { RootState } from 'src/redux/store';
import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';
import type {
  SaveEmployeeCompensation,
  EmployeeActivationReadiness,
} from 'src/redux/hr/compensation-revision-api';

import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useRouter } from 'src/routes/hooks';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRef, useMemo, useState, useEffect } from 'react';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { emptyStatutoryProfile } from 'src/redux/hr/statutory-profile-api';
import { useGetWorkShiftOptionsQuery } from 'src/redux/hr/work-shifts-api';
import { schemaFieldErrors } from 'src/screens/hr/components/form-validation';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import { useFinalizeEmployeeApplicationMutation } from 'src/redux/hr/employeeOnboardingApi';
import { shouldClearEmployeeRoleSelection } from 'src/screens/hr/employee/employee-role-options';

import { useFinalizeRoles } from './finalize-role-field';
import { buildFinalizeRequest } from './finalize-request';
import { getOnboardingErrorMessage } from './error-message';
import { useFinalizeCorrection } from './use-finalize-correction';
import { buildFinalizeInitialValues } from './finalize-form-defaults';
import { finalizeIssues, type FinalizeIssue } from './finalize-readiness';
import { useFinalizeAcademicAccess } from './use-finalize-academic-access';
import { statutoryProfileSchema } from '../employee/statutory-profile-fields';
import { emptyWorkAssignment, type EmployeeWorkAssignment } from './work-assignment';
import { getLocalMonthKey } from '../payroll/structure/salary-structure-builder-utils';
import {
  finalizeEmployeeFieldsSchema,
  applyFinalizeEmployeeValidation,
} from './finalize-validation';

import type { FinalizeFormState } from './finalize-validation';
import type { OnboardingSalaryIssue } from '../payroll/structure/SalaryStructureBuilder';

type FinalizedEmployeeResult = {
  id: string;
  name: string;
  activationReadiness?: EmployeeActivationReadiness;
};

export type FinalizeWorkflowProps = {
  application: EmployeeApplication;
  returnHref: string;
  readReady: boolean;
  readError: boolean;
  onRetry: () => void;
  onFinalized: (employee: FinalizedEmployeeResult) => void;
};

export function useFinalizeWorkflow({
  application,
  returnHref,
  readReady,
  onFinalized,
}: FinalizeWorkflowProps) {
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

  const form = formik.values;
  const { workflowRoot, setFocusIssue } = useFinalizeCorrection(step, formik, statutoryForm);
  const academic = useFinalizeAcademicAccess(form, currentYear?.id);
  const { academicPermissionScopeRows, valid: isStep2Valid, academicError } = academic;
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

  if (!application || !initialValues) {
    return null;
  }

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
    _values: unknown,
    _formikInstance: unknown,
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

  const handleBack = () => {
    if (completedRef.current || !readyRef.current || finalizationPending.current || salaryEditor.busy) return;
    setAcademicTouched(false);
    formik.setTouched({});
    setStep((current) => current - 1);
  };

  return {
    workflowRoot, navigation, onClose, completed, saving: finalizeSaving || isLoading,
    formik, initialValues, roleLookup, shiftsData, shiftsLoading,
    steps, stepValid, step, maxStepVisited, handleBack, isStepClickable, handleStepClick, handleStepperNext,
    currentYear, academic, academicTouched, reviewTouched,
    workAssignment, updateWorkAssignment, setWorkAssignmentValid, workAssignmentValid,
    workAssignmentConfirmed,
    confirmAssignment: (confirmed: boolean) => {
      setWorkAssignmentConfirmed(confirmed);
      setWorkAssignmentDirty(true);
    },
    canManageStatutory, statutoryForm, salaryMonth, setSalary, setSalaryIssues, previewInvalidation,
    salaryEditor, setSalaryEditor, finalizeError, canSubmit, issues, reviewIssue,
  };
}
