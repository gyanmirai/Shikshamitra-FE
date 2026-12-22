'use client';

import * as Yup from 'yup';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import WorkAssignmentField from 'src/screens/hr/employee-onboarding/work-assignment-field';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';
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

import { FinalizePageHeader } from './finalize-page-header';
import { AcademicPermissionCard } from './academic-permission-card';
import { FinalizePersonalDetails } from './finalize-personal-details';
import { FinalizeApplicationReview } from './finalize-application-review';
import { FinalizeEmploymentDetails } from './finalize-employment-details';
import { SalaryStructureBuilder } from '../payroll/structure/SalaryStructureBuilder';
import { FinalizeAddress, FinalizeIdentification } from './finalize-identity-address';
import { useFinalizeWorkflow, type FinalizeWorkflowProps } from './use-finalize-workflow';

export function FinalizeWorkflow(props: FinalizeWorkflowProps) {
  const { application, returnHref, readReady, readError, onRetry } = props;
  const workflow = useFinalizeWorkflow(props);
  if (!workflow) return null;

  const {
    workflowRoot, navigation, onClose, completed, saving,
    formik, initialValues, roleLookup, shiftsData, shiftsLoading,
    steps, stepValid, step, maxStepVisited, handleBack, isStepClickable, handleStepClick, handleStepperNext,
    currentYear, academic, academicTouched, reviewTouched,
    workAssignment, updateWorkAssignment, setWorkAssignmentValid, workAssignmentValid,
    workAssignmentConfirmed, confirmAssignment,
    canManageStatutory, statutoryForm, salaryMonth, setSalary, setSalaryIssues, previewInvalidation,
    salaryEditor, setSalaryEditor, finalizeError, canSubmit, issues, reviewIssue,
  } = workflow;
  const { organizationOptions, organizationsLoading, selectedStageIds, academicPermissionScopeRows } = academic;
  const { values: form, setFieldValue: updateField } = formik;

  return (
    <Box
      ref={workflowRoot}
      data-testid="employee-onboarding-finalize-page"
      aria-busy={!readReady || saving || salaryEditor.busy}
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
        busy={saving || salaryEditor.busy}
      />
      {navigation.confirmation}
      {(saving || salaryEditor.busy) && (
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
                disabled={saving || salaryEditor.busy}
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
        disabled={!readReady || completed || saving || salaryEditor.busy}
        inert={!readReady || completed || saving || salaryEditor.busy}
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
          handleBack={handleBack}
          isStepClickable={isStepClickable}
          onStepClick={handleStepClick}
          validateForwardStepClick
          handleNext={handleStepperNext}
          validationSchema={Yup.object({})}
          finalButtonLabel="Finalize"
          saveAndNextButtonProps={{
            loading: saving,
            disabled: salaryEditor.busy,
            'aria-describedby': step === 3 ? 'onboarding-readiness' : undefined,
          }}
          disableSubmit={!canSubmit}
          backButtonProps={{
            disabled: saving || salaryEditor.busy || completed,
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
                      disabled={saving}
                      legacyDepartment={application.departmentAppliedFor}
                      confirmation={{
                        checked: workAssignmentConfirmed,
                        onChange: confirmAssignment,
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
                    disabled={saving}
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
                                        saving ||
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
                disabled={saving}
                inert={saving}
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
                          disabled={saving || !application.hasPhoto}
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
                          disabled={saving || !application.hasResume}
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
                        : saving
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
                                  !readReady || saving || salaryEditor.busy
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
