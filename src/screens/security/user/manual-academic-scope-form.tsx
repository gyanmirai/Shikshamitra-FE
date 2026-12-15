import type { Board } from 'src/types/school';
import type { ManualAcademicScope } from 'src/redux/userScope/userScopeApi';

import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { DialogScrollContent } from 'src/components/customDialog';
import {
  useLazyGetManualAcademicScopeQuery,
  useReplaceManualAcademicScopeMutation,
} from 'src/redux/userScope/userScopeApi';
import { Box, Alert, Button, Typography, DialogActions, LinearProgress } from '@mui/material';

import { BoardScreenStep } from '../accessControl/board-screen-step';
import {
  sameManualScopes,
  isFullYearScope,
  isManualAcademicScope,
  expandManualScopes,
  updateManualScopes,
  buildManualScopeTree,
} from './manual-academic-scope-selection';

type ManualAcademicScopeFormProps = {
  userId: string;
  academicYearId: string;
  canEdit: boolean;
  onSave: () => void;
  onCancel: () => void;
  onBusyChange: (busy: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
};

const noBoards: Board[] = [];

export function ManualAcademicScopeForm({
  userId,
  academicYearId,
  canEdit,
  onSave,
  onCancel,
  onBusyChange,
  onDirtyChange,
}: ManualAcademicScopeFormProps) {
  const [read, { isFetching: isReading, isError: readError }] =
    useLazyGetManualAcademicScopeQuery();
  const [replace] = useReplaceManualAcademicScopeMutation();
  const hierarchy = useGetAcademicHierarchyQuery(academicYearId, {
    refetchOnMountOrArgChange: true,
  });
  const [baseline, setBaseline] = useState<{ scopes: ManualAcademicScope[]; revision: string }>();
  const [scopes, setScopes] = useState<ManualAcademicScope[]>([]);
  const [saveError, setSaveError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [invalidSnapshot, setInvalidSnapshot] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitInFlight = useRef(false);
  const boards = hierarchy.currentData?.items ?? noBoards;
  // Reuse the selected-year tree across checkbox changes.
  const tree = useMemo(() => buildManualScopeTree(boards), [boards]);
  const checked = expandManualScopes(tree, scopes);
  const dirty = !!baseline && !sameManualScopes(scopes, baseline.scopes);
  const canSave =
    canEdit &&
    !!baseline &&
    !readError &&
    !invalidSnapshot &&
    dirty &&
    !busy &&
    !conflict &&
    !isReading &&
    !hierarchy.isFetching &&
    !hierarchy.isError;

  const load = useCallback(
    (isCurrent: () => boolean) => {
      read({ userId, academicYearId })
        .unwrap()
        .then(
          (snapshot) => {
            if (!isCurrent()) return;
            const validSnapshot =
              Array.isArray(snapshot?.scopes) &&
              snapshot.scopes.every(isManualAcademicScope) &&
              typeof snapshot.revision === 'string' &&
              /^[a-f0-9]{64}$/i.test(snapshot.revision);
            setInvalidSnapshot(!validSnapshot);
            if (!validSnapshot) return;
            setBaseline(snapshot);
            setScopes(snapshot.scopes);
            setConflict(false);
            setSaveError('');
          },
          () => {
            // The query renders its error state. Keep the draft if a reload fails.
          }
        );
    },
    [read, userId, academicYearId]
  );

  useEffect(() => {
    let current = true;
    load(() => current);
    return () => {
      current = false;
    };
  }, [load]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const changeScope = (nodeId: string, deselect: boolean) => {
    if (!baseline || !canEdit || busy || conflict) return;
    const next = updateManualScopes({ tree, nodeId, scopes, baseline: baseline.scopes, deselect });
    if (!next) {
      setSaveError(
        'This area is covered by a broader assignment. The available hierarchy may omit some of its areas, so this change could remove other access. Remove the broader assignment directly if that is your intent.'
      );
      return;
    }
    setSaveError('');
    setScopes(next);
  };

  const save = async () => {
    if (!baseline || !canSave || submitInFlight.current) return;
    submitInFlight.current = true;
    setBusy(true);
    onBusyChange(true);
    setSaveError('');
    try {
      await replace({
        userIds: [userId],
        academicYearId,
        scopes,
        clearExisting: scopes.length === 0,
        expectedRevision: baseline.revision,
      }).unwrap();
      shikshaMitraToast.success({ message: 'Academic permissions saved.' });
      onSave();
    } catch (error) {
      const { errorCode, detail } = parseApiProblemDetail(error);
      const changed = errorCode === 'UserScope:ManualAcademicScopeChanged';
      setConflict(changed);
      setSaveError(
        changed
          ? 'Academic permissions changed after you opened this dialog. Reload the latest assignments before editing again.'
          : detail || 'Academic permissions could not be saved. Try again.'
      );
    } finally {
      submitInFlight.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  };

  const retry = () => {
    load(() => true);
    if (hierarchy.isError) hierarchy.refetch();
  };

  return (
    <>
      <DialogScrollContent sx={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
        {!canEdit && (
          <Alert severity="info" sx={{ mb: 2 }}>
            You can view these assignments.
          </Alert>
        )}
        {scopes.some(isFullYearScope) && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={
              canEdit && (
                <Button
                  color="inherit"
                  disabled={busy || conflict}
                  onClick={() => {
                    setSaveError('');
                    setScopes(scopes.filter((scope) => !isFullYearScope(scope)));
                  }}
                >
                  Remove full-year assignment
                </Button>
              )
            }
          >
            A direct full-year assignment covers all boards.
          </Alert>
        )}
        {saveError && (
          <Alert
            severity={conflict ? 'warning' : 'error'}
            sx={{ mb: 2 }}
            action={
              conflict && (
                <Button
                  color="inherit"
                  disabled={isReading}
                  onClick={() => {
                    if (
                      window.confirm('Discard this draft and load the latest academic permissions?')
                    )
                      retry();
                  }}
                >
                  Reload assignments
                </Button>
              )
            }
          >
            {saveError}
          </Alert>
        )}
        {isReading || hierarchy.isLoading ? (
          <LinearProgress aria-label="Loading academic access controls" />
        ) : readError || hierarchy.isError || invalidSnapshot ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" onClick={retry}>
                Retry
              </Button>
            }
          >
            Academic access controls could not be loaded. Try again before making changes.
          </Alert>
        ) : baseline && !boards.length ? (
          <Typography variant="body2" color="text.secondary">
            Academic hierarchy is not available for the selected year.
          </Typography>
        ) : (
          baseline && (
            <Box
              component="fieldset"
              disabled={busy}
              sx={{ flex: 1, minWidth: 0, m: 0, p: 0, border: 0 }}
            >
              <BoardScreenStep
                boards={boards}
                academicYearId={academicYearId}
                checkedItem={checked}
                onScopeToggle={changeScope}
                readOnly={!canEdit || conflict || hierarchy.isFetching}
              />
            </Box>
          )
        )}
      </DialogScrollContent>
      <DialogActions>
        <Button size="small" variant="outlined" onClick={onCancel} disabled={busy}>
          {canEdit ? 'Cancel' : 'Close'}
        </Button>
        {canEdit && (
          <Button
            size="small"
            variant="contained"
            loading={busy}
            disabled={!canSave}
            onClick={save}
          >
            Submit
          </Button>
        )}
      </DialogActions>
    </>
  );
}
