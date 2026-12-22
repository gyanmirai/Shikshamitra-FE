import type { FormikHelpers } from 'formik';

import { useRef, useState, useEffect } from 'react';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';

import type { FinalizeIssue } from './finalize-readiness';

type CorrectionForm = Pick<FormikHelpers<object>, 'setFieldTouched' | 'setFieldError'>;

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

export function useFinalizeCorrection(step: number, formik: CorrectionForm, statutoryForm: CorrectionForm) {
  const [focusIssue, setFocusIssue] = useState<FinalizeIssue | null>(null);
  const workflowRoot = useRef<HTMLDivElement>(null);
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

  return { workflowRoot, setFocusIssue };
}
