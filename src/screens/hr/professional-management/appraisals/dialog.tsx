import type { ReactNode } from 'react';
import type { Staff } from 'src/redux/hr/appraisals-api';

import { useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useAppraisalStaffQuery } from 'src/redux/hr/appraisals-api';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Alert, Stack, Button, TextField, Autocomplete, DialogActions } from '@mui/material';

import { pilotErrorMessage } from '../pilot/teacher-pilot-ui';

export const staffLabel = (staff: Staff) => `${staff.name} (${staff.code})`;

export function StaffPicker({
  owner,
  academicYearId,
  excludeCycleId,
  label,
  value,
  onChange,
}: {
  owner: string;
  academicYearId: string;
  excludeCycleId?: string;
  label: string;
  value: Staff | null;
  onChange: (next: Staff | null) => void;
}) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  useDebounceEffect(() => setSearch(input.trim()), 300, [input]);
  const query = useAppraisalStaffQuery(
    { owner, academicYearId, search, excludeCycleId },
    { skip: !open || search !== input.trim() }
  );
  const data = query.currentData;
  return (
    <Autocomplete
      fullWidth
      size="small"
      value={value}
      getOptionLabel={staffLabel}
      getOptionKey={(item) => item.id}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      onInputChange={(_, text, reason) => setInput(reason === 'input' ? text : '')}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      onChange={(_, next) => onChange(next)}
      loading={query.isFetching || search !== input.trim()}
      options={query.isError ? [] : (data?.items ?? [])}
      noOptionsText={query.isError ? 'Could not load staff. Reopen to retry.' : 'No matching staff'}
      filterOptions={(options) => options}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          helperText={
            open && data && data.totalCount > data.items.length
              ? 'Type a name or code to narrow the list.'
              : undefined
          }
        />
      )}
    />
  );
}

export function ActionDialog({
  cycleAction,
  title,
  info,
  close,
  dirty,
  submit,
  action,
  children,
  confirmation,
  validation,
}: {
  cycleAction?: 'launch' | 'append';
  title: string;
  info: string;
  close: () => void;
  dirty: boolean;
  submit: () => Promise<unknown>;
  action?: string;
  children: ReactNode;
  confirmation?: string;
  validation?: string;
}) {
  const [confirm, setConfirm] = useState<'discard' | 'save'>();
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const status =
    failure && typeof failure === 'object' && 'status' in failure ? failure.status : null;
  const denied = status === 403 || status === 404;
  const blocked = denied || (!cycleAction && status === 409);
  const failureMessage =
    cycleAction === 'launch' && status === 409
      ? 'A cycle with this name already exists in the selected year. Check whether it launched before choosing another name.'
      : cycleAction === 'append' && status === 409
        ? 'Check for staff already assigned to this cycle. Remove them from this batch before trying again.'
        : status === 400 && (cycleAction || action === 'Reassign reviewer')
          ? 'Check dates and active staff accounts. Staff need Self access. Reviewers need review access and scope for the assigned staff. Contributors need review access and must be outside the review pair.'
          : pilotErrorMessage(failure);
  const requestClose = () => {
    if (pending.current) return;
    if (dirty && !denied) setConfirm('discard');
    else close();
  };
  const send = async () => {
    if (pending.current || blocked || validation) return;
    pending.current = true;
    setBusy(true);
    setConfirm(undefined);
    try {
      await submit();
      shikshaMitraToast.success({ message: 'Appraisal records updated.' });
      close();
    } catch (error) {
      setFailure(error);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const discard = confirm === 'discard';
  return (
    <>
      <CustomDialog
        open
        title={title}
        titleInfo={info}
        fullWidth
        maxWidth="md"
        hasForm={false}
        disableClose={busy}
        guardUnsavedChanges={false}
        handleClose={requestClose}
      >
        <DialogScrollContent>
          {!denied && (
            <Box
              component="fieldset"
              disabled={busy || blocked}
              sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
            >
              <Stack spacing={2}>{children}</Stack>
            </Box>
          )}
        </DialogScrollContent>
        {failure != null && <Alert severity="error">{failureMessage}</Alert>}
        {validation && !denied && <Alert severity="info">{validation}</Alert>}
        <DialogActions>
          <Button size="small" disabled={busy} onClick={requestClose}>
            {action && !denied ? 'Cancel' : 'Close'}
          </Button>
          {action && !blocked && (
            <Button
              size="small"
              loading={busy}
              variant="contained"
              disabled={!!validation}
              onClick={() => setConfirm('save')}
            >
              {action}
            </Button>
          )}
        </DialogActions>
      </CustomDialog>
      <ConfirmDialog
        icon={discard ? 'warning' : 'info'}
        open={!!confirm}
        title={discard ? 'Discard changes?' : `${action}?`}
        content={discard ? 'Your unsaved edits will be lost.' : confirmation}
        cancelText="Keep editing"
        onClose={() => setConfirm(undefined)}
        action={
          <Button
            size="small"
            variant="contained"
            color={discard ? 'error' : 'primary'}
            onClick={discard ? close : send}
          >
            {discard ? 'Discard changes' : action}
          </Button>
        }
      />
    </>
  );
}
