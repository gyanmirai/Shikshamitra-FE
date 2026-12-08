import type { AdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Stack, Typography } from '@mui/material';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';

type Props = {
  form: AdmissionForm | null;
  publishing: boolean;
  onClose: () => void;
  onPublish: () => void;
};

export function AdmissionFormPublishDialog({
  form,
  publishing,
  onClose,
  onPublish,
}: Props) {

  return (
    <ConfirmDialog
      open={Boolean(form)}
      onClose={onClose}
      disableBackdropClick
      disableEscapeKeyDown={publishing}
      disableCancel={publishing}
      icon="success"
      title="Publish Form?"
      sx={{ '& .MuiDialogActions-root': { p: 2, borderTop: 1, borderColor: 'divider' } }}
      content={
        <Stack spacing={1.5}>
          <Typography variant="body2">
            Version {form?.version} will become available for new admission offerings. Later edits
            will open in a draft for review.
          </Typography>
        </Stack>
      }
      action={
        <LoadingButton
          size="small"
          variant="contained"
          color="inherit"
          loading={publishing}
          loadingPosition="start"
          startIcon={<Iconify icon={GlobalIcons.publish} />}
          onClick={onPublish}
        >
          Publish
        </LoadingButton>
      }
    />
  );
}
