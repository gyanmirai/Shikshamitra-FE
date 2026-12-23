'use client';

import type { EmployeeICardTemplate } from 'src/redux/hr/employee-icard-template-api';
import type { AcademicOrganizationSelectOption } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { useCardPhotoEdits } from 'src/components/identity-card-designer/photo-editor/use-card-photo-edits';
import {
  Box,
  Grid,
  Paper,
  Stack,
  Alert,
  Button,
  Checkbox,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { buildTemplateState } from './employee-builder-state';
import { ReadinessBar } from './components/employee-card-readiness';
import { useEmployeeCardLogo } from './hooks/use-employee-card-logo';
import { useEmployeeCardActions } from './hooks/use-employee-card-actions';
import { EmployeePrintSummary } from './components/employee-print-summary';
import { useEmployeeCardSelection } from './hooks/use-employee-card-selection';
import { EmployeePreviewWorkspace } from './components/employee-preview-workspace';
import {
  canNavigateEmployeeICardStep,
  markEmployeeICardStepCompleted,
} from './i-card-builder-utils';
import {
  EmployeeCardTemplateStep,
  EmployeeCardDesignerStep,
} from './components/employee-design-steps';

import type { BuilderState } from './employee-builder-state';
import type { EmployeeICardRow } from './i-card-staff-columns';

const steps = ['Template', 'Designer', 'Review', 'Employee', 'Export'];

export const EmployeeICardBuilder = ({
  template,
  organizations,
  academicYearId,
  academicYearName,
  handleClose,
}: {
  template: EmployeeICardTemplate | null;
  organizations: AcademicOrganizationSelectOption[];
  academicYearId?: string;
  academicYearName?: string;
  handleClose: () => void;
}) => {
  const [activeStep, setActiveStep] = useState(0);
  const [draftAcademicYearId] = useState(academicYearId);
  const [draftAcademicYearName] = useState(academicYearName);
  const scopeChanged = draftAcademicYearId !== academicYearId;
  const [state, setState] = useState<BuilderState>(() =>
    buildTemplateState(template, academicYearName)
  );
  const [completedSteps, setCompletedSteps] = useState<number[]>(() =>
    template?.id ? steps.map((_, index) => index) : []
  );
  const { photoEdits, onPhotoEdit } = useCardPhotoEdits(
    JSON.stringify({
      draftAcademicYearId,
      academicYearId,
      organization: state.organization,
      scopeChanged,
    }),
    state.selectedEmployeeIds,
    (message) => shikshaMitraToast.error({ message })
  );
  const {
    isUpdateMode,
    attempted,
    setAttempted,
    designErrors,
    dirty,
    blockNavigation,
    editingDisabled,
    handleLogoUpload,
    handleSave,
    handleExport,
  } = useEmployeeCardActions({
    state,
    setState,
    templateId: template?.id,
    academicYearId,
    scopeChanged,
    photoEdits,
    handleClose,
  });
  const router = useRouter();
  const navigation = useUnsavedNavigation(dirty, {
    push: router.push,
    blockNavigation,
  });
  const logo = useEmployeeCardLogo(state);
  const {
    employeePage,
    setEmployeePage,
    employeePageSize,
    setEmployeePageSize,
    employeeStatusFilter,
    setEmployeeStatusFilter,
    setSelectedEmployeesById,
    employeeData,
    isFetchingEmployees,
    employeeError,
    retryEmployees,
    employeeTableProps,
    readiness,
    designationOptions,
    selectedPreviewEmployees,
    sampleEmployee,
    previewEmployee,
    filteredEmployees,
    employeeColumns,
  } = useEmployeeCardSelection(state, setState, logo.url);
  const patchState = (patch: Partial<BuilderState>) => setState((prev) => ({ ...prev, ...patch }));

  const markCurrentStepCompleted = () =>
    setCompletedSteps((prev) => markEmployeeICardStepCompleted(prev, activeStep));

  const canNavigateToStep = (step: number) =>
    !scopeChanged && canNavigateEmployeeICardStep(step, activeStep, completedSteps, isUpdateMode);

  return (
    <Box sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        heading={template ? 'Update Staff I-Card' : 'Create Staff I-Card'}
        description="Configure staff cards and review both sides before export."
        links={[
          { name: 'Staff I-Card', onClick: () => navigation.requestNavigation(handleClose) },
          { name: template ? 'Update Staff I-Card' : 'Create Staff I-Card' },
        ]}
        isBack
        onBack={() => navigation.requestNavigation(handleClose)}
      />
      {scopeChanged && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          Academic year changed. Restore the original year to continue this draft, or go back and
          discard it.
        </Alert>
      )}
      <Paper
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          pt: { xs: 1, sm: 1.5 },
          boxSizing: 'border-box',
          '& .MuiStepper-root': { display: { xs: 'none', sm: 'flex' } },
        }}
      >
        <Typography
          variant="subtitle2"
          aria-live="polite"
          sx={{ display: { xs: 'block', sm: 'none' }, px: 2, pb: 0.5 }}
        >
          Step {activeStep + 1} of {steps.length}: {steps[activeStep]}
        </Typography>
        <CustomStepperWithFormik
          contentScrollMode={activeStep === 1 ? 'regions' : 'step'}
          initialValues={{}}
          steps={steps}
          activeStep={activeStep}
          validateOnChange={false}
          validationSchema={undefined}
          handleBack={() => setActiveStep((prev) => Math.max(prev - 1, 0))}
          completedSteps={completedSteps}
          isStepClickable={canNavigateToStep}
          onStepClick={(step) => {
            if (editingDisabled) return;
            if (step !== activeStep && canNavigateToStep(step)) {
              setActiveStep(step);
            }
          }}
          handleNext={async (isLastStep, _value, _formik, setLoading) => {
            if (isLastStep) {
              setLoading(true);
              try {
                const savedId = await handleSave();
                if (savedId) {
                  markCurrentStepCompleted();
                  if (photoEdits.length) navigation.requestNavigation(handleClose);
                  else handleClose();
                }
              } finally {
                setLoading(false);
              }
            } else {
              if (activeStep === 0 && !state.name.trim()) {
                setAttempted(true);
                return;
              }
              if (activeStep === 1 && designErrors.length) {
                shikshaMitraToast.error({ message: designErrors[0] });
                return;
              }
              markCurrentStepCompleted();
              setLoading(false);
              setActiveStep((prev) => Math.min(prev + 1, steps.length - 1));
            }
          }}
          onSave={async (_isLastStep, _value, _formik, setLoading) => {
            setLoading(true);
            try {
              const savedId = await handleSave();
              if (savedId) {
                markCurrentStepCompleted();
              }
            } finally {
              setLoading(false);
            }
          }}
          showSaveButton
          disableSubmit={editingDisabled}
          nextButtonLabel="Next"
          finalButtonLabel="Save & Close"
          saveButtonProps={{
            disabled: editingDisabled,
          }}
          backButtonProps={{
            disabled: editingDisabled,
          }}
          saveAndNextButtonProps={{
            disabled: editingDisabled,
          }}
          renderItem={({ activeStep: currentStep }) => (
            <Box
              component="fieldset"
              disabled={editingDisabled}
              sx={{
                p: 2,
                m: 0,
                border: 0,
                minWidth: 0,
                width: 1,
                minHeight: 0,
                ...(currentStep === 1 && { flex: 1, overflow: 'hidden' }),
              }}
            >
              <Grid
                container
                spacing={3}
                sx={{ height: currentStep === 1 ? 1 : undefined, minHeight: 0 }}
              >
                <Grid
                  size={{ xs: 12, md: currentStep === 1 ? 12 : 7 }}
                  sx={{ height: currentStep === 1 ? 1 : undefined, minHeight: 0 }}
                >
                  {currentStep === 0 && (
                    <EmployeeCardTemplateStep
                      state={state}
                      patchState={patchState}
                      disabled={editingDisabled}
                      attempted={attempted}
                      organizations={organizations}
                      onOrganizationChange={(organization) => {
                        patchState({ organization, selectedEmployeeIds: [] });
                        setSelectedEmployeesById({});
                        setEmployeePage(1);
                      }}
                    />
                  )}

                  {currentStep === 1 && (
                    <EmployeeCardDesignerStep
                      state={state}
                      patchState={patchState}
                      disabled={editingDisabled}
                      logo={logo}
                      handleLogoUpload={handleLogoUpload}
                      academicYearName={draftAcademicYearName}
                      previewEmployee={previewEmployee}
                      employees={scopeChanged ? [] : selectedPreviewEmployees}
                      photoEdits={photoEdits}
                      onPhotoEdit={onPhotoEdit}
                    />
                  )}

                  {currentStep === 2 && (
                    <Stack spacing={2}>
                      <EmployeePrintSummary
                        layout={state.layout}
                        settings={state.printSettings}
                        backSideEnabled={state.backSideEnabled}
                      />
                      {designErrors.map((message) => (
                        <Alert key={message} severity="error">
                          {message}
                        </Alert>
                      ))}
                      {!designErrors.length && (
                        <Alert severity="info">
                          Review both sides with selected staff before exporting. PDF generation
                          does not record physical printing or distribution.
                        </Alert>
                      )}
                    </Stack>
                  )}

                  {currentStep === 3 && (
                    <Stack spacing={2}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={2}
                        useFlexGap
                        flexWrap="wrap"
                      >
                        <TextField
                          label="Search staff"
                          sx={{ flex: '1 1 180px' }}
                          value={state.employeeSearch}
                          onChange={(event) => {
                            patchState({ employeeSearch: event.target.value });
                            setEmployeePage(1);
                          }}
                          size="small"
                          fullWidth
                        />
                        <CustomSelect
                          options={[{ name: 'All designations', id: 'all' }, ...designationOptions]}
                          label="Designation"
                          value={state.designationFilter}
                          onChange={(val) => {
                            patchState({
                              designationFilter: String(Array.isArray(val) ? val[0] : val),
                            });
                            setEmployeePage(1);
                          }}
                          labelKey="name"
                          valueKey="id"
                          formControlProps={{ sx: { flex: '1 1 180px', minWidth: 0 } }}
                        />
                        <CustomSelect
                          options={[
                            { name: 'All statuses', id: 'all' },
                            { name: 'Active', id: 'Active' },
                            { name: 'Inactive', id: 'Inactive' },
                          ]}
                          label="Status"
                          value={employeeStatusFilter}
                          onChange={(val) => {
                            setEmployeeStatusFilter(String(Array.isArray(val) ? val[0] : val));
                            setEmployeePage(1);
                          }}
                          labelKey="name"
                          valueKey="id"
                          formControlProps={{ sx: { flex: '1 1 180px', minWidth: 0 } }}
                        />
                      </Stack>
                      <ReadinessBar readiness={readiness} />
                      {isFetchingEmployees && (
                        <Typography variant="caption" color="text.secondary">
                          Loading staff...
                        </Typography>
                      )}
                      <CustomizableTable
                        showColumns
                        showExport={false}
                        showFullScreen
                        exportScope="all"
                        tableId="employee-icard-selection-table"
                        tableTitle="Staff selection"
                        columns={employeeColumns}
                        {...employeeTableProps}
                        data={filteredEmployees}
                        error={employeeError}
                        onRetry={retryEmployees}
                        isLoading={isFetchingEmployees}
                        isSearch={false}
                        serverSidePagination
                        totalCount={employeeData?.totalCount || 0}
                        page={employeePage - 1}
                        rowsPerPage={employeePageSize}
                        onServerPagination={(nextPage, nextSize) => {
                          setEmployeePage(nextPage);
                          setEmployeePageSize(nextSize);
                        }}
                        isShowedDense={false}
                        rowProps={(row) => ({
                          selected: state.selectedEmployeeIds.includes(
                            (row as EmployeeICardRow).id
                          ),
                        })}
                        tableContainerProps={{ sx: { maxHeight: 360 } }}
                        wrapperProps={{ sx: { maxHeight: 430 } }}
                        noDataText="No staff found for this filter."
                      />
                    </Stack>
                  )}

                  {currentStep === 4 && (
                    <Stack spacing={2}>
                      <ReadinessBar readiness={readiness} />
                      <EmployeePrintSummary
                        layout={state.layout}
                        settings={state.printSettings}
                        backSideEnabled={state.backSideEnabled}
                      />
                      <Typography variant="body2" color="text.secondary">
                        Adjust paper, sides, margins, and duplex alignment in Designer.
                      </Typography>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={state.excludeIncompleteEmployees}
                            onChange={(event) =>
                              patchState({ excludeIncompleteEmployees: event.target.checked })
                            }
                          />
                        }
                        label="Exclude staff missing photo, phone, or designation"
                      />
                      <Button
                        size="small"
                        variant="contained"
                        disabled={editingDisabled || state.selectedEmployeeIds.length === 0}
                        onClick={handleExport}
                        startIcon={<Iconify icon="solar:file-download-bold" />}
                        sx={{ alignSelf: 'flex-start' }}
                      >
                        Export Bulk PDF
                      </Button>
                    </Stack>
                  )}
                </Grid>

                {currentStep !== 1 && (
                  <Grid size={{ xs: 12, md: 5 }}>
                    <EmployeePreviewWorkspace
                      photoEdits={photoEdits}
                      state={state}
                      employees={selectedPreviewEmployees}
                      sampleEmployee={sampleEmployee}
                      academicYearName={draftAcademicYearName}
                    />
                  </Grid>
                )}
              </Grid>
            </Box>
          )}
        />
      </Paper>
      {navigation.confirmation}
    </Box>
  );
};
