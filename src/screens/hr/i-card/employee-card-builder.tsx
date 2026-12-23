'use client';

import type { EmployeeICardTemplate } from 'src/redux/hr/employee-icard-template-api';
import type { AcademicOrganizationSelectOption } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';

import { useRouter } from 'next/navigation';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { useCardPhotoEdits } from 'src/components/identity-card-designer/photo-editor/use-card-photo-edits';
import {
  validateIdentityCardLayout,
  getIdentityCardSheetLayout,
} from 'src/components/identity-card-designer';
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
import {
  useUploadEmployeeICardAssetMutation,
  useDownloadEmployeeICardsPdfMutation,
  useCreateEmployeeICardTemplateMutation,
  useUpdateEmployeeICardTemplateMutation,
} from 'src/redux/hr/employee-icard-template-api';

import { employeeCardFields } from './employee-card-values';
import { extractDominantColor } from './employee-card-logo-color';
import { ReadinessBar } from './components/employee-card-readiness';
import { useEmployeeCardLogo } from './hooks/use-employee-card-logo';
import { EmployeePrintSummary } from './components/employee-print-summary';
import { useEmployeeCardSelection } from './hooks/use-employee-card-selection';
import { EmployeePreviewWorkspace } from './components/employee-preview-workspace';
import {
  EmployeeCardTemplateStep,
  EmployeeCardDesignerStep,
} from './components/employee-design-steps';
import {
  buildTemplateState,
  getEmployeeCardDesignPayload,
  getEmployeeCardDraftSignature,
} from './employee-builder-state';
import {
  isPdfBlob,
  canNavigateEmployeeICardStep,
  updateICardBuilderPaletteColor,
  markEmployeeICardStepCompleted,
  hasPersistedEmployeeICardTemplate,
} from './i-card-builder-utils';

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
  const [savedTemplateId, setSavedTemplateId] = useState<string | null>(template?.id ?? null);
  const isUpdateMode = hasPersistedEmployeeICardTemplate(template?.id, savedTemplateId);
  const [completedSteps, setCompletedSteps] = useState<number[]>(() =>
    template?.id ? steps.map((_, index) => index) : []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [exportPending, setExportPending] = useState(false);
  const [uploadPending, setUploadPending] = useState(false);
  const [baseline, setBaseline] = useState(() => getEmployeeCardDraftSignature(state));
  const savingRef = useRef(false);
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
  const router = useRouter();
  const navigation = useUnsavedNavigation(
    photoEdits.length > 0 || getEmployeeCardDraftSignature(state) !== baseline,
    {
      push: router.push,
      blockNavigation: isSaving || exportPending || uploadPending,
    }
  );
  const logo = useEmployeeCardLogo(state);
  const designErrors = [
    ...validateIdentityCardLayout(state.layout, employeeCardFields),
    ...getIdentityCardSheetLayout(state.layout, state.printSettings).errors,
    ...(!state.backSideEnabled && state.printSettings.sideMode === 'back'
      ? ['Enable the back side or choose front output before saving.']
      : []),
  ];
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
  const [createTemplate] = useCreateEmployeeICardTemplateMutation();
  const [updateTemplate] = useUpdateEmployeeICardTemplateMutation();
  const [uploadAsset] = useUploadEmployeeICardAssetMutation();
  const [downloadPdf, { isLoading: isExporting }] = useDownloadEmployeeICardsPdfMutation();
  const editingDisabled = isSaving || isExporting || exportPending || uploadPending || scopeChanged;

  useEffect(
    () => () => {
      if (state.logoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(state.logoPreview);
      }
    },
    [state.logoPreview]
  );

  const patchState = (patch: Partial<BuilderState>) => setState((prev) => ({ ...prev, ...patch }));

  const markCurrentStepCompleted = () =>
    setCompletedSteps((prev) => markEmployeeICardStepCompleted(prev, activeStep));

  const canNavigateToStep = (step: number) =>
    !scopeChanged && canNavigateEmployeeICardStep(step, activeStep, completedSteps, isUpdateMode);

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    const preview = URL.createObjectURL(file);
    setUploadPending(true);
    try {
      const [result, dominantColor] = await Promise.all([
        uploadAsset(file).unwrap(),
        extractDominantColor(file),
      ]);
      setState((previous) => {
        const updated = dominantColor
          ? updateICardBuilderPaletteColor(previous, 'themeColor', dominantColor)
          : previous;

        return {
          ...updated,
          logoBlobName: result.blobName,
          logoMode: 1,
          logoPreview: preview,
        };
      });
      shikshaMitraToast.success({ message: 'School logo uploaded' });
    } catch {
      URL.revokeObjectURL(preview);
      shikshaMitraToast.error({ message: 'Could not upload logo' });
    } finally {
      input.value = '';
      setUploadPending(false);
    }
  };

  const handleSave = async () => {
    if (scopeChanged) {
      shikshaMitraToast.error({
        message: 'Restore the original academic year before saving this draft.',
      });
      return null;
    }
    if (savingRef.current) return null;
    savingRef.current = true;
    setAttempted(true);
    try {
      setIsSaving(true);
      if (!academicYearId) {
        shikshaMitraToast.error({ message: 'Academic year is required' });
        return null;
      }
      if (!state.name.trim()) {
        shikshaMitraToast.error({ message: 'Template name is required' });
        return null;
      }

      if (designErrors.length) {
        shikshaMitraToast.error({ message: designErrors[0] });
        return null;
      }
      const body = {
        academicYearId,
        mediumStageId: state.organization === 'all' ? null : state.organization,
        name: state.name.trim(),
        backgroundImageBlobName: null,
        logoBlobName: state.logoBlobName,
        logoMode: state.logoMode,
        schoolName: state.schoolName.trim(),
        schoolAddress: state.schoolAddress.trim(),
        qrCodeEnabled: state.qrCodeEnabled,
        barcodeEnabled: state.barcodeEnabled,
        backSideEnabled: state.backSideEnabled,
        ...getEmployeeCardDesignPayload(state),
        isActive: state.isActive,
      };

      if (savedTemplateId) {
        await updateTemplate({ id: savedTemplateId, body }).unwrap();
        setBaseline(getEmployeeCardDraftSignature(state));
        shikshaMitraToast.success({ message: 'Staff I-card template updated' });
        return savedTemplateId;
      }

      const created = await createTemplate(body).unwrap();
      setBaseline(getEmployeeCardDraftSignature(state));
      setSavedTemplateId(created.id);
      shikshaMitraToast.success({ message: 'Staff I-card template created' });
      return created.id;
    } catch (error: unknown) {
      const problem = parseApiProblemDetail(error);
      shikshaMitraToast.error({
        message:
          problem.errorCode === 'ShikshaMitra:IdentityCard:InvalidConfiguration'
            ? problem.detail
            : 'Could not save Staff I-card template',
      });
      return null;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    if (exportPending || isSaving) return;
    if (state.selectedEmployeeIds.length === 0) {
      shikshaMitraToast.error({ message: 'Select at least one staff' });
      return;
    }

    setExportPending(true);
    try {
      const templateId = await handleSave();
      if (!templateId) return;

      const blob: Blob = await downloadPdf({
        templateId,
        body: {
          employeeIds: state.selectedEmployeeIds,
          ...(photoEdits.length ? { photoEdits } : {}),
          cardsPerPage: getIdentityCardSheetLayout(state.layout, state.printSettings)
            .effectiveCardsPerPage,
          excludeIncompleteEmployees: state.excludeIncompleteEmployees,
        },
      }).unwrap();
      if (!(await isPdfBlob(blob))) {
        shikshaMitraToast.error({ message: 'Could not export Staff I-card PDF' });
        return;
      }
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Employee-I-Cards-${new Date().toISOString().slice(0, 10)}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
      shikshaMitraToast.success({ message: 'Staff I-card PDF downloaded' });
      handleClose();
    } catch (error: unknown) {
      const problem = parseApiProblemDetail(error);
      const { detail } = problem;
      if (problem.errorCode === 'ShikshaMitra:IdentityCard:InvalidConfiguration') {
        shikshaMitraToast.error({ message: detail });
      } else if (
        detail.toLowerCase().includes('required') &&
        detail.toLowerCase().includes('employee')
      ) {
        shikshaMitraToast.error({
          message:
            'No eligible staff after filtering. Uncheck "Exclude" or choose staff with complete data.',
        });
      } else {
        shikshaMitraToast.error({ message: 'Could not export Staff I-card PDF' });
      }
    } finally {
      setExportPending(false);
    }
  };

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
            if (isSaving || isExporting || exportPending || uploadPending || scopeChanged) return;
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
          disableSubmit={isSaving || isExporting || exportPending || uploadPending || scopeChanged}
          nextButtonLabel="Next"
          finalButtonLabel="Save & Close"
          saveButtonProps={{
            disabled: isSaving || isExporting || exportPending || uploadPending || scopeChanged,
          }}
          backButtonProps={{
            disabled: isSaving || isExporting || exportPending || uploadPending || scopeChanged,
          }}
          saveAndNextButtonProps={{
            disabled: isSaving || isExporting || exportPending || uploadPending || scopeChanged,
          }}
          renderItem={({ activeStep: currentStep }) => (
            <Box
              component="fieldset"
              disabled={isSaving || isExporting || exportPending || uploadPending || scopeChanged}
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
                        disabled={
                          isSaving ||
                          isExporting ||
                          exportPending ||
                          uploadPending ||
                          state.selectedEmployeeIds.length === 0
                        }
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
