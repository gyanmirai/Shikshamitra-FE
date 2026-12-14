'use client';

import type { RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetYearQuery } from 'src/redux/year/yearApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Alert, Button, MenuItem, TextField, Typography, DialogActions } from '@mui/material';

import { getUserAccountLabel } from './user-record';
import { ManualAcademicScopeForm } from './manual-academic-scope-form';

import type { UserRecord } from './user-record';

type AcademicPermissionDialogProps = {
  open: boolean;
  user: UserRecord | null;
  onClose: () => void;
};

export default function AcademicPermissionDialog({
  open,
  user,
  onClose,
}: AcademicPermissionDialogProps) {
  const currentYear = useSelector(
    (state: RootState) => state.globalState.currentYear
  ) as Partial<AcademicYear>;
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView =
    hasGrantedPermission(permissions, 'ShikshaMitra.UserScope.Manage') &&
    hasGrantedPermission(permissions, 'ShikshaMitra.UserScope.View');
  const canEdit = canView && hasGrantedPermission(permissions, 'ShikshaMitra.UserScope.BulkAssign');
  const [yearOverride, setYearOverride] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const { data, isLoading, isError, refetch } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetYearQuery,
    options: { skip: !open || !canView },
  });
  const years: AcademicYear[] = data?.items ?? [];
  const requestedYearId = yearOverride ?? currentYear?.id ?? '';
  const selectedYearId = years.some((year) => year.id === requestedYearId) ? requestedYearId : '';

  const changeYear = (yearId: string) => {
    if (busy) return;
    if (dirty && !window.confirm('Discard unsaved academic permission changes and switch years?'))
      return;
    setDirty(false);
    setYearOverride(yearId);
  };
  const cancel = () => {
    if (!busy && (!dirty || window.confirm('Discard unsaved academic permission changes?')))
      onClose();
  };

  return (
    <CustomDialog
      fullScreen
      title="Academic Permission"
      titleInfo="Review or edit direct academic assignments for the selected year."
      open={open}
      handleClose={onClose}
      disableClose={busy}
      hasUnsavedChanges={dirty}
    >
      {open && !canView && (
        <Alert severity="warning" sx={{ m: 2 }}>
          Academic Permission is unavailable with your current access.
        </Alert>
      )}
      {open && canView && (
        <>
          <Box
            sx={{
              p: 2,
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              gap: 2,
              alignItems: { sm: 'center' },
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                {user && getUserAccountLabel(user)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Direct assignments for the selected year
              </Typography>
            </Box>
            <TextField
              select
              fullWidth
              size="small"
              label="Academic year"
              value={selectedYearId}
              disabled={busy || isLoading || !years.length}
              onChange={(event) => changeYear(event.target.value)}
              helperText={
                isLoading
                  ? 'Loading academic years…'
                  : 'Defaults to your global academic year selection.'
              }
              sx={{ width: { xs: '100%', sm: 300 }, flexShrink: 0 }}
            >
              {years.map((year) => (
                <MenuItem key={year.id} value={year.id}>
                  {year.name}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          {isError && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" onClick={() => refetch()}>
                  Retry
                </Button>
              }
              sx={{ mx: 2, mt: 2 }}
            >
              Academic years could not be loaded. Try again.
            </Alert>
          )}
          {!isLoading && !isError && !years.length && (
            <Alert severity="info" sx={{ mx: 2, mt: 2 }}>
              No academic years are available. Add an academic year in Academic Setup before
              assigning access.
            </Alert>
          )}
          {user && selectedYearId && !isError ? (
            <ManualAcademicScopeForm
              key={`${user.id}:${selectedYearId}`}
              userId={user.id}
              academicYearId={selectedYearId}
              canEdit={canEdit}
              onSave={onClose}
              onCancel={cancel}
              onBusyChange={setBusy}
              onDirtyChange={setDirty}
            />
          ) : (
            <>
              <DialogScrollContent>
                <Typography variant="body2" color="text.secondary">
                  Choose an academic year to load this user’s direct assignments.
                </Typography>
              </DialogScrollContent>
              <DialogActions>
                <Button size="small" variant="outlined" onClick={cancel}>
                  Close
                </Button>
                {canEdit && (
                  <Button size="small" variant="contained" disabled>
                    Submit
                  </Button>
                )}
              </DialogActions>
            </>
          )}
        </>
      )}
    </CustomDialog>
  );
}
