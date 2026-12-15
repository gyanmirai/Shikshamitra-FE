'use client';

import type {
  CommunicationSetting,
  CommunicationSettingKind,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { useState, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Stack, Alert, Button, TextField, Typography, Autocomplete } from '@mui/material';
import {
  useGetCommunicationSettingListQuery,
  useChangeCommunicationSettingMutation,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { getCommunicationSettingError } from './setting-errors';

export const actionLabels = {
  archive: 'Archive',
  restore: 'Restore',
  delete: 'Delete',
};

type DecisionAction = keyof typeof actionLabels;
export type Decision = { action: DecisionAction; row: CommunicationSetting };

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
  const actionIcon = GlobalIcons[action];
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
  const searchPending = search.trim() !== searchTerm;
  const options = (
    searchPending ? [] : ((searchTerm ? results.currentData : active.currentData)?.items ?? [])
  ).filter((entry) => entry.id !== row.id);

  async function confirm() {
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
      shikshaMitraToast.success({ message: `${actionLabels[action]} completed.` });
      onSuccess();
    } catch (failure) {
      setError(getCommunicationSettingError(failure, 'Could not complete this action.').message);
      if (checkDefault) active.refetch();
      onFailure();
    }
  }

  return (
    <ConfirmDialog
      open
      title={action === 'archive' ? `Archive ${title}` : `${actionLabels[action]} ${row.name}?`}
      icon={action === 'delete' ? 'error' : 'warning'}
      onClose={onClose}
      content={
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          {action === 'archive' && (
            <Stack spacing={1}>
              <Typography variant="body2">
                Archive <strong>{row.name}</strong>?
              </Typography>
              <Alert severity="warning">
                Archived entries are hidden from new selections and remain visible in existing
                records.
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
            <Typography>This entry will be available for new selections.</Typography>
          )}
          {action === 'delete' && <Typography>This entry will be permanently removed.</Typography>}
          {checkDefault && active.isError && (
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
          {needsReplacement &&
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
      }
      action={
        <Button
          color={action === 'delete' ? 'error' : action === 'archive' ? 'inherit' : 'primary'}
          variant="contained"
          loading={isLoading}
          startIcon={<Iconify icon={actionIcon} width={16} />}
          disabled={
            (action === 'archive' && archiveReasonTooLong) ||
            (checkDefault && (!active.currentData || active.isError || active.isFetching)) ||
            (needsReplacement && (!canChooseReplacement || !replacement))
          }
          onClick={() => confirm()}
        >
          {actionLabels[action]}
        </Button>
      }
    />
  );
}
