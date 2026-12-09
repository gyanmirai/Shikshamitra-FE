import { GlobalIcons } from 'src/utils/icons';
import { useId, useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import ShakingTextField from 'src/components/shaking-text-field';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';

import { FinanceLifecycleImpact } from './FinanceLifecycleImpact';

interface FinanceVersionImpactDialogProps {
  name: string;
  usages: readonly string[];
  /** Omit when this dialog only creates versions for future use. */
  canUpdateExisting?: boolean;
  requireReason?: boolean;
  reasonTarget?: 'published uses' | 'existing uses';
  emptyUsageMessage?: string;
  unavailableMessage?: string;
  loading?: boolean;
  error?: boolean;
  saving?: boolean;
  onRetry?: () => void;
  onCancel: () => void;
  onSave: (updateExisting: boolean, reason?: string) => void;
}

export function FinanceVersionImpactDialog({
  name,
  usages,
  canUpdateExisting,
  requireReason = false,
  reasonTarget = 'published uses',
  emptyUsageMessage = 'No uses were found in your scope.',
  unavailableMessage = 'There are no eligible uses you can update.',
  loading,
  error,
  saving,
  onRetry,
  onCancel,
  onSave,
}: FinanceVersionImpactDialogProps) {
  const descriptionId = useId();
  const saveDisabled = loading || error || saving;
  const showsUpdateExisting = canUpdateExisting !== undefined;
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(false);

  const updateExisting = () => {
    if (!requireReason) {
      onSave(true);
      return;
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setReasonError(true);
      reasonInput.current?.focus();
      return;
    }
    onSave(true, trimmedReason);
  };

  return (
    <CustomDialog
      open
      title="Create a New Version?"
      titleInfo={
        showsUpdateExisting
          ? 'Review the affected records before choosing where to apply the new version.'
          : 'Review where the current version is used before saving.'
      }
      maxWidth="sm"
      aria-describedby={descriptionId}
      headerSx={{ boxShadow: 'none' }}
      handleClose={onCancel}
      disableClose={saving}
      guardUnsavedChanges={false}
      hasForm={false}
    >
      <DialogScrollContent>
        <Stack spacing={{ xs: 1.5, sm: 2 }} sx={{ overflowWrap: 'anywhere' }}>
          <Typography id={descriptionId} variant="body2">
            Save these changes to a new version of <strong>{name}</strong>.
          </Typography>
          {loading && <Typography role="status">Checking where this version is used…</Typography>}
          {error && (
            <Alert
              severity="error"
              action={
                onRetry && (
                  <Button type="button" size="small" disabled={saving} onClick={onRetry}>
                    Retry
                  </Button>
                )
              }
            >
              Usage could not be loaded.
            </Alert>
          )}
          {!loading && !error && (
            <>
              {usages.length > 0 ? (
                <FinanceLifecycleImpact usages={usages} />
              ) : (
                <Typography variant="body2">{emptyUsageMessage}</Typography>
              )}
              {showsUpdateExisting && !canUpdateExisting && (
                <Typography variant="body2" color="text.secondary">
                  {unavailableMessage}
                </Typography>
              )}
              {canUpdateExisting && requireReason && (
                <ShakingTextField error={reasonError} sx={{ pt: 0.5 }}>
                  <TextField
                    name="versionChangeReason"
                    label={`Reason for updating ${reasonTarget}`}
                    size="small"
                    fullWidth
                    required
                    multiline
                    minRows={2}
                    maxRows={4}
                    inputRef={reasonInput}
                    value={reason}
                    disabled={saving}
                    error={reasonError}
                    helperText={
                      reasonError
                        ? `Enter a reason to update ${reasonTarget}.`
                        : `Required when updating ${reasonTarget}.`
                    }
                    onChange={(event) => {
                      setReason(event.target.value);
                      setReasonError(false);
                    }}
                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: 500 } }}
                  />
                </ShakingTextField>
              )}
            </>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions
        disableSpacing
        sx={{
          p: 2,
          boxShadow: 'none',
          borderTop: 1,
          borderColor: 'divider',
          gap: { xs: 1, sm: 1.5 },
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          flexWrap: { xs: 'nowrap', sm: 'wrap' },
          '& > .MuiButton-root': { m: 0, whiteSpace: 'normal', textAlign: 'center' },
        }}
      >
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          autoFocus
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          disabled={saving}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="small"
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          disabled={saveDisabled}
          onClick={() => onSave(false)}
        >
          Create version for future use
        </Button>
        {showsUpdateExisting && (
          <Button
            type="button"
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.edit} />}
            disabled={saveDisabled || !canUpdateExisting}
            onClick={updateExisting}
          >
            Create version and update existing uses
          </Button>
        )}
      </DialogActions>
    </CustomDialog>
  );
}
