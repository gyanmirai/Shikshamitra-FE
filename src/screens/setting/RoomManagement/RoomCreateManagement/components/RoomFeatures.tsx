import type { RootState, AppDispatch } from 'src/redux/store';
import type { RoomFeature } from 'src/redux/InstituteSetup/RoomApi/RoomApi';

import { LoadingButton } from '@mui/lab';
import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useDispatch, useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { instituteSetupPermissions } from 'src/constants/institute-setup';
import { Alert, Stack, Button, TextField, Typography } from '@mui/material';
import { useInstituteFieldPreview } from 'src/components/institute-field-formatting/use-institute-field-preview';
import {
  roomsApi,
  useGetRoomFeaturesQuery,
  useAddRoomFeatureMutation,
  useDeleteRoomFeatureMutation,
  useUpdateRoomFeatureMutation,
} from 'src/redux/InstituteSetup/RoomApi/RoomApi';

import { RoomFeatureSelection } from './RoomFeatureSelection';

interface Props {
  selected: string[];
  onChange: (features: string[]) => void;
  onBusyChange: (busy: boolean) => void;
}

export function RoomFeatures({ selected, onChange, onBusyChange }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const permission = instituteSetupPermissions.roomsManagement.room;
  const canEdit = hasGrantedPermission(permissions, `${permission}.Add`);
  const canDelete = hasGrantedPermission(permissions, `${permission}.Delete`);
  const query = useGetRoomFeaturesQuery();
  const [addFeature, { isLoading: isAdding }] = useAddRoomFeatureMutation();
  const [updateFeature, { isLoading: isUpdating }] = useUpdateRoomFeatureMutation();
  const [deleteFeature, { isLoading: isDeleting }] = useDeleteRoomFeatureMutation();
  const [extraName, setExtraName] = useState('');
  const [editing, setEditing] = useState<{ feature: RoomFeature; draft: string }>();
  const [deleting, setDeleting] = useState<RoomFeature>();
  const [deleteError, setDeleteError] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);
  const name = editing?.draft ?? extraName;
  const namePreview = useInstituteFieldPreview('rooms', 'featureName', name);
  const [error, setError] = useState('');
  const catalogue = query.data?.items ?? [];
  const knownNames = new Set(catalogue.map((feature) => feature.name));
  const namesByKey = new Map(
    catalogue.map((feature) => [feature.name.toLowerCase(), feature.name])
  );
  const selection = Array.from(
    new Set(
      selected.map((item) =>
        knownNames.has(item) ? item : (namesByKey.get(item.trim().toLowerCase()) ?? item)
      )
    )
  );
  const options = [
    ...catalogue,
    ...selection.filter((item) => !knownNames.has(item)).map((item) => ({ name: item })),
  ];
  const saving = isAdding || isUpdating || isDeleting;
  const unavailable = query.isLoading || query.isError || saving;
  const trimmedNameCanSave =
    Boolean(name.trim()) && (!editing || (canEdit && name.trim() !== editing.feature.name));
  const helpText = editing
    ? [namePreview, 'Changes apply to all rooms that use this feature.'].filter(Boolean).join(' ')
    : (namePreview && `${namePreview} Existing features keep their saved names.`) ||
      'Added features remain available for other rooms.';
  const save = async () => {
    if (unavailable || (editing && !canEdit)) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) {
      setError('Enter a feature name of 1 to 100 characters.');
      return;
    }
    setError('');
    onBusyChange(true);
    try {
      if (editing) {
        const { feature } = editing;
        const updated = await updateFeature({ id: feature.id, name: trimmed }).unwrap();
        dispatch(
          roomsApi.util.updateQueryData('getRoomFeatures', undefined, (draft) => {
            const entry = draft.items.find((item) => item.id === updated.id);
            if (entry) entry.name = updated.name;
          })
        );
        onChange(
          Array.from(
            new Set(selection.map((item) => (item === feature.name ? updated.name : item)))
          )
        );
        setEditing(undefined);
        requestAnimationFrame(() => nameInput.current?.focus());
      } else {
        const feature = await addFeature({ name: trimmed }).unwrap();
        onChange(Array.from(new Set([...selection, feature.name])));
        setExtraName('');
      }
    } catch (failure) {
      setError(
        parseApiProblemDetail(failure).detail ||
          (editing
            ? 'Feature could not be updated. Try again.'
            : 'Feature could not be added. Try again.')
      );
    } finally {
      onBusyChange(false);
    }
  };

  const remove = async () => {
    if (!deleting || !canDelete || saving) return;
    setDeleteError('');
    onBusyChange(true);
    try {
      await deleteFeature(deleting.id).unwrap();
      dispatch(
        roomsApi.util.updateQueryData('getRoomFeatures', undefined, (draft) => {
          draft.items = draft.items.filter((item) => item.id !== deleting.id);
        })
      );
      onChange(selection.filter((item) => item !== deleting.name));
      if (editing?.feature.id === deleting.id) {
        setEditing(undefined);
        setError('');
      }
      setDeleting(undefined);
      requestAnimationFrame(() => nameInput.current?.focus());
    } catch (failure) {
      setDeleteError(
        parseApiProblemDetail(failure).detail || 'Feature could not be deleted. Try again.'
      );
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <FormSectionCard
      title="Features"
      icon="mdi:format-list-checks"
      descriptionTooltip="Select features available in this room. Adding a feature saves it to the school catalogue and selects it for this room."
    >
      {query.isLoading && (
        <Typography role="status" variant="body2">
          Loading features...
        </Typography>
      )}
      {query.isError && (
        <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
          Features could not be loaded.
        </Alert>
      )}
      {!query.isLoading && !query.isError && options.length === 0 && (
        <Typography variant="body2">No room features available. Add a feature below.</Typography>
      )}
      {options.length > 0 && (
        <RoomFeatureSelection
          options={options}
          selected={selection}
          bulkDisabled={unavailable}
          onChange={onChange}
          onEdit={
            canEdit
              ? (feature) => {
                  setEditing({ feature, draft: feature.name });
                  setError('');
                  nameInput.current?.focus();
                }
              : undefined
          }
          onDelete={
            canDelete
              ? (feature) => {
                  setDeleteError('');
                  setDeleting(feature);
                }
              : undefined
          }
        />
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="flex-start">
        <TextField
          fullWidth
          size="small"
          label={editing ? 'Feature name' : 'Extra feature'}
          inputRef={nameInput}
          value={name}
          inputProps={{ maxLength: 100 }}
          onChange={(event) => {
            if (editing) setEditing({ ...editing, draft: event.target.value });
            else setExtraName(event.target.value);
            setError('');
          }}
          error={Boolean(error)}
          helperText={error || helpText}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (trimmedNameCanSave) save();
            }
          }}
        />
        <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
          {editing && (
            <Button
              type="button"
              size="small"
              onClick={() => {
                setEditing(undefined);
                setError('');
                nameInput.current?.focus();
              }}
            >
              Cancel edit
            </Button>
          )}
          <LoadingButton
            type="button"
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={editing ? GlobalIcons.sectionSave : GlobalIcons.addIcon} />}
            loading={isAdding || isUpdating}
            disabled={unavailable || !trimmedNameCanSave}
            onClick={save}
          >
            {editing ? 'Save feature' : 'Add feature'}
          </LoadingButton>
        </Stack>
      </Stack>
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(undefined)}
        title="Delete Feature?"
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              Delete <strong>{deleting?.name}</strong> from the school catalogue?
            </Typography>
            {deleteError && <Alert severity="error">{deleteError}</Alert>}
          </Stack>
        }
        action={
          <LoadingButton
            type="button"
            loading={isDeleting}
            variant="contained"
            color="error"
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            onClick={remove}
          >
            Delete feature
          </LoadingButton>
        }
      />
    </FormSectionCard>
  );
}
