import type { RootState } from 'src/redux/store';
import type { SetupEditorState } from 'src/screens/hr/setup/hr-setup-editor-context';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import CustomDialog from 'src/components/customDialog';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Alert, Button, Typography, DialogActions } from '@mui/material';
import { HrSetupEditorContext } from 'src/screens/hr/setup/hr-setup-editor-context';

import { PFForm } from '../setting/pf-rule-form';

const emptyEditor: SetupEditorState = { dirty: false, busy: false, save: null };

export function SalaryPfRuleRecovery({
  effectiveMonth,
  missingRules,
  disabled,
  onRuleCreated,
}: {
  effectiveMonth: string;
  missingRules: boolean;
  disabled: boolean;
  onRuleCreated: (id: string) => void;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAddRule = hasGrantedPermission(permissions, `${hrPermissions.payroll.settings.pfRule}.Add`);
  const [open, setOpen] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [editor, setEditor] = useState(emptyEditor);
  const close = () => {
    setOpen(false);
    setDiscard(false);
    setEditor(emptyEditor);
  };
  const requestClose = () => {
    if (editor.busy) return;
    if (editor.dirty) setDiscard(true);
    else close();
  };
  if (!canAddRule)
    return missingRules ? (
      <Alert severity="warning">
        No PF rules are effective for this payroll month.
        <Typography variant="body2">Ask your HR administrator to add an effective PF rule.</Typography>
      </Alert>
    ) : null;
  return (
    <>
      {missingRules && (
        <Alert severity="warning">
          No PF rules are effective for this payroll month. Add an active rule to continue with PF.
          <Button size="small" disabled={disabled} onClick={() => setOpen(true)}>
            Add PF rule
          </Button>
        </Alert>
      )}
      {open && (
        <CustomDialog
          open
          bodyId="salary-pf-rule-form"
          title="Create PF Rule"
          maxWidth="sm"
          hasForm={false}
          guardUnsavedChanges={false}
          disableClose={editor.busy}
          handleClose={requestClose}
        >
          <Box sx={{ p: 2, overflowY: 'auto' }}>
            <HrSetupEditorContext.Provider value={setEditor}>
              <PFForm
                editData={null}
                initialEffectiveFrom={`${effectiveMonth}-01`}
                onSavedRule={onRuleCreated}
                handleClose={(_, saved) => {
                  if (saved) close();
                }}
              />
            </HrSetupEditorContext.Provider>
          </Box>
          <DialogActions>
            <Button disabled={editor.busy} onClick={requestClose}>Cancel</Button>
            <Button
              variant="contained"
              loading={editor.busy}
              disabled={!editor.save}
              onClick={() => editor.save?.()}
            >
              Submit
            </Button>
          </DialogActions>
        </CustomDialog>
      )}
      {discard && (
        <ConfirmDialog
          open
          title="Discard Changes?"
          icon="warning"
          onClose={() => setDiscard(false)}
          content="Your unsaved PF rule changes will be lost."
          cancelText="Keep editing"
          action={<Button color="warning" variant="contained" onClick={close}>Discard changes</Button>}
        />
      )}
    </>
  );
}
