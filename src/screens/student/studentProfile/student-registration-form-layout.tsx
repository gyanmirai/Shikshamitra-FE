import type { ReactNode } from 'react';
import type { AdmissionFormSection } from 'src/redux/student/admissions/admission-forms-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { FormSlider } from 'src/components/form-slider';
import { useResponsive } from 'src/hooks/use-responsive';
import CustomStepper from 'src/components/custom-stepper';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Stack, Button, Typography } from '@mui/material';

import {
  getSectionStepId,
  getAdmissionFormStepGroups,
} from '../admissions/form-dialog/form-step-groups';

// The profile keeps its existing form owner and audited Save. Step navigation never saves.
export function StudentRegistrationFormLayout({
  stepper,
  bounded = false,
  sections,
  busy,
  errors = {},
  validationAttempt = 0,
  validationPending = false,
  onValidateStep,
  children,
  initialSectionId,
  onStepChange,
  pendingTarget,
  focusPending = false,
}: {
  stepper: boolean;
  bounded?: boolean;
  sections: AdmissionFormSection[];
  busy?: boolean;
  errors?: Record<string, string | undefined>;
  validationAttempt?: number;
  validationPending?: boolean;
  onValidateStep?: (sectionIds: string[]) => Promise<boolean | string>;
  children: (sectionIds?: Set<string>) => ReactNode;
  initialSectionId?: string;
  onStepChange?: (sectionId: string) => void;
  pendingTarget?: { sectionId: string; id: string };
  focusPending?: boolean;
}) {
  const desktop = useResponsive('up', 'lg');
  const [selection, setSelection] = useState<{ id?: string; backwards?: boolean }>(() => {
    const targetSectionId = focusPending
      ? (pendingTarget?.sectionId ?? initialSectionId)
      : initialSectionId;
    const initialSection = sections.find((section) => section.id === targetSectionId);
    return { id: initialSection ? getSectionStepId(initialSection) : undefined };
  });
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);
  const handledValidation = useRef(0);
  const formRoot = useRef<HTMLDivElement>(null);
  const fieldsScroll = useRef<HTMLDivElement>(null);
  const focusRequested = useRef(false);
  const focusStepId = useRef<string | undefined>(undefined);
  const steps = getAdmissionFormStepGroups(sections);
  const activeIndex = Math.max(
    0,
    steps.findIndex((step) => step.id === selection.id)
  );
  const active = steps[activeIndex];
  const activeSectionId = active?.sections[0]?.section.id;
  useEffect(() => {
    if (stepper && activeSectionId) onStepChange?.(activeSectionId);
  }, [activeSectionId, onStepChange, stepper]);
  const previousStep = useRef(active?.id);
  const [jumpTarget, setJumpTarget] = useState(focusPending ? pendingTarget?.id : undefined);
  useEffect(() => {
    if (!jumpTarget || !formRoot.current) return undefined;
    const focusTarget = () => {
      const target = document.getElementById(jumpTarget);
      if (!target) return false;
      const control = target.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, [role="combobox"], button'
      );
      (control ?? target).focus();
      target.scrollIntoView?.({ block: 'nearest' });
      setJumpTarget(undefined);
      return true;
    };
    if (focusTarget()) return undefined;
    // A stepped form can mount its next fields after the outgoing slide finishes.
    const observer = new MutationObserver(focusTarget);
    observer.observe(formRoot.current, { subtree: true, childList: true });
    return () => observer.disconnect();
  }, [jumpTarget, active?.id]);
  const pendingLink = pendingTarget && (
    <Button
      size="small"
      disabled={busy}
      sx={{ alignSelf: 'flex-start' }}
      onClick={() => {
        const section = sections.find((item) => item.id === pendingTarget.sectionId);
        if (section && stepper) setSelection({ id: getSectionStepId(section) });
        setJumpTarget(pendingTarget.id);
      }}
    >
      Go to first pending field
    </Button>
  );
  useEffect(() => {
    if (previousStep.current !== active?.id && stepper && !focusRequested.current) {
      if (bounded) {
        if (fieldsScroll.current) fieldsScroll.current.scrollTop = 0;
        formRoot.current
          ?.querySelector<HTMLElement>('[aria-current="step"]')
          ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      } else {
        const target = desktop
          ? formRoot.current
          : formRoot.current?.querySelector<HTMLElement>('[aria-current="step"]');
        target?.scrollIntoView?.({ block: 'start', inline: 'nearest' });
      }
    }
    previousStep.current = active?.id;
  }, [active?.id, bounded, desktop, stepper]);
  const invalidSteps = steps.map((step) =>
    step.sections.some(({ section }) =>
      Object.entries(errors).some(
        ([key, message]) =>
          Boolean(message) &&
          (key === section.code ||
            section.fields.some((field) => key === field.code || key.startsWith(`${field.code}[`)))
      )
    )
  );
  const firstInvalid = invalidSteps.indexOf(true);
  const firstInvalidId = firstInvalid < 0 ? undefined : steps[firstInvalid].id;
  useEffect(() => {
    if (validationPending || handledValidation.current === validationAttempt) return;
    handledValidation.current = validationAttempt;
    if (firstInvalidId) {
      focusRequested.current = true;
      focusStepId.current = firstInvalidId;
      if (stepper) setSelection({ id: firstInvalidId });
    }
  }, [validationAttempt, validationPending, firstInvalidId, stepper]);
  useEffect(() => {
    if (!focusRequested.current) return undefined;
    if (stepper && focusStepId.current && active?.id !== focusStepId.current) return undefined;
    const frame = requestAnimationFrame(() => {
      focusRequested.current = false;
      const invalid = formRoot.current?.querySelector<HTMLElement>(
        '[aria-invalid="true"]:not([type="hidden"]):not([aria-hidden="true"]):not(:disabled):not([aria-disabled="true"])'
      );
      const target = invalid?.matches('[role="group"]')
        ? (invalid.querySelector<HTMLElement>(
            '[role="spinbutton"], input:not([aria-hidden="true"]), [tabindex="0"]'
          ) ?? invalid)
        : invalid;
      target?.focus();
      target?.scrollIntoView?.({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [active?.id, errors, firstInvalidId, stepper, validationAttempt, checking]);
  const changeStep = async (index: number) => {
    const next = steps[index];
    if (busy || checkingRef.current || !active || !next || index === activeIndex) return;
    if (index > activeIndex && onValidateStep) {
      checkingRef.current = true;
      setChecking(true);
      try {
        const result = await onValidateStep(
          steps
            .slice(activeIndex, index)
            .flatMap((step) => step.sections.map(({ section }) => section.id))
        );
        if (result !== true) {
          focusRequested.current = true;
          focusStepId.current = active.id;
          if (typeof result === 'string') {
            const invalidStep = steps.find((step) =>
              step.sections.some(({ section }) => section.id === result)
            );
            if (invalidStep) {
              focusStepId.current = invalidStep.id;
              setSelection({ id: invalidStep.id });
            }
          }
          return;
        }
      } finally {
        checkingRef.current = false;
        setChecking(false);
      }
    }
    setSelection({ id: next.id, backwards: index < activeIndex });
  };
  if (!active) return <EmptyContent title="No visible form fields" />;
  if (!stepper)
    return (
      <Box ref={formRoot}>
        {pendingLink}
        {children()}
      </Box>
    );
  const StepNavigation = desktop && !bounded ? Box : Scrollbar;
  const Fields = bounded ? Scrollbar : Box;
  return (
    <Stack
      ref={formRoot}
      direction={{ xs: 'column', lg: 'row' }}
      spacing={2}
      sx={{ flex: bounded ? 1 : '1 0 auto', minWidth: 0, minHeight: 0 }}
    >
      <Box
        component="nav"
        aria-label="Form Steps"
        sx={{
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          py: { xs: 1, lg: 0 },
          flexShrink: 0,
          width: { lg: 250 },
          borderBottom: { xs: 1, lg: 0 },
          borderInlineEnd: (theme) => ({
            lg: `1px solid ${(theme.vars ?? theme).palette.divider}`,
          }),
          borderColor: 'divider',
          '& .MuiStepper-horizontal': { minWidth: steps.length * 100 },
          '& .MuiStepper-horizontal .MuiStepLabel-label': { typography: 'caption' },
          '& .MuiStepper-vertical .MuiStepLabel-label.Mui-active': {
            color: 'primary.main',
            fontWeight: 'fontWeightBold',
          },
          '& .MuiStepper-vertical .MuiStepConnector-root': { marginInlineStart: 2.75 },
          '& .MuiStepper-vertical .MuiStepConnector-line': {
            minHeight: (theme) => theme.spacing(5),
            borderInlineStartWidth: 2,
          },
        }}
      >
        <StepNavigation
          {...((bounded || !desktop) && {
            slotProps: { contentWrapper: { overscrollBehavior: 'contain' } },
          })}
        >
          <CustomStepper
            ariaLabel="Student registration form steps"
            steps={steps.map((step) => step.name)}
            activeStep={activeIndex}
            orientation={desktop ? 'vertical' : 'horizontal'}
            stepStates={steps.map((_, index) => (invalidSteps[index] ? 'error' : 'pending'))}
            disabled={busy || checking}
            onStepClick={changeStep}
          />
        </StepNavigation>
      </Box>
      <Stack spacing={2} sx={{ flex: 1, minWidth: 0, minHeight: 0 }}>
        {pendingLink}
        <Fields
          {...(bounded && {
            ref: fieldsScroll,
            ariaLabel: 'Registration form fields',
            slotProps: { contentWrapper: { overscrollBehavior: 'contain' } },
          })}
        >
          <FormSlider
            step={activeIndex}
            stepKey={active.id}
            steps={steps}
            appear={selection.id === active.id && selection.backwards !== undefined}
            isBackClick={selection.backwards === true}
            containerProps={{
              sx: { p: 0, height: 'auto', flex: '1 0 auto', minWidth: 0, overflowX: 'clip' },
            }}
          >
            <Box>{children(new Set(active.sections.map(({ section }) => section.id)))}</Box>
          </FormSlider>
        </Fields>
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          justifyContent="space-between"
          sx={{ flexShrink: 0, borderTop: 1, borderColor: 'divider', pt: 2 }}
        >
          <Button
            type="button"
            color="inherit"
            variant="outlined"
            disabled={busy || checking || activeIndex === 0}
            startIcon={<Iconify icon={GlobalIcons.back} />}
            onClick={() => changeStep(activeIndex - 1)}
          >
            Back
          </Button>
          <Typography variant="caption" color="text.secondary" aria-live="polite">
            Step {activeIndex + 1} of {steps.length}
          </Typography>
          <Button
            type="button"
            color="inherit"
            variant="outlined"
            disabled={busy || checking || activeIndex === steps.length - 1}
            endIcon={<Iconify icon={GlobalIcons.back} sx={{ transform: 'rotate(180deg)' }} />}
            onClick={() => changeStep(activeIndex + 1)}
          >
            Next
          </Button>
        </Stack>
      </Stack>
    </Stack>
  );
}
