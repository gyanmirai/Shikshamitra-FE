import { hrPaths } from 'src/constants/hr-menus';
import { LoadingButton } from 'src/components/loading-button';
import { Box, Alert, Button, Typography } from '@mui/material';
import { HrSetupLink, HrSetupRefresh } from 'src/screens/hr/recovery/hr-setup-controls';

import SalaryTemplateReview from './salary-template-review';
import SalaryTemplateConfigure from './salary-template-configure';
import { EarningEsiTreatmentDialog } from './earning-esi-treatment-dialog';
import SalaryTemplateComponentPicker from './salary-template-component-picker';
import { createTemplateRule, normalizeRuleOrder } from './salary-template-editor-utils';
import { type WorkflowProps, useSalaryTemplateWorkflow } from './use-salary-template-workflow';

export function SalaryTemplateWorkflow(props: WorkflowProps) {
  const { isCreate, readOnly, catalogData, onClose, onReload, onRefreshCatalog } = props;
  const {
    embedded,
    openTask,
    template,
    formik,
    templateId,
    esiPolicies,
    esiPoliciesError,
    refetchEsiPolicies,
    versionData,
    expanded,
    setExpanded,
    setPendingFocus,
    contentRef,
    showIssues,
    calculationState,
    addKind,
    setAddKind,
    serverError,
    sampleAmount,
    setSampleAmount,
    effectiveMonth,
    setEffectiveMonth,
    preview,
    setPreview,
    previewError,
    previewRecovery,
    reviewingEsiTreatment,
    setReviewingEsiTreatment,
    canReviewEsiTreatment,
    previewFields,
    hasPreviewed,
    reviewAfterEsiChange,
    previewCurrent,
    componentNames,
    availableComponents,
    canCreateComponent,
    allComponentsAdded,
    closeComponentPicker,
    refreshPickerCatalog,
    issues,
    validateConfiguration,
    runSample,
    busy,
    valid,
    previewStatus,
  } = useSalaryTemplateWorkflow(props);
  return (
    <Box
      component="form"
      noValidate
      onSubmit={formik.handleSubmit}
      sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Box
        ref={contentRef}
        role="region"
        aria-label="Salary template configuration"
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: embedded ? 'visible' : 'auto',
          p: embedded ? 0 : { xs: 1, md: 2 },
          scrollPaddingBlock: 2,
        }}
      >
        <Box
          component="fieldset"
          disabled={busy}
          inert={busy || undefined}
          aria-busy={busy}
          sx={{
            border: 0,
            p: 0,
            m: 0,
            minWidth: 0,
            display: 'grid',
            gap: 3,
            opacity: busy ? 0.6 : 1,
          }}
        >
          {!readOnly &&
            catalogData &&
            !catalogData.items.some((item) => item.lineKind === 'EARNING') && (
              <Alert severity="warning">
                <Typography variant="subtitle2">No active earning components</Typography>
                <Typography variant="body2">
                  An active earning component is required. Review salary components in a new tab,
                  then return here and refresh setup. Your template entries stay in this tab.
                </Typography>
                <HrSetupLink setup="components" />
                <HrSetupRefresh
                  refresh={async () => {
                    setPreview(null);
                    await onRefreshCatalog();
                  }}
                  disabled={busy || calculationState.isLoading}
                />
              </Alert>
            )}
          {!readOnly &&
            formik.values.defaultEsiManagementMode === 'IN_PLATFORM' &&
            !esiPoliciesError &&
            esiPolicies &&
            !esiPolicies.some((item) => !item.isArchived) && (
              <Alert severity="warning">
                <Typography variant="subtitle2">No active ESIC policies</Typography>
                <Typography variant="body2">
                  An ESIC policy is required for calculation in ShikshaMitra. Review statutory setup
                  in a new tab, then return here and refresh setup. Your template entries stay in
                  this tab.
                </Typography>
                <HrSetupLink setup="statutory" />
                <HrSetupRefresh
                  refresh={async () => {
                    setPreview(null);
                    const result = await refetchEsiPolicies();
                    if (result.error) throw new Error('ESIC policies could not be refreshed.');
                  }}
                  disabled={busy || calculationState.isLoading}
                />
              </Alert>
            )}
          <SalaryTemplateConfigure
            previewMonth={effectiveMonth}
            formik={formik}
            readOnly={readOnly}
            componentNames={componentNames}
            expanded={expanded}
            onToggle={(id) =>
              setExpanded((current) => {
                const next = new Set(current);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onReveal={(id) => setPendingFocus(`salary-rule-${id}`)}
            onAdd={setAddKind}
            issues={showIssues ? issues : []}
          />
          <SalaryTemplateReview
            salaryBasis={formik.values.defaultSalaryBasis}
            readOnly={readOnly}
            previewCurrent={Boolean(previewCurrent)}
            hasPreviewed={hasPreviewed}
            busy={busy}
            sampleAmount={sampleAmount}
            setSampleAmount={setSampleAmount}
            effectiveMonth={effectiveMonth}
            setEffectiveMonth={setEffectiveMonth}
            runSample={runSample}
            calculating={calculationState.isLoading}
            archived={template?.status === 'ARCHIVED'}
            previewError={previewError}
            previewGuidance={previewRecovery?.guidance}
            previewDetails={previewRecovery?.details}
            previewValidationFields={previewRecovery?.fields}
            reviewEsiTreatment={previewRecovery?.previewAction === 'esiTreatment'}
            onReviewEsiTreatment={
              canReviewEsiTreatment ? () => setReviewingEsiTreatment(true) : undefined
            }
            previewFields={previewFields}
            onCorrect={(field) => {
              const firstRule = formik.values.rules.find(
                (rule) => rule.lineKind === (field === 'deductions' ? 'DEDUCTION' : 'EARNING')
              );
              if ((field === 'rules' || field === 'deductions') && firstRule) {
                setExpanded((current) => new Set(current).add(firstRule.componentId));
              }
              setPendingFocus(
                field === 'rules' || field === 'deductions'
                  ? firstRule
                    ? `salary-rule-${firstRule.componentId}`
                    : field === 'deductions'
                      ? 'salary-deductions'
                      : 'salary-earnings'
                  : field === 'pfRuleId'
                    ? 'salary-default-pf-rule'
                    : field === 'effectiveMonth'
                      ? 'salary-preview-effective-month'
                      : 'salary-preview-monthly-amount'
              );
            }}
            calculation={previewCurrent ? preview?.result.calculation : undefined}
            versions={versionData?.items || []}
          />
        </Box>
      </Box>
      <Box
        component="footer"
        sx={{
          flexShrink: 0,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          p: { xs: 1, md: 2 },
          display: 'grid',
          gap: 1,
        }}
      >
        {serverError && (
          <Alert
            severity="error"
            action={
              templateId ? (
                <Button size="small" variant="outlined" onClick={onReload} disabled={busy}>
                  Reload
                </Button>
              ) : undefined
            }
          >
            {serverError}
          </Alert>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {!embedded && (
            <Button size="small" type="button" variant="outlined" onClick={onClose} disabled={busy}>
              {readOnly ? 'Close' : 'Cancel'}
            </Button>
          )}
          <Typography
            id="salary-preview-status"
            role="status"
            variant="body2"
            color="text.secondary"
            sx={{ flex: '1 1 220px', order: { xs: -1, sm: 0 }, width: { xs: '100%', sm: 'auto' } }}
          >
            {previewStatus}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              ml: 'auto',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            {!readOnly && !valid && (
              <Button
                size="small"
                type="button"
                variant="outlined"
                disabled={busy || calculationState.isLoading}
                onClick={validateConfiguration}
              >
                Review configuration
              </Button>
            )}
            {!readOnly && valid && !previewCurrent && (
              <Button
                size="small"
                type="button"
                variant="outlined"
                disabled={busy || calculationState.isLoading}
                onClick={runSample}
              >
                {hasPreviewed
                  ? 'Refresh salary preview'
                  : previewError
                    ? 'Retry salary preview'
                    : isCreate
                      ? 'Preview before creating'
                      : 'Preview before saving'}
              </Button>
            )}
            {!readOnly && !embedded && (
              <LoadingButton
                size="small"
                variant="contained"
                type="submit"
                loading={busy}
                aria-describedby="salary-preview-status"
                disabled={!valid || !previewCurrent || calculationState.isLoading || busy}
              >
                {isCreate ? 'Create Template' : 'Save Changes'}
              </LoadingButton>
            )}
          </Box>
        </Box>
      </Box>
      {reviewingEsiTreatment && canReviewEsiTreatment && (
        <EarningEsiTreatmentDialog
          initialMonth={effectiveMonth}
          initialComponentId={
            previewRecovery?.unclassifiedEarnings?.find((earning) =>
              formik.values.rules.some(
                (rule) => rule.lineKind === 'EARNING' && rule.componentId === earning.componentId
              )
            )?.componentId
          }
          onClose={() => setReviewingEsiTreatment(false)}
          onSaved={reviewAfterEsiChange}
        />
      )}
      {addKind && (
        <SalaryTemplateComponentPicker
          kind={addKind}
          options={availableComponents}
          allComponentsAdded={allComponentsAdded}
          canCreate={canCreateComponent}
          createHref={
            addKind === 'EARNING'
              ? hrPaths.payroll.settings.earningComponents
              : hrPaths.payroll.settings.deductionComponents
          }
          onCreate={
            openTask
              ? () => {
                  const task = addKind === 'EARNING' ? 'earnings' : 'deductions';
                  closeComponentPicker();
                  openTask(task);
                }
              : undefined
          }
          blocked={busy || calculationState.isLoading}
          refresh={refreshPickerCatalog}
          onClose={closeComponentPicker}
          onSubmit={(component) => {
            formik.setFieldValue(
              'rules',
              normalizeRuleOrder([
                ...formik.values.rules,
                createTemplateRule(component, formik.values.rules.length),
              ])
            );
            setExpanded((value) => new Set(value).add(component.componentId));
            setPendingFocus(`salary-rule-${component.componentId}`);
            closeComponentPicker();
          }}
        />
      )}
    </Box>
  );
}
