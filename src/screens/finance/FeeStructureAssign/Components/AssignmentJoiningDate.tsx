import { useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useAdmissionJoiningDate } from 'src/screens/student/admissions/fee-selection/use-admission-joining-date';
import { AdmissionJoiningDateField } from 'src/screens/student/admissions/fee-selection/admission-joining-date-field';

export default function AssignmentJoiningDate({
  applicationId,
  onSaved,
}: {
  applicationId: string;
  onSaved: () => unknown;
}) {
  const date = useAdmissionJoiningDate(applicationId, {
    enabled: true,
    assignmentInputsReady: false,
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await date.saveDate();
      await onSaved();
    } catch (failure) {
      setError(
        parseApiProblemDetail(failure).detail || 'Could not save the actual joining date. Try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={1}>
      <AdmissionJoiningDateField controller={date} disabled={saving} />
      {error && <Alert severity="error">{error}</Alert>}
      {date.state?.canEdit && (
        <Button
          type="button"
          variant="outlined"
          loading={saving}
          disabled={!date.canSaveDate}
          onClick={save}
          sx={{ alignSelf: 'flex-start' }}
        >
          Save joining date
        </Button>
      )}
    </Stack>
  );
}
