'use client';

import type { AcademicYear } from 'src/types/school';
import type {
  AdmissionCycle,
  CreateUpdateAdmissionCycle,
} from 'src/redux/student/admissions/admission-cycles-api';

import { useRef, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Grid, DialogActions } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { AdmissionDialogTitle } from './admission-dialog-title';
import { CycleDateFields } from './cycle-dialog/cycle-date-fields';
import { useAdmissionCloseGuard } from './use-admission-close-guard';
import { CycleDetailsFields } from './cycle-dialog/cycle-details-fields';
import { useAdmissionCycleForm } from './cycle-dialog/use-admission-cycle-form';
import {
  getAdmissionCycleToday,
  getAdmissionCycleEarliestOpeningDate,
} from './cycle-dialog/cycle-date-limits';

export type AdmissionCycleDialogProps = {
  open: boolean;
  onClose: () => void;
  academicYearId: string;
  academicYears: AcademicYear[];
  academicYearsLoading: boolean;
  academicYearsError: boolean;
  editingCycle?: AdmissionCycle | null;
  saving: boolean;
  onSave: (values: CreateUpdateAdmissionCycle) => Promise<void>;
};

export function AdmissionCycleDialog({
  open,
  onClose,
  academicYearId,
  academicYears,
  academicYearsLoading,
  academicYearsError,
  editingCycle,
  saving,
  onSave,
}: AdmissionCycleDialogProps) {
  const formik = useAdmissionCycleForm({
    academicYearId,
    academicYears,
    academicYearsLoading,
    academicYearsError,
    editingCycle,
    onSave,
    onClose,
  });
  useFormikErrorFocus(formik);
  const { errors, submitCount, isSubmitting, isValidating } = formik;
  const notifiedSubmit = useRef(0);
  useEffect(() => {
    if (!open || submitCount === 0) {
      notifiedSubmit.current = 0;
      return;
    }
    if (isSubmitting || isValidating || notifiedSubmit.current === submitCount) return;
    notifiedSubmit.current = submitCount;
    const message = [...new Set(Object.values(errors).filter(Boolean))].join(' ');
    if (message) shikshaMitraToast.error({ message });
  }, [open, errors, submitCount, isSubmitting, isValidating]);
  const earliestOpening =
    !editingCycle && !academicYearsLoading && !academicYearsError
      ? getAdmissionCycleEarliestOpeningDate(academicYears, formik.values.academicYearId)
      : undefined;
  const today = getAdmissionCycleToday();
  const closeWithoutSaving = () => {
    formik.resetForm();
    onClose();
  };

  const guard = useAdmissionCloseGuard(formik.dirty, saving || formik.isSubmitting, open);
  const handleClose = () => guard.requestNavigation(closeWithoutSaving);

  return (
    <CustomDialog
      open={open}
      guardUnsavedChanges={false}
      disableClose={saving || formik.isSubmitting}
      formProps={{
        noValidate: true,
        onSubmit: (event) => {
          event.preventDefault();
          formik.handleSubmit();
        },
      }}
      handleClose={handleClose}
      title={
        <AdmissionDialogTitle
          title={editingCycle ? 'Edit Admission Cycle' : 'Create Admission Cycle'}
          helpText="Save the cycle as a draft first. Applicants can apply only after it is published and while the application window is open."
          helpLabel="Admission cycle information"
        />
      }
      maxWidth="sm"
    >
      {open && academicYearsError && (
        <StudentFeedback notificationKey="admission-cycle:academic-years" severity="error">
          Could not load academic years. Close the dialog and try again.
        </StudentFeedback>
      )}
      <DialogScrollContent>
        <FormSectionCard
          title="Cycle Details"
          icon={GlobalIcons.admissionDetails}
          descriptionTooltip="For a new cycle, applications can open up to one year before the academic year starts. New cycles remain drafts until published."
        >
          <Grid container spacing={1.5}>
            <CycleDetailsFields
              formik={formik}
              academicYears={academicYears}
              academicYearsError={academicYearsError}
              academicYearsLoading={academicYearsLoading}
              saving={saving}
            />
            <CycleDateFields
              formik={formik}
              minimumOpeningDate={earliestOpening ?? today}
              minimumClosingDate={today}
              disabled={saving || (!editingCycle && !earliestOpening)}
            />
          </Grid>
        </FormSectionCard>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <LoadingButton
          variant="outlined"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={handleClose}
          disabled={saving}
        >
          Cancel
        </LoadingButton>
        <LoadingButton
          variant="contained"
          size="small"
          type="submit"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          loading={saving}
          disabled={!editingCycle && (academicYearsLoading || academicYearsError)}
        >
          Submit
        </LoadingButton>
      </DialogActions>
      {guard.confirmation}
    </CustomDialog>
  );
}
