'use client';

import type { FormikProps } from 'formik';
import type { Ref, ReactNode } from 'react';
import type { Standards } from 'src/types/school';
import type { AdmissionCycle } from 'src/redux/student/admissions/admission-cycles-api';
import type {
  AdmissionOffering,
  AdmissionOfferingWriteInput,
} from 'src/redux/student/admissions/admission-offerings-api';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { FormSlider } from 'src/components/form-slider';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetClassByMediumQuery } from 'src/redux/class/classApi';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { useRef, useState, useEffect, useImperativeHandle } from 'react';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import {
  Box,
  Card,
  Link,
  Stack,
  Drawer,
  Button,
  Divider,
  Skeleton,
  IconButton,
  Typography,
} from '@mui/material';

import { useAdmissionCloseGuard } from './use-admission-close-guard';
import { admissionOfferingSchema } from './admission-offering-schema';
import { getAdmissionHierarchyOptions } from './admission-hierarchy-options';
import { useAdmissionOfferingEditor } from './use-admission-offering-editor';
import { useAdmissionUnsavedChanges } from './use-admission-unsaved-changes';
import { AdmissionOfferingCycleContext } from './admission-offering-cycle-context';
import { AdmissionOfferingHierarchyFields } from './admission-offering-hierarchy-fields';
import { getOfferingConfigurationAccess } from './admission-offering-configuration-access';
import { AdmissionOfferingConfigurationFields } from './admission-offering-configuration-fields';
import {
  admissionTrackLabels,
  getOfferingInitialValues,
  admissionEntryModeLabels,
} from './admission-offering-model';

import type { AdmissionOfferingFormValues } from './admission-offering-model';

type Props = {
  open: boolean;
  closing?: boolean;
  onExited?: () => void;
  onClose: () => void;
  cycle: AdmissionCycle;
  offering?: AdmissionOffering | null;
  loadingDetail?: boolean;
  detailError?: string | null;
  onRetryDetail?: () => void;
  saving: boolean;
  onSave: (values: AdmissionOfferingWriteInput, admissionCycleId: string) => Promise<void>;
  onDeactivate?: () => void;
};

const EDIT_STEPS = ['Configure', 'Preview'];

export function AdmissionOfferingEditDrawer(props: Props) {
  const { offering, open, closing, onExited, cycle, onClose, detailError, onRetryDetail, saving } =
    props;
  const requestCloseRef = useRef<(() => void) | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  return (
    <AdmissionOfferingEditShell
      open={open}
      closing={closing}
      onExited={onExited}
      busy={saving || Boolean(offering && formBusy)}
      onClose={() => (requestCloseRef.current ?? onClose)()}
      isActive={offering?.isActive}
    >
      {offering ? (
        <AdmissionOfferingEditForm
          {...props}
          offering={offering}
          requestCloseRef={requestCloseRef}
          onBusyChange={setFormBusy}
        />
      ) : (
        <Stack spacing={2} sx={{ p: 2, flex: 1, minHeight: 0, overflow: 'auto' }}>
          <Skeleton variant="rounded" height={56} />
          <AdmissionOfferingCycleContext cycle={cycle} showCode={false} />
          {detailError ? (
            <StudentFeedback
              notificationKey="STU-0121"
              presentation="toast"
              severity="error"
              toastAction={
                <Button size="small" color="inherit" onClick={onRetryDetail}>
                  Retry
                </Button>
              }
            >
              {detailError}
            </StudentFeedback>
          ) : (
            <Box role="status" aria-label="Loading Admission Offering" aria-busy="true">
              <FormSectionCard icon="mdi:school-outline" title="Class and Academic Scope">
                <Skeleton variant="rounded" height={44} />
                <Skeleton variant="rounded" height={44} />
                <Skeleton variant="rounded" height={44} />
              </FormSectionCard>
            </Box>
          )}
        </Stack>
      )}
    </AdmissionOfferingEditShell>
  );
}

function AdmissionOfferingEditShell({
  open,
  closing,
  onExited,
  busy,
  onClose,
  children,
  isActive,
}: {
  open: boolean;
  closing?: boolean;
  onExited?: () => void;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
  isActive?: boolean;
}) {
  return (
    <Drawer
      anchor="right"
      open={open && !closing}
      onClose={busy ? undefined : onClose}
      onTransitionExited={onExited}
      PaperProps={{
        inert: closing || undefined,
        'aria-labelledby': 'edit-admission-offering-title',
        sx: {
          width: { xs: 1, sm: 840 },
          maxWidth: 1,
          height: '100dvh',
          display: 'flex',
          overflow: 'hidden',
        },
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 2, py: 1.5 }}>
        <Typography
          id="edit-admission-offering-title"
          variant="h6"
          component="h2"
          sx={{ flex: 1, minWidth: 0 }}
        >
          <Box
            component="span"
            sx={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}
          >
            Edit Admission Offering
            {isActive !== undefined && (
              <Label color={isActive ? 'success' : 'default'}>
                {isActive ? 'Active' : 'Inactive'}
              </Label>
            )}
            <InfoTooltipIcon
              label="Admission Offering Information"
              title="Configure the class and offering, then preview your changes before saving. Saving preserves the offering’s active or inactive state."
            />
          </Box>
        </Typography>
        <IconButton
          aria-label="Close Admission Offering"
          size="small"
          disabled={busy}
          onClick={onClose}
        >
          <Iconify icon="mdi:close" />
        </IconButton>
      </Stack>
      <Divider />
      <Box sx={{ p: { xs: 1, sm: 2 }, flex: 1, minHeight: 0, display: 'flex' }}>
        <Card
          component="section"
          aria-label="Admission Offering Editor"
          aria-busy={busy}
          sx={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {children}
        </Card>
      </Box>
    </Drawer>
  );
}

function AdmissionOfferingEditForm({
  open,
  onClose,
  cycle,
  offering,
  saving,
  onSave,
  onDeactivate,
  requestCloseRef,
  onBusyChange,
}: Pick<Props, 'open' | 'onClose' | 'cycle' | 'saving' | 'onSave' | 'onDeactivate'> & {
  offering: AdmissionOffering;
  requestCloseRef: Ref<() => void>;
  onBusyChange: (busy: boolean) => void;
}) {
  const [activeStep, setActiveStep] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [optionsFailed, setOptionsFailed] = useState(false);
  const [savingIntent, setSavingIntent] = useState(false);
  const savingIntentRef = useRef(false);
  const previewRequest = useRef<{ cancel: () => void } | null>(null);
  const formikRef = useRef<FormikProps<AdmissionOfferingFormValues> | null>(null);
  const editor = useAdmissionOfferingEditor({ open, cycle, offering, onSave });
  useAdmissionUnsavedChanges(open, dirty);

  useEffect(() => {
    if (open) {
      setActiveStep(0);
      setDirty(false);
      setOptionsFailed(false);
      editor.clearReadiness();
    }
    return () => {
      previewRequest.current?.cancel();
      previewRequest.current = null;
    };
    // The editor is intentionally reset only when a different record opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, offering.id]);

  const writeBusy = saving || savingIntent;
  const cancelPreview = () => {
    previewRequest.current?.cancel();
    previewRequest.current = null;
    editor.cancelValidation();
  };
  const guard = useAdmissionCloseGuard(dirty, writeBusy, open);
  const requestClose = () => {
    if (savingIntentRef.current) return;
    guard.requestNavigation(() => {
      cancelPreview();
      onClose();
    });
  };
  useImperativeHandle(requestCloseRef, () => requestClose);
  useEffect(() => onBusyChange(writeBusy), [onBusyChange, writeBusy]);

  const requestDeactivate = () => {
    if (!onDeactivate || writeBusy || savingIntentRef.current || editor.validating) return;
    guard.requestNavigation(() => {
      onClose();
      onDeactivate();
    });
  };

  const handleNext = async (
    _isLastStep: boolean,
    values: AdmissionOfferingFormValues,
    _formik: FormikProps<AdmissionOfferingFormValues>,
    setIsLoading: (value: boolean) => void
  ) => {
    if (!open || savingIntentRef.current) return;
    setIsLoading(true);
    if (activeStep === 0) {
      const request = { cancel: () => setIsLoading(false) };
      previewRequest.current = request;
      try {
        const validation = await editor.validateForReview(values);
        if (previewRequest.current === request && validation) setActiveStep(1);
      } finally {
        if (previewRequest.current === request) {
          previewRequest.current = null;
          setIsLoading(false);
        }
      }
      return;
    }
    savingIntentRef.current = true;
    setSavingIntent(true);
    try {
      await editor.save(values);
    } finally {
      savingIntentRef.current = false;
      setSavingIntent(false);
      setIsLoading(false);
    }
  };

  return (
    <>
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomStepperWithFormik
          key={offering.id}
          steps={EDIT_STEPS}
          activeStep={activeStep}
          initialValues={getOfferingInitialValues(offering)}
          validationSchema={admissionOfferingSchema}
          handleNext={handleNext}
          handleBack={() => setActiveStep((step) => Math.max(0, step - 1))}
          onStepClick={(step) => {
            if (step <= activeStep) setActiveStep(step);
          }}
          isStepClickable={(step) => step <= activeStep}
          completedSteps={activeStep === 1 ? [0] : []}
          validateForwardStepClick
          showSaveButton={false}
          backButtonProps={{ sx: { ml: 'auto', '& + .MuiBox-root': { ml: 0 } } }}
          nextButtonLabel="Continue"
          finalButtonLabel="Save Changes"
          loadingLabel={writeBusy ? 'Saving offering changes…' : 'Checking offering configuration…'}
          disableSubmit={Boolean(
            activeStep === 1 && formikRef.current?.values.isActive && !editor.readiness?.isValid
          )}
          saveAndNextButtonProps={{
            loading: writeBusy || editor.validating,
            disabled: editor.queryFailed || editor.hierarchyEmpty || optionsFailed,
            // Keep the shared stepper's forward and save icons.
          }}
          renderItem={({ formik }) => {
            formikRef.current = formik;
            return (
              <Stack spacing={2} sx={{ p: { xs: 1.5, sm: 2 } }}>
                <AdmissionOfferingCycleContext cycle={cycle} showCode={false} />
                <AdmissionOfferingEditStep
                  activeStep={activeStep}
                  formik={formik}
                  editor={editor}
                  offering={offering}
                  onDirtyChange={setDirty}
                  onOptionsFailed={setOptionsFailed}
                  onDeactivate={onDeactivate ? requestDeactivate : undefined}
                />
              </Stack>
            );
          }}
        />
      </Box>
      {guard.confirmation}
    </>
  );
}

type OfferingEditor = ReturnType<typeof useAdmissionOfferingEditor>;

function AdmissionOfferingEditStep({
  activeStep,
  formik,
  editor,
  offering,
  onDirtyChange,
  onOptionsFailed,
  onDeactivate,
}: {
  activeStep: number;
  formik: FormikProps<AdmissionOfferingFormValues>;
  editor: OfferingEditor;
  offering: AdmissionOffering;
  onDirtyChange: (dirty: boolean) => void;
  onOptionsFailed: (failed: boolean) => void;
  onDeactivate?: () => void;
}) {
  const setup = getOfferingConfigurationAccess(offering);
  const standardsQuery = useGetClassByMediumQuery(formik.values.mediumId, {
    skip: !formik.values.mediumId,
  });
  const standards = (standardsQuery.data ?? []) as Standards[];
  const { boards, mediums, stages } = getAdmissionHierarchyOptions(
    editor.hierarchy,
    formik.values.boardId,
    formik.values.mediumId
  );
  useEffect(() => onDirtyChange(formik.dirty), [formik.dirty, onDirtyChange]);
  useEffect(
    () => onOptionsFailed(Boolean(standardsQuery.isError)),
    [onOptionsFailed, standardsQuery.isError]
  );

  return (
    <>
      <FormSlider
        step={0}
        steps={EDIT_STEPS}
        active={activeStep === 0}
        appear={false}
        isBackClick
        containerProps={{ sx: { p: 0, height: 'auto', overflowX: 'clip' } }}
      >
        <Stack spacing={2}>
          <FormSectionCard
            icon="mdi:school-outline"
            title="Class and Academic Scope"
            descriptionTooltip={
              offering.canEditIdentity
                ? 'Confirm the Board, Medium, School Level and Class Attached to This Offering.'
                : 'Academic Identity Is Locked Because Applications Already Reference This Offering. Its Operational Configuration Can Still Be Updated.'
            }
          >
            {(editor.queryFailed || standardsQuery.isError) && (
              <StudentFeedback
                notificationKey="STU-0123"
                presentation="toast"
                severity="error"
                toastAction={
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => {
                      if (editor.queryFailed) editor.retryHierarchy();
                      if (standardsQuery.isError) standardsQuery.refetch();
                    }}
                  >
                    Retry
                  </Button>
                }
              >
                Some academic options could not be loaded. Retry before saving.
              </StudentFeedback>
            )}
            {editor.hierarchyEmpty && (
              <StudentFeedback
                notificationKey="STU-0124"
                presentation="persistent"
                severity="error"
              >
                No academic hierarchy is configured for this academic year. Configure the board,
                medium, school level, and standards in Institute Setup.{' '}
                <Link href="/setting/academic-setup/" underline="hover">
                  Open Institute Setup
                </Link>
              </StudentFeedback>
            )}
            <AdmissionOfferingHierarchyFields
              compact
              showCampus={false}
              formik={formik}
              hierarchy={editor.hierarchy}
              standards={standards}
              hierarchyLoading={editor.hierarchyLoading}
              standardsLoading={standardsQuery.isFetching}
              identityLocked={!offering.canEditIdentity}
            />
          </FormSectionCard>
          <FormSectionCard
            icon="mdi:cog-outline"
            title="Configure Offering"
            descriptionTooltip={setup.helpText}
            action={setup.locked ? <Label>Locked</Label> : undefined}
          >
            <AdmissionOfferingConfigurationFields
              compact
              showCode={false}
              twoColumnLayout
              hideConfigurationWarning
              routingLocked={!offering.canEditIdentity}
              configurationLocked={setup.locked}
              formik={formik}
              fetchWorkflows={editor.fetchWorkflows}
              fetchInquiryForms={editor.fetchInquiryForms}
              initialInquiryForm={
                offering.inquiryFormDefinitionId &&
                offering.inquiryFormName &&
                offering.inquiryFormVersion
                  ? {
                      id: offering.inquiryFormDefinitionId,
                      name: offering.inquiryFormName,
                      version: offering.inquiryFormVersion,
                    }
                  : null
              }
              initialWorkflow={
                offering.workflowDefinitionId && offering.workflowName && offering.workflowVersion
                  ? {
                      id: offering.workflowDefinitionId,
                      name: offering.workflowName,
                      version: offering.workflowVersion,
                    }
                  : null
              }
            />
            <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
              <Typography variant="caption" color="text.secondary">
                {offering.inquiryCount == null
                  ? 'Inquiry usage unavailable'
                  : `${offering.inquiryCount} inquiries`}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {offering.applicationCount} applications
              </Typography>
            </Stack>
            <Stack spacing={0.5}>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Typography variant="caption" color="text.secondary">
                  Registration Form
                </Typography>
                <InfoTooltipIcon
                  label="Registration form information"
                  title="The registration form is set by the selected workflow’s Form stage. A changed workflow’s form is resolved when you save the offering."
                />
              </Stack>
              <Typography variant="body2">
                {formik.values.workflowDefinitionId !== offering.workflowDefinitionId
                  ? 'From selected workflow'
                  : offering.applicationFormName
                    ? `${offering.applicationFormName}${offering.applicationFormVersion ? ` · v${offering.applicationFormVersion}` : ''}`
                    : 'Not configured'}
              </Typography>
            </Stack>
            {setup.canDeactivateToEdit && onDeactivate && (
              <Button
                variant="outlined"
                size="small"
                onClick={onDeactivate}
                disabled={editor.validating}
                startIcon={<Iconify icon="mdi:lock-outline" />}
                sx={{ alignSelf: 'flex-start' }}
              >
                Deactivate offering
              </Button>
            )}
          </FormSectionCard>
        </Stack>
      </FormSlider>
      {activeStep === 1 && (
        <FormSlider
          step={1}
          steps={EDIT_STEPS}
          isBackClick={false}
          containerProps={{ sx: { p: 0, height: 'auto', overflowX: 'clip' } }}
        >
          <Box>
            <FormSectionCard
              icon="mdi:clipboard-check-outline"
              title="Preview Offering"
              descriptionTooltip="Confirm the Updated Setup Before Saving. Saving Keeps the Current Active or Inactive State; Use the Table Action to Activate or Deactivate the Offering."
            >
              <Stack spacing={1.5}>
                <Stack
                  direction="row"
                  alignItems="flex-start"
                  justifyContent="space-between"
                  spacing={2}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                      {formik.values.name}
                    </Typography>
                  </Box>
                  <Label color={formik.values.isActive ? 'success' : 'default'}>
                    {formik.values.isActive ? 'Active' : 'Inactive'}
                  </Label>
                </Stack>
                <Divider />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 1, sm: 4 }}>
                  <ReviewValue
                    label="Board"
                    value={
                      boards.find((item) => item.id === formik.values.boardId)?.name ??
                      offering.boardName ??
                      '—'
                    }
                  />
                  <ReviewValue
                    label="Medium"
                    value={
                      mediums.find((item) => item.id === formik.values.mediumId)?.name ??
                      offering.mediumName ??
                      '—'
                    }
                  />
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 1, sm: 4 }}>
                  <ReviewValue
                    label="School Level"
                    value={
                      stages.find((item) => item.id === formik.values.stageId)?.name ??
                      offering.stageName ??
                      '—'
                    }
                  />
                  <ReviewValue
                    label="Class"
                    value={
                      standards.find((item) => item.id === formik.values.standardId)?.name ??
                      offering.standardName ??
                      '—'
                    }
                  />
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 1, sm: 4 }}>
                  <ReviewValue
                    label="Admission Type"
                    value={admissionTrackLabels[formik.values.track]}
                  />
                  <ReviewValue
                    label="Entry Mode"
                    value={admissionEntryModeLabels[formik.values.entryMode]}
                  />
                </Stack>
              </Stack>
              {editor.readiness?.isValid && <Label color="success">Ready</Label>}
              {editor.readiness && !editor.readiness.isValid && (
                <StudentFeedback
                  notificationKey="STU-0125"
                  presentation="persistent"
                  severity="error"
                >
                  <Typography variant="subtitle2">Configuration Incomplete</Typography>
                  {editor.readiness.errors.map((error) => (
                    <Typography key={`${error.code}-${error.message}`} variant="body2">
                      {error.message}
                    </Typography>
                  ))}
                </StudentFeedback>
              )}
            </FormSectionCard>
          </Box>
        </FormSlider>
      )}
    </>
  );
}

function ReviewValue({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2">{value}</Typography>
    </Box>
  );
}
