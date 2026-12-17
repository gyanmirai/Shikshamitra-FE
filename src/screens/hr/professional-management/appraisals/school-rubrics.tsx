import type { Criterion } from 'src/redux/hr/appraisals-api';

import { useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Alert, Stack, Button, MenuItem, TextField, LinearProgress } from '@mui/material';
import {
  useSaveRubricMutation,
  useAppraisalRubricsQuery,
  useArchiveRubricMutation,
} from 'src/redux/hr/appraisals-api';

import { criteriaError } from './fields';

export function SchoolRubrics({
  owner,
  criteria,
  apply,
}: {
  owner: string;
  criteria: Criterion[];
  apply: (items: Criterion[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState(false);
  const query = useAppraisalRubricsQuery(owner, { skip: !open });
  const [save, saving] = useSaveRubricMutation();
  const [archive, archiving] = useArchiveRubricMutation();
  const items = query.isError ? [] : (query.currentData ?? []);
  const selected = items.find((item) => item.id === id);
  const busy = saving.isLoading || archiving.isLoading;
  const canSave = !!name.trim() && !criteriaError(criteria) && items.length < 100;
  const commit = async (remove: boolean) => {
    if (busy) return;
    setConfirm(false);
    try {
      if (remove) {
        if (!selected) return;
        await archive({ owner, id: selected.id }).unwrap();
        setId('');
      } else {
        if (!canSave) return;
        const added = await save({ owner, body: { name: name.trim(), criteria } }).unwrap();
        setName('');
        setId(added.id);
      }
      shikshaMitraToast.success({
        message: remove ? 'Rubric archived.' : 'Rubric saved for the school.',
      });
    } catch {
      shikshaMitraToast.error({
        message: remove
          ? 'Could not archive this rubric. Refresh and check your access.'
          : 'Could not save the rubric. Check the name is unique and try again.',
      });
    }
  };
  return (
    <>
      <Button size="small" aria-expanded={open} onClick={() => setOpen(!open)}>
        School rubric library
      </Button>
      {open &&
        (query.isError ? (
          <Alert
            severity="error"
            action={
              <Button size="small" onClick={() => query.refetch()}>
                Retry
              </Button>
            }
          >
            Could not load school rubrics.
          </Alert>
        ) : query.isFetching ? (
          <LinearProgress aria-label="Loading library" />
        ) : (
          <Stack spacing={1.5}>
            {items.length ? (
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
                <TextField
                  size="small"
                  fullWidth
                  select
                  label="Saved rubric"
                  value={selected?.id ?? ''}
                  onChange={(e) => setId(e.target.value)}
                >
                  {items.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </TextField>
                <Button
                  disabled={!selected || busy || !!criteria.length}
                  size="small"
                  onClick={() => selected && apply(selected.criteria)}
                >
                  Use rubric
                </Button>
                <Button
                  color="error"
                  disabled={!selected || busy}
                  size="small"
                  onClick={() => setConfirm(true)}
                >
                  Archive
                </Button>
              </Stack>
            ) : (
              <Alert severity="info">
                No shared rubrics yet. Add criteria to save the first one.
              </Alert>
            )}
            {criteria.length > 0 && (
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
                <TextField
                  fullWidth
                  size="small"
                  label="New rubric name"
                  slotProps={{ htmlInput: { maxLength: 120 } }}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  helperText={
                    items.length >= 100
                      ? 'Archive a rubric to free a slot.'
                      : 'Save the criteria below for all school managers. Remove current criteria to use a different rubric.'
                  }
                />
                <Button
                  size="small"
                  loading={saving.isLoading}
                  disabled={!canSave || busy}
                  onClick={() => commit(false)}
                >
                  Save rubric
                </Button>
              </Stack>
            )}
          </Stack>
        ))}
      <ConfirmDialog
        open={confirm && !!selected}
        title="Archive rubric?"
        icon="warning"
        content={`Remove ${selected?.name} from the school library? Existing cycles and the current draft will keep their criteria.`}
        onClose={() => setConfirm(false)}
        action={
          <Button color="error" variant="contained" size="small" onClick={() => commit(true)}>
            Archive
          </Button>
        }
      />
    </>
  );
}
