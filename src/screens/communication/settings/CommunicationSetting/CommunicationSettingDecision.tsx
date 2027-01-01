'use client';

import type {
  CommunicationSetting,
  CommunicationSettingKind,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { useState, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { shikshaMitraToast } from 'src/components/toast';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import { Stack, Alert, Button, TextField, Typography, Autocomplete, LinearProgress } from '@mui/material';
import {
  useGetCommunicationSettingListQuery,
  useChangeCommunicationSettingMutation,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { getCommunicationSettingError } from './setting-errors';
import { CommunicationSettingsDialog } from '../CommunicationSettingsDialog';

export const actionLabels = {
  archive: 'Archive',
  restore: 'Restore',
  delete: 'Delete',
  default: 'Set as default',
};

type DecisionAction = keyof typeof actionLabels;
export type Decision = { action: DecisionAction; row: CommunicationSetting };

const actionHelp: Record<DecisionAction, string> = {
  archive: 'An archive reason is optional. You can restore an archived type from the Status column.',
  restore: 'If this list has no active default, the restored type becomes the default.',
  delete: 'Deleting the default may require selecting an active replacement.',
  default: 'Each type list has its own default. Changing it only affects new records.',
};

interface DecisionProps {
  kind: CommunicationSettingKind;
  decision: Decision;
  title: string;
  canChooseReplacement: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onFailure: () => void;
}

export function CommunicationSettingDecision({
  kind,
  decision: { row, action },
  title,
  canChooseReplacement,
  onClose,
  onSuccess,
  onFailure,
}: DecisionProps) {
  const [error, setError] = useState('');
  const [archiveReason, setArchiveReason] = useState('');
  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const applySearch = useCallback(() => setSearchTerm(search.trim()), [search]);
  useDebounceEffect(applySearch, 250);
  const [replacement, setReplacement] = useState<CommunicationSetting | null>(null);
  const [change, { isLoading }] = useChangeCommunicationSettingMutation();
  const actionIcon = action === 'default' ? 'mdi:check' : GlobalIcons[action];
  const checkDefault = row.isDefault && action === 'delete';
  const archiveReasonTooLong = archiveReason.trim().length > 500;
  const active = useGetCommunicationSettingListQuery(
    { kind, status: 'active', skipCount: 0, maxResultCount: 25 },
    { skip: !checkDefault, refetchOnMountOrArgChange: true }
  );
  const results = useGetCommunicationSettingListQuery(
    { kind, status: 'active', search: searchTerm, skipCount: 0, maxResultCount: 25 },
    { skip: !checkDefault || !canChooseReplacement || !searchTerm }
  );
  const needsReplacement = checkDefault && (active.currentData?.totalCount ?? 0) > 1;
  const checkingDefault = checkDefault && active.isFetching;
  const confirmDisabled =
    (action === 'archive' && archiveReasonTooLong) ||
    (checkDefault && (!active.currentData || active.isError || checkingDefault)) ||
    (needsReplacement && (!canChooseReplacement || !replacement));
  const searchPending = search.trim() !== searchTerm;
  const options = (
    searchPending ? [] : ((searchTerm ? results.currentData : active.currentData)?.items ?? [])
  ).filter((entry) => entry.id !== row.id);

  const confirm = async () => {
    if (isLoading || confirmDisabled) return;
    setError('');
    try {
      const record = { kind, id: row.id };
      await change(
        action === 'archive'
          ? { ...record, action, reason: archiveReason.trim() }
          : action === 'delete'
            ? { ...record, action, replacementId: replacement?.id }
            : { ...record, action }
      ).unwrap();
      shikshaMitraToast.success({
        message:
          action === 'default'
            ? `${row.name} is now the default.`
            : `${actionLabels[action]} completed.`,
      });
      onSuccess();
    } catch (failure) {
      setError(getCommunicationSettingError(failure, 'Could not complete this action.').message);
      if (checkDefault) active.refetch();
      onFailure();
    }
  };

  return (
    <CommunicationSettingsDialog
      open
      title={action === 'default' ? `Set Default ${title}` : `${actionLabels[action]} ${row.name}?`}
      titleInfo={actionHelp[action]}
      severity={action === 'delete' ? 'error' : action === 'archive' ? 'warning' : 'info'}
      onClose={onClose}
      actionLabel={actionLabels[action]}
      actionIcon={actionIcon}
      actionColor={action === 'delete' ? undefined : 'inherit'}
      busy={isLoading}
      confirmDisabled={confirmDisabled}
      onConfirm={confirm}
    >
      <Stack spacing={2} sx={checkDefault ? { minHeight: 96 } : undefined}>
        {error && <Alert severity="error">{error}</Alert>}
        {action === 'archive' && (
          <Stack spacing={1}>
            <Alert severity="warning">
              Archived entries are hidden from new selections and remain visible in existing
              records.
              {row.isDefault && ' Archiving this type clears the current default.'}
            </Alert>
            <TextField
              fullWidth
              multiline
              minRows={2}
              label="Reason for archiving"
              value={archiveReason}
              disabled={isLoading}
              error={archiveReasonTooLong}
              helperText={archiveReasonTooLong ? 'Use 500 characters or fewer.' : undefined}
              onChange={(event) => setArchiveReason(event.target.value)}
            />
          </Stack>
        )}
        {action === 'restore' && (
          <Typography>
            Restore <strong>{row.name}</strong> so it is available for new selections?
          </Typography>
        )}
        {action === 'default' && (
          <Typography>
            Set <strong>{row.name}</strong> as the default {title.toLowerCase()} for new records?
          </Typography>
        )}
        {action === 'delete' && <Typography>This entry will be permanently removed.</Typography>}
        {checkingDefault && (
          <Stack spacing={1} role="status">
            <Typography variant="body2" color="text.secondary">
              Checking active replacement options…
            </Typography>
            <LinearProgress aria-hidden color="inherit" />
          </Stack>
        )}
        {checkDefault && !checkingDefault && active.isError && (
          <Alert
            severity="error"
            action={
              <Button onClick={() => active.refetch()} size="small">
                Retry
              </Button>
            }
          >
            Could not check for an active replacement.
          </Alert>
        )}
        {needsReplacement && !checkingDefault && !active.isError &&
          (canChooseReplacement ? (
            <Autocomplete
              options={options}
              filterOptions={(items) => items}
              value={replacement}
              loading={searchPending || (searchTerm ? results.isFetching : active.isFetching)}
              noOptionsText={
                searchTerm && results.isError
                  ? 'Could not search active settings.'
                  : 'No matching active entries.'
              }
              onChange={(_event, selection) => setReplacement(selection)}
              onInputChange={(_event, input, reason) => {
                if (reason === 'input' || reason === 'clear') setSearch(input);
              }}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              getOptionLabel={(option) => option.name}
              renderInput={(params) => (
                <TextField {...params} required label="Replacement default" />
              )}
            />
          ) : (
            <Alert severity="warning">
              Deleting the default and choosing a replacement requires Add/Update permission.
            </Alert>
          ))}
      </Stack>
    </CommunicationSettingsDialog>
  );
}
