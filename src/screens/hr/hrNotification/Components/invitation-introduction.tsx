import { useRef, useState } from 'react';
import SubmitButton from 'src/components/submit-button';
import CancelButton from 'src/components/cancel-button';
import { shikshaMitraToast } from 'src/components/toast';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Alert,
  Stack,
  Button,
  Skeleton,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useInvitationIntroductionQuery,
  useSaveInvitationIntroductionMutation,
} from 'src/redux/hr/notification-history-api';

import { ReadFailure } from './notification-history';

type Props = { owner: string; editable: boolean };

export function InvitationIntroduction({ owner, editable }: Props) {
  const query = useInvitationIntroductionQuery(owner);
  const [open, setOpen] = useState(false);
  if (query.isError) return <ReadFailure error={query.error} retry={query.refetch} />;
  if (!query.currentData)
    return <Skeleton aria-label="Loading invitation introduction" height={76} />;
  const { introduction } = query.currentData;
  return (
    <Stack spacing={1}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography variant="h6">Invitation Email</Typography>
        {editable && (
          <Button color="inherit" onClick={() => setOpen(true)} disabled={query.isFetching}>
            Edit introduction
          </Button>
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
        {introduction || 'The standard invitation has no school introduction.'}
      </Typography>
      {open && editable && (
        <IntroductionEditor
          owner={owner}
          initial={introduction}
          close={() => setOpen(false)}
          saved={() => {
            setOpen(false);
            query.refetch();
          }}
        />
      )}
    </Stack>
  );
}

function IntroductionEditor({
  owner,
  initial,
  close,
  saved,
}: {
  owner: string;
  initial: string;
  close: () => void;
  saved: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [save, request] = useSaveInvitationIntroductionMutation();
  const submitting = useRef(false);
  const dirty = draft.trim() !== initial;
  const navigation = useUnsavedNavigation(dirty, { blockNavigation: request.isLoading });
  const cancel = () => navigation.requestNavigation(close);
  const invalid = /[<>@:/\\\p{Cc}\p{Cf}]|[\p{L}\d]\.[\p{L}\d]/u.test(draft);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (invalid || !dirty || submitting.current) return;
    submitting.current = true;
    try {
      await save({ owner, introduction: draft.trim() }).unwrap();
      shikshaMitraToast.success({ message: 'Invitation introduction saved' });
      saved();
    } catch {
      // The dialog stays open. Never automatically repeat a write after an uncertain result.
      submitting.current = false;
    }
  };
  return (
    <CustomDialog
      open
      title="Edit Invitation Introduction"
      maxWidth="sm"
      handleClose={cancel}
      disableClose={request.isLoading}
      guardUnsavedChanges={false}
      formProps={{ onSubmit: submit }}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          <Typography variant="body2">
            This text follows the greeting in new and regenerated invitations. The role, work
            assignment, expiry and application link stay in the email.
          </Typography>
          <TextField
            autoFocus
            fullWidth
            label="School introduction"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={request.isLoading}
            error={invalid}
            slotProps={{ htmlInput: { maxLength: 400 } }}
            helperText={
              invalid
                ? 'Use plain text without links, markup, email addresses, colons or slashes.'
                : 'Up to 400 characters. Clear this field to use the standard invitation.'
            }
          />
          {request.isError && (
            <Alert severity="error">
              Save was not confirmed. Your draft is still here. Check your access and connection
              before trying again.
            </Alert>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <CancelButton onClick={cancel} />
        <SubmitButton type="submit" loading={request.isLoading} disabled={!dirty || invalid} />
      </DialogActions>
      {navigation.confirmation}
    </CustomDialog>
  );
}
