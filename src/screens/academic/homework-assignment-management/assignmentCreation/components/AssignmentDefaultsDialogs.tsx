import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Stack, Button, Typography } from '@mui/material';

import { applyAssignmentTypeDefaults } from './assignmentFormData';

import type { useAssignmentForm } from './useAssignmentForm';

export function AssignmentDefaultsDialogs({
  assignmentForm,
}: {
  assignmentForm: ReturnType<typeof useAssignmentForm>;
}) {
  const mode = assignmentForm.submitModeRef.current;
  const submissionLabel =
    mode === 'publish'
      ? 'Publish assignment'
      : mode === 'schedule'
        ? 'Schedule assignment'
        : 'Save assignment';

  return (
    <>
      <ConfirmDialog
        open={assignmentForm.typeDefaultsDialog.value}
        disableBackdropClick
        onClose={() => {
          assignmentForm.typeDefaultsDialog.onFalse();
          assignmentForm.setPendingAssignmentTypeId(null);
        }}
        icon="info"
        title="Apply Assignment Type Defaults?"
        content={
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              The selected assignment type has pre-configured defaults for:
            </Typography>
            <Box
              component="ul"
              sx={{
                pl: 2.5,
                m: 0,
                '& li': { mb: 0.5 },
              }}
            >
              {['Submission type', 'Evaluation method & marks', 'Due date offset'].map((item) => (
                <Typography key={item} component="li" variant="body2" color="text.secondary">
                  {item}
                </Typography>
              ))}
            </Box>
            <Typography variant="body2" sx={{ mt: 1.5, fontWeight: 500 }}>
              Apply defaults or keep your current values?
            </Typography>
          </Box>
        }
        action={
          <Stack direction="row" spacing={1} sx={{ ml: 1 }}>
            <Button
              type="button"
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="solar:shield-check-bold" />}
              onClick={() => {
                assignmentForm.typeDefaultsDialog.onFalse();
                assignmentForm.setPendingAssignmentTypeId(null);
              }}
            >
              Keep Current
            </Button>
            <Button
              type="button"
              size="small"
              variant="contained"
              color="primary"
              startIcon={<Iconify icon="solar:magic-stick-3-bold" />}
              onClick={() => {
                const assignmentType = assignmentForm.activeAssignmentTypes.find(
                  (item) => item.id === assignmentForm.pendingAssignmentTypeId
                );
                if (assignmentType) {
                  assignmentForm.formik.setValues(
                    applyAssignmentTypeDefaults(assignmentForm.formik.values, assignmentType)
                  );
                }
                assignmentForm.typeDefaultsDialog.onFalse();
                assignmentForm.setPendingAssignmentTypeId(null);
              }}
            >
              Apply Defaults
            </Button>
          </Stack>
        }
      />
      <ConfirmDialog
        open={assignmentForm.overrideDialog.value}
        disableBackdropClick
        onClose={() => {
          assignmentForm.overrideDialog.onFalse();
          assignmentForm.setPendingSubmitValues(null);
          assignmentForm.pendingOverrideRef.current = false;
          assignmentForm.finishSubmission();
        }}
        icon="warning"
        title={`${submissionLabel} with your settings?`}
        content={
          <Typography variant="body2" color="text.secondary">
            The marks, submission method, evaluation, or due date differ from the assignment type
            defaults. Your selected values will be used for this assignment.
          </Typography>
        }
        action={
          <Button
            disabled={
              assignmentForm.referenceUpload.isUploading ||
              Boolean(assignmentForm.referenceUpload.error)
            }
            type="button"
            size="small"
            variant="contained"
            color="warning"
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            onClick={async () => {
              if (!assignmentForm.pendingSubmitValues) return;
              const values = assignmentForm.pendingSubmitValues;
              assignmentForm.overrideDialog.onFalse();
              assignmentForm.setPendingSubmitValues(null);
              try {
                await assignmentForm.saveAssignment(values);
              } finally {
                assignmentForm.pendingOverrideRef.current = false;
                assignmentForm.finishSubmission();
              }
            }}
          >
            {submissionLabel}
          </Button>
        }
      />
    </>
  );
}
