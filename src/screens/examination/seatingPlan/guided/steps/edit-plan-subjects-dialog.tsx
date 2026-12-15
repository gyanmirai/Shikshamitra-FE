import type { SeatingPlanGroupDto } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/seat-allocation-v2.types';

import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import { useMemo, useState } from 'react';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import { GlobalIcons } from 'src/utils/icons';
import TextField from '@mui/material/TextField';
import { Iconify } from 'src/components/iconify';
import DialogActions from '@mui/material/DialogActions';
import SubmitButton from 'src/components/submit-button';
import FormControlLabel from '@mui/material/FormControlLabel';
import { FormSectionCard } from 'src/components/form-section-card';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { useExaminationDiscardGuard } from '../../../use-examination-discard-guard';

import type { GuidedStepProps } from '../types';

export function EditPlanSubjectsDialog({
  plan,
  workspace,
  workflow,
  onClose,
}: GuidedStepProps & { plan: SeatingPlanGroupDto; onClose: () => void }) {
  const originalIds = useMemo(
    () => plan.subjects.map((subject) => subject.examSubjectId),
    [plan.subjects]
  );
  const [name, setName] = useState(plan.name);
  const [selectedIds, setSelectedIds] = useState(originalIds);
  const [submitting, setSubmitting] = useState(false);
  const owners = useMemo(
    () =>
      new Map(
        workspace.plans.flatMap((ownerPlan) =>
          ownerPlan.subjects.map((subject) => [subject.examSubjectId, ownerPlan] as const)
        )
      ),
    [workspace.plans]
  );
  const subjectsChanged =
    selectedIds.length !== originalIds.length ||
    originalIds.some((id) => !selectedIds.includes(id));

  const dirty = subjectsChanged || name.trim() !== plan.name;
  const { requestNavigation, confirmation } = useExaminationDiscardGuard(
    dirty,
    'Your changes to this seating plan will be lost.',
    submitting
  );
  const requestClose = () => requestNavigation(onClose);

  const toggle = (subjectId: string) => {
    setSelectedIds((current) =>
      current.includes(subjectId)
        ? current.filter((id) => id !== subjectId)
        : [...current, subjectId]
    );
  };

  const save = async () => {
    if (selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      await workflow.updatePlanSubjects(plan, name, selectedIds);
      onClose();
    } catch {
      // The workflow reports the save error and the form stays open.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <CustomDialog
        open
        hasForm={false}
        guardUnsavedChanges={false}
        disableClose={submitting}
        maxWidth="sm"
        handleClose={requestClose}
        title="Edit Plan Subjects"
        titleInfo="Choose which subjects share this seating plan."
      >
        <DialogScrollContent>
          <FormSectionCard
            title="Subject Group"
            icon={GlobalIcons.report}
            descriptionTooltip="Subjects already assigned to another plan are unavailable here."
          >
            <Stack spacing={1}>
              <TextField
                size="small"
                fullWidth
                label="Plan name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                inputProps={{ maxLength: 128 }}
              />
              {workspace.availableSubjects.map((subject) => {
                const owner = owners.get(subject.examSubjectId);
                const ownedByAnotherPlan = Boolean(
                  owner && owner.seatingPlanId !== plan.seatingPlanId
                );
                return (
                  <FormControlLabel
                    key={subject.examSubjectId}
                    disabled={ownedByAnotherPlan}
                    control={
                      <Checkbox
                        size="small"
                        checked={selectedIds.includes(subject.examSubjectId)}
                        onChange={() => toggle(subject.examSubjectId)}
                      />
                    }
                    label={
                      ownedByAnotherPlan
                        ? `${subject.subjectName} — already in ${owner?.name}`
                        : subject.subjectName
                    }
                  />
                );
              })}
              {subjectsChanged && plan.allocatedStudents > 0 && (
                <Alert severity="warning">
                  Changing this group clears its {plan.allocatedStudents} saved seat assignments so
                  no student remains attached to the wrong subjects.
                </Alert>
              )}
            </Stack>
          </FormSectionCard>
        </DialogScrollContent>
        <DialogActions sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
          <Button
            size="small"
            color="inherit"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.cancel} width={16} />}
            disabled={submitting}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <SubmitButton
            type="button"
            loading={submitting}
            disabled={selectedIds.length === 0 || !dirty}
            onClick={save}
          />
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
