'use client';

import { createPortal } from 'react-dom';
import { useRef, useState, useEffect } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Grid, Alert, Button, Typography, LinearProgress } from '@mui/material';
import { activationBlockerMessage } from 'src/screens/hr/employee/change-status-utils';

import { SalaryAmountFields } from './SalaryAmountFields';
import { SalarySetupProgress } from './SalarySetupProgress';
import { SalaryCustomization } from './salary-customization';
import { SalaryEditorActions } from './salary-editor-actions';
import { SalaryPreviewSection } from './salary-preview-section';
import { ProfessionalTaxState } from '../professional-tax-state';
import { SalaryRevisionHistory } from './salary-revision-history';
import { SalaryTemplateSection } from './salary-template-section';
import { getSalaryFooterStatus } from './salary-editor-readiness';
import { SalaryStatutorySection } from './salary-statutory-section';
import { EmployeeEsiDetails } from '../setting/employee-esi-details';
import { useSalaryEditorCommands } from './use-salary-editor-commands';
import { SalaryTemplateSetupState } from './salary-template-setup-state';
import { SalaryEditorFailure, SalaryEditorSkeleton } from './salary-editor-feedback';
import { useSalaryEditorDraft, type SalaryStructureProps } from './use-salary-editor-draft';

export type { OnboardingSalaryIssue } from './salary-editor-readiness';
function ActivationNotice({ commands }: { commands: ReturnType<typeof useSalaryEditorCommands> }) {
  const {
    readiness,
    readinessError,
    checkingActivation,
    activating,
    activationReady,
    activationState,
    refetchReadiness,
    activate,
    busy,
  } = commands;
  return (
    <Alert
      severity={
        readinessError
          ? 'error'
          : activating || checkingActivation
            ? 'info'
            : activationReady
              ? 'success'
              : 'warning'
      }
      action={
        !busy && !checkingActivation && !activationReady ? (
          <Button size="small" onClick={() => refetchReadiness()}>
            Recheck requirements
          </Button>
        ) : (
          <Button
            color="success"
            variant="contained"
            onClick={activate}
            disabled={busy || !activationReady}
            loading={activating || activationState.isLoading}
            size="small"
          >
            Activate staff
          </Button>
        )
      }
    >
      {activating
        ? 'Activating staff…'
        : checkingActivation
          ? 'Checking activation requirements…'
          : readinessError
            ? 'Unable to verify activation requirements. Recheck before activating staff.'
            : readiness?.canActivate
              ? 'Salary is ready. Activate the staff when the remaining onboarding checks are complete.'
              : 'Staff remains inactive until the activation requirements are met.'}
      {!readinessError &&
        !checkingActivation &&
        !readiness?.canActivate &&
        readiness?.blockerCodes.map((code) => (
          <Typography key={code} variant="body2">
            {activationBlockerMessage(code)}
          </Typography>
        ))}
    </Alert>
  );
}

export function SalaryStructureBuilder(props: SalaryStructureProps) {
  const {
    formik,
    onboarding,
    employeeId,
    employeeIsActive = false,
    actionContainer,
    guided = false,
  } = props;
  const draft = useSalaryEditorDraft(props);
  const {
    canManage,
    canActivate,
    templateData,
    templatesLoading,
    templatesFetching,
    templatesError,
    templateError,
    revisionData,
    revisionsLoading,
    revisionsFetching,
    salaryBasis,
    setSalaryBasis,
    effectiveMonth,
    pendingMonth,
    setPendingMonth,
    monthlyAmount,
    setMonthlyAmount,
    isOnboarding,
    calculation,
    setCalculation,
    pfManagementError,
    statutoryDraft,
    esiPoliciesError,
    esiPoliciesFetching,
    customizing,
    setCustomizing,
    setTemplateChangeAccepted,
    overrides,
    customizationReason,
    setCustomizationReason,
    initialized,
    amountTouched,
    setAmountTouched,
    reasonTouched,
    setReasonTouched,
    templates,
    templateLookupReady,
    currentRevision,
    selectedTemplate,
    selectedVersion,
    templateChangeRequired,
    calculationCurrent,
    chooseTemplate,
    reasonInvalid,
    setOverride,
    resetToTemplate,
    changeEffectiveMonth,
  } = draft;
  const [setupStep, setSetupStep] = useState(0);
  const [customizationExpanded, setCustomizationExpanded] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{
    section: 'salary' | 'statutory' | 'preview';
    selector?: string;
  } | null>(null);
  const guidedSetup = guided && !onboarding;
  const narrow = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const showReceiptInFooter = guidedSetup && narrow && Boolean(actionContainer);
  const reasonInput = useRef<HTMLInputElement>(null);
  const salaryFields = useRef<HTMLDivElement>(null);
  const statutoryFields = useRef<HTMLDivElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const previewSection = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusRequest) return;
    const group =
      focusRequest.section === 'salary'
        ? salaryFields.current
        : focusRequest.section === 'statutory'
          ? statutoryFields.current
          : (previewSection.current ?? previewButton.current);
    const target =
      (focusRequest.selector === '[name="customizationReason"]'
        ? reasonInput.current
        : focusRequest.selector
          ? group?.querySelector<HTMLElement>(focusRequest.selector)
          : null) ?? group;
    target?.scrollIntoView?.({ block: 'center' });
    target?.focus();
    setFocusRequest(null);
  }, [focusRequest]);

  const focusSection = (section: 'salary' | 'statutory' | 'preview', selector?: string) => {
    if (guidedSetup) setSetupStep(section === 'salary' ? 0 : section === 'statutory' ? 1 : 2);
    if (selector === '[name="customizationReason"]') setCustomizationExpanded(true);
    setFocusRequest({ section, selector });
  };
  const commands = useSalaryEditorCommands(props, draft, showReceiptInFooter, () =>
    focusSection('salary', '[name="customizationReason"]')
  );
  const {
    readiness,
    readinessError,
    refetchReadiness,
    activationState,
    activationCompleted,
    setEsiEditorState,
    savedReceipt,
    operationError,
    operationFailure,
    operationSection,
    hasConflict,
    operation,
    historyRefreshing,
    activating,
    historyReloadError,
    busy,
    historyUnavailable,
    refreshSetup,
    reloadSalaryHistory,
    editorState,
    salaryReadiness,
    statutoryBlocked,
    canPreview,
    calculateSalary,
    save,
    onboardingSalary,
  } = commands;
  if (
    templatesLoading ||
    revisionsLoading ||
    (!initialized && (templatesFetching || revisionsFetching))
  ) {
    return <SalaryEditorSkeleton />;
  }
  const templateSetup = (
    <SalaryTemplateSetupState
      onboarding={isOnboarding}
      failed={!templateData || templatesError}
      accessDenied={Boolean(
        templateError && 'status' in templateError && templateError.status === 403
      )}
      busy={busy}
      refresh={refreshSetup}
    />
  );
  if (!templateData || !templates.length) return templateSetup;
  if (!employeeId && !onboarding) {
    return (
      <HrNotice role="alert" severity="info">
        Save the staff first. The staff will be created as Inactive, then salary can be set up
        separately.
      </HrNotice>
    );
  }

  const employeeName =
    formik.values.fullName ||
    [formik.values.firstName, formik.values.lastName].filter(Boolean).join(' ');
  const footerStatus = getSalaryFooterStatus(editorState, salaryReadiness, {
    savedMessage: showReceiptInFooter ? savedReceipt?.message : undefined,
    operation,
    activating: activating || activationState.isLoading,
    pfManagementError,
    esiPoliciesError,
    esiPoliciesFetching,
  });

  const actions = (
    <SalaryEditorActions
      readiness={salaryReadiness}
      guidedSetup={guidedSetup}
      setupStep={setupStep}
      onboarding={Boolean(onboarding)}
      inPortal={Boolean(actionContainer)}
      busy={busy}
      saving={operation === 'save'}
      reviewReason={reasonInvalid && calculationCurrent}
      footerStatus={footerStatus}
      onSave={save}
      onFocusSection={focusSection}
    />
  );
  return (
    <Box
      display="grid"
      gap={2.5}
      sx={{
        minWidth: 0,
        gridTemplateColumns: onboarding
          ? { xs: 'minmax(0, 1fr)', md: '220px minmax(0, 1fr)' }
          : 'minmax(0, 1fr)',
        alignItems: 'start',
      }}
    >
      <SalarySetupProgress
        guidedSetup={Boolean(guidedSetup)}
        onboarding={isOnboarding}
        setupStep={setupStep}
        hasVersion={Boolean(selectedVersion)}
        onboardingReady={Boolean(onboardingSalary)}
        busy={busy}
        readiness={salaryReadiness}
        focusSection={focusSection}
        onAmountTouched={() => setAmountTouched(true)}
        focusPreview={() => {
          const target = calculation ? previewSection.current : previewButton.current;
          target?.scrollIntoView?.({ block: 'center' });
          target?.focus();
        }}
      />

      <Box
        component="fieldset"
        disabled={busy}
        sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'grid', gap: 2.5 }}
      >
        {templatesFetching && <LinearProgress aria-label="Refreshing salary templates" />}
        {templatesError && templateSetup}
        <Box
          display="flex"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          flexWrap="wrap"
        >
          {employeeName && (
            <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
              {employeeName}
              {formik.values.employeeIdentifier ? ` · ${formik.values.employeeIdentifier}` : ''}
            </Typography>
          )}
          {employeeId && (
            <EmployeeEsiDetails
              onEditorStateChange={setEsiEditorState}
              employeeId={employeeId || ''}
              employeeName={
                [formik.values.firstName, formik.values.lastName].filter(Boolean).join(' ') ||
                'Employee'
              }
              employeeIdentifier={formik.values.employeeIdentifier || ''}
              onSaved={async () => {
                setCalculation(null);
                if (canActivate && !employeeIsActive) await refetchReadiness();
              }}
            />
          )}
        </Box>
        <SalaryTemplateSection
          hidden={guidedSetup && setupStep !== 0}
          guidedSetup={guidedSetup}
          selectedTemplate={selectedTemplate}
          templates={templates}
          templateChangeRequired={templateChangeRequired}
          templateLookupReady={templateLookupReady}
          canManage={canManage}
          busy={busy}
          refreshSetup={refreshSetup}
          onAccept={() => setTemplateChangeAccepted(true)}
          chooseTemplate={chooseTemplate}
          salaryFields={salaryFields}
        >
          <SalaryAmountFields
            salaryBasis={salaryBasis}
            effectiveMonth={effectiveMonth}
            monthlyAmount={monthlyAmount}
            disabled={!canManage || busy}
            onboarding={isOnboarding}
            amountTouched={amountTouched}
            readiness={salaryReadiness}
            onBasisChange={(value) => {
              setSalaryBasis(value);
              setCalculation(null);
            }}
            onMonthChange={(month) => {
              if (statutoryDraft?.dirty) setPendingMonth(month);
              else changeEffectiveMonth(month);
            }}
            onAmountChange={(amount) => {
              setMonthlyAmount(amount);
              setCalculation(null);
            }}
            onAmountTouched={() => setAmountTouched(true)}
          />
          <Grid size={{ xs: 12, sm: 6 }} data-tax-state>
            <ProfessionalTaxState
              value={draft.jurisdictionCode}
              disabled={!canManage || busy}
              onChange={(code) => {
                draft.setJurisdictionCode(code);
                setCalculation(null);
              }}
            />
          </Grid>
        </SalaryTemplateSection>
        <SalaryStatutorySection
          draft={draft}
          props={props}
          hidden={guidedSetup && setupStep !== 1}
          busy={busy}
          pfChoiceUndeclared={editorState.pfChoiceUndeclared}
          statutoryFields={statutoryFields}
        />

        <SalaryCustomization
          hidden={guidedSetup && setupStep !== 0}
          rules={selectedVersion?.rules || []}
          expanded={customizationExpanded}
          onExpandedChange={setCustomizationExpanded}
          customizing={customizing}
          canManage={canManage}
          busy={busy}
          overrides={overrides}
          onReset={resetToTemplate}
          onCustomize={() => setCustomizing(true)}
          onOverride={setOverride}
          reasonInput={reasonInput}
          reasonError={reasonTouched && reasonInvalid}
          customizationReason={customizationReason}
          onReasonBlur={() => setReasonTouched(true)}
          onReasonChange={(reason) => {
            setCustomizationReason(reason);
            setCalculation(null);
          }}
        />

        <SalaryEditorFailure
          operationError={operationError}
          operationFailure={operationFailure}
          operationSection={operationSection}
          canManage={canManage}
          busy={busy}
          hasConflict={hasConflict}
          historyRefreshing={historyRefreshing}
          reloadSalaryHistory={reloadSalaryHistory}
          focusSection={focusSection}
          employeeId={employeeId}
        />
        <SalaryPreviewSection
          guidedSetup={guidedSetup}
          hidden={guidedSetup && setupStep !== 2}
          templateName={selectedTemplate?.name}
          effectiveMonth={effectiveMonth}
          salaryBasis={salaryBasis}
          monthlyAmount={monthlyAmount}
          onCalculate={calculateSalary}
          calculating={operation === 'calculate'}
          previewButton={previewButton}
          previewSection={previewSection}
          hasPreview={editorState.hasPreview}
          calculationCurrent={calculationCurrent}
          calculation={calculation}
          statutoryBlocked={statutoryBlocked}
          canPreview={canPreview}
        />
        {canActivate &&
        !employeeIsActive &&
        !activationCompleted &&
        (readiness?.canActivate || savedReceipt || readinessError) ? (
          <ActivationNotice commands={commands} />
        ) : null}

        {historyUnavailable ? (
          <Alert
            severity="error"
            action={
              !hasConflict && (
                <Button
                  size="small"
                  disabled={busy}
                  loading={historyRefreshing}
                  onClick={reloadSalaryHistory}
                >
                  Retry salary history
                </Button>
              )
            }
          >
            {historyReloadError ||
              'Salary history could not be loaded. Retry before saving salary.'}
          </Alert>
        ) : null}
        {revisionData?.items.length ? (
          <SalaryRevisionHistory revisions={revisionData.items} currentRevision={currentRevision} />
        ) : null}
      </Box>
      {actionContainer ? (
        createPortal(actions, actionContainer)
      ) : (
        <Box
          display="flex"
          justifyContent="flex-end"
          flexWrap="wrap"
          gap={1}
          sx={{ gridColumn: onboarding ? { xs: 1, md: 2 } : undefined }}
        >
          {actions}
        </Box>
      )}
      <ConfirmDialog
        open={pendingMonth !== null}
        onClose={() => setPendingMonth(null)}
        icon="warning"
        title="Change effective month?"
        content="Unsaved statutory details will be discarded and the selected month's registration details will load. Other salary inputs will stay as entered."
        cancelText="Keep current month"
        action={
          <Button
            variant="contained"
            onClick={() => pendingMonth && changeEffectiveMonth(pendingMonth)}
          >
            Change month
          </Button>
        }
      />
    </Box>
  );
}
