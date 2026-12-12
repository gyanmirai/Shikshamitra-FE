import type { AdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Stack, Typography } from '@mui/material';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';

type Props = {
  form: Pick<AdmissionForm, 'name' | 'version'> | null;
  publishing: boolean;
  onClose: () => void;
  onPublish: () => void;
};

export function AdmissionFormPublishDialog({ form, publishing, onClose, onPublish }: Props) {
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
          <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
            {form?.name}
          </Typography>
          <Typography variant="body2">
            Version {form?.version} will become available for new admission offerings. The published
            version is read-only. Later edits will open in a draft for review.
          </Typography>
        </Stack>
      }
      action={
        <LoadingButton
          size="small"
          variant="contained"
          color="inherit"
          loading={publishing}
          startIcon={<Iconify icon={GlobalIcons.publish} />}
          onClick={onPublish}
        >
          Publish
        </LoadingButton>
      }
    />
  );
}
