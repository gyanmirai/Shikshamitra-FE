import type { FormikProps } from 'formik';
import type {
  AdmissionForm,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import Button from '@mui/material/Button';
import { useBoolean } from 'src/hooks/use-boolean';
import { useRef, useState, createElement } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

import { SavedAdmissionFormValidationError } from '../form-publish-validation';
import { UnchangedAdmissionFormError } from '../../form-list/form-validation-errors';
import { getNewAdmissionFormInitialValues } from '../admission-form-template-catalog';
import { getAdmissionWizardSteps, getAdmissionWizardSchema } from '../form-wizard-model';
import { publicInquiryValidationJson } from '../../admission-validation-message';
import { getInquiryFormConfigurationIssues } from '../../admission-inquiry-field-bindings';
import { getAdmissionFormInitialValues, getAdmissionFormPrintSettings } from '../form-dialog-model';

import type { BuilderIssueTarget } from '../form-builder-issue-navigation';

type Props = {
  editing?: AdmissionForm | null;
  initialPurpose?: CreateUpdateAdmissionForm['purpose'];
  onClose: () => void;
  onSave: (value: CreateUpdateAdmissionForm) => Promise<void>;
  onPublishNow: (value: CreateUpdateAdmissionForm) => Promise<void>;
  canContinue?: () => boolean;
  getInheritanceBlockReason?: () => string | undefined;
};

export function useAdmissionFormWizard({
  editing,
  initialPurpose,
  onClose,
  onSave,
  onPublishNow,
  canContinue,
  getInheritanceBlockReason,
}: Props) {
  const showInquiryApprovalWarning = () => {
    shikshaMitraToast.warning({
      message: getInheritanceBlockReason?.() ?? 'Review and approve the inquiry questions to continue.',
      compact: true,
    });
  };
  const [activeStep, setActiveStep] = useState(0);
  const [publishIssueTarget, setPublishIssueTarget] = useState<BuilderIssueTarget>();
  const [publishBlock, setPublishBlock] = useState<{
    message: string;
    values: CreateUpdateAdmissionForm;
  } | null>(null);
  const [initialValues] = useState(() =>
    editing
      ? getAdmissionFormInitialValues(editing, initialPurpose)
      : getNewAdmissionFormInitialValues(initialPurpose)
  );
  const submitting = useBoolean();
  const savingRef = useRef(false);
  const submit = async (
    action: (value: CreateUpdateAdmissionForm) => Promise<void>,
    _isLastStep: boolean,
    values: CreateUpdateAdmissionForm,
    formik: FormikProps<CreateUpdateAdmissionForm>,
    setLoading: (loading: boolean) => void
  ) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setLoading(true);
    submitting.onTrue();
    try {
      await action({
        ...values,
        name: values.name.trim(),
        code: editing?.code ?? '',
        inheritance: values.purpose === 1 ? values.inheritance : undefined,
        printSettings: getAdmissionFormPrintSettings(values.printSettings),
        sections:
          values.purpose === 0
            ? values.sections.map((section) => ({
                ...section,
                fields: section.fields.map((field) => ({
                  ...field,
                  validationJson: publicInquiryValidationJson(field, values.defaultLanguage),
                })),
              }))
            : values.sections,
      });
      formik.resetForm();
      onClose();
    } catch (error) {
      if (error instanceof UnchangedAdmissionFormError) {
        setPublishBlock({ values, message: error.message });
      } else if (error instanceof SavedAdmissionFormValidationError && error.target) {
        const { target } = error;
        shikshaMitraToast.error({
          message: error.message,
          alertProps: (toastId) => ({
            action: createElement(
              Button,
              {
                size: 'small',
                color: 'inherit',
                onClick: () => {
                  shikshaMitraToast.dismiss(toastId);
                  setPublishIssueTarget(target);
                  setActiveStep(1);
                },
              },
              'Go to field'
            ),
          }),
        });
      } else {
        shikshaMitraToast.error({
          message: parseApiProblemDetail(error).detail || 'Failed to save form',
        });
      }
    } finally {
      savingRef.current = false;
      setLoading(false);
      submitting.onFalse();
    }
  };
  const saveDraft = (
    isLastStep: boolean,
    values: CreateUpdateAdmissionForm,
    formik: FormikProps<CreateUpdateAdmissionForm>,
    setLoading: (loading: boolean) => void
  ) => submit(onSave, isLastStep, values, formik, setLoading);
  const publishNow = (
    isLastStep: boolean,
    values: CreateUpdateAdmissionForm,
    formik: FormikProps<CreateUpdateAdmissionForm>,
    setLoading: (loading: boolean) => void
  ) =>
    submit(
      async (draft) => {
        const issues = getInquiryFormConfigurationIssues(draft);
        if (issues.length) throw new Error(issues.join(' '));
        await onPublishNow(draft);
      },
      isLastStep,
      values,
      formik,
      setLoading
    );
  const next = async (
    isLastStep: boolean,
    values: CreateUpdateAdmissionForm,
    formik: FormikProps<CreateUpdateAdmissionForm>,
    setLoading: (loading: boolean) => void
  ) => {
    if (savingRef.current) return;
    if (
      activeStep > 0 &&
      values.purpose === 1 &&
      values.inheritance?.enabled &&
      (!values.inheritance.sources.length || (canContinue && !canContinue()))
    ) {
      showInquiryApprovalWarning();
      setLoading(false);
      return;
    }
    if (!isLastStep) {
      setActiveStep(Math.min(activeStep + 1, getAdmissionWizardSteps(values.purpose).length - 1));
      return;
    }
    // The shared stepper validates asynchronously, so lock before React updates busy state.
    await publishNow(isLastStep, values, formik, setLoading);
  };
  return {
    activeStep,
    publishIssueTarget,
    clearPublishIssueTarget: () => setPublishIssueTarget(undefined),
    publishBlock,
    initialValues,
    validationSchema: getAdmissionWizardSchema(activeStep),
    submitting: submitting.value,
    next,
    saveDraft,
    back: () => {
      if (!savingRef.current) setActiveStep((step) => Math.max(step - 1, 0));
    },
    goTo: (step: number) => {
      if (savingRef.current) return;
      if (step > activeStep && step >= 2 && canContinue && !canContinue()) {
        showInquiryApprovalWarning();
        return;
      }
      setActiveStep(step);
    },
  };
}
