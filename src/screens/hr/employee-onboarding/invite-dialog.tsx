import type { RootState } from 'src/redux/store';

import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import PhoneInput from 'src/components/phone-input';
import { shikshaMitraToast } from 'src/components/toast';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import WorkAssignmentField from 'src/screens/hr/employee-onboarding/work-assignment-field';
import { useCreateEmployeeApplicationInviteMutation } from 'src/redux/hr/employeeOnboardingApi';
import {
  Box,
  Grid,
  Button,
  Divider,
  TextField,
  DialogActions,
  InputAdornment,
} from '@mui/material';

import { useInvitationGuard } from './use-invitation-guard';
import { getOnboardingErrorMessage } from './error-message';
import { copyToClipboard, buildPublicLink, showInviteEmailDeliveryToast } from './invite-delivery';
import {
  emptyWorkAssignment,
  workAssignmentRequest,
  type EmployeeWorkAssignment,
} from './work-assignment';

type InviteFormState = {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  mobileNo: string;
  positionAppliedFor: string;
  workAssignment: EmployeeWorkAssignment;
};

const defaultInviteForm: InviteFormState = {
  firstName: '',
  middleName: '',
  lastName: '',
  email: '',
  mobileNo: '',
  positionAppliedFor: '',
  workAssignment: emptyWorkAssignment(),
};

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export function InviteDialog({
  open,
  owner,
  onClose,
}: {
  open: boolean;
  owner: string;
  onClose: () => void;
}) {
  return open ? <InviteForm owner={owner} onClose={onClose} /> : null;
}

function InviteForm({ owner, onClose }: { owner: string; onClose: () => void }) {
  const captureInvitation = useInvitationGuard(owner);
  const [form, setForm] = useState<InviteFormState>(defaultInviteForm);
  const [createInvite] = useCreateEmployeeApplicationInviteMutation();
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const emailError = Boolean(form.email) && !isValidEmail(form.email);
  const [workAssignmentValid, setWorkAssignmentValid] = useState(true);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const canCreateInvite = isValidEmail(form.email) && workAssignmentValid;
  const { workAssignment, ...fields } = form;
  const dirty = workAssignment.mode !== 'decideLater' || Object.values(fields).some(Boolean);
  const { requestNavigationWithoutReset, confirmation } = useUnsavedNavigation(dirty, {
    blockNavigation: saving,
    guardContextChanges: true,
    onNavigationApproved: onClose,
  });
  const close = () => requestNavigationWithoutReset(onClose);

  const updateField = (field: keyof InviteFormState, value: string | EmployeeWorkAssignment) =>
    setForm((current) => ({ ...current, [field]: value }));

  const handleCreate = async () => {
    if (!canCreateInvite || submitting.current) return;
    const isCurrent = captureInvitation();
    submitting.current = true;
    setSaving(true);
    try {
      const result = await createInvite({
        owner,
        body: {
          ...form,
          email: form.email.trim(),
          workAssignment: workAssignmentRequest(form.workAssignment),
        },
      }).unwrap();
      if (!isCurrent()) return;
      await copyToClipboard(buildPublicLink(result.publicPath), 'Application link', isCurrent);
      if (!isCurrent()) return;
      showInviteEmailDeliveryToast(
        result.emailDeliverySucceeded,
        'Invite created and emailed',
        'Invite created, but email failed',
        result.emailDeliveryMessage
      );
      onClose();
    } catch (error) {
      if (!isCurrent()) return;
      shikshaMitraToast.error({
        message: getOnboardingErrorMessage(error, 'Could not create invite'),
      });
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  const dialog = (
    <CustomDialog
      open
      handleClose={close}
      disableClose={saving}
      guardUnsavedChanges={false}
      maxWidth="sm"
      data-testid="employee-onboarding-invite-dialog"
      title="Create Onboarding Invite"
      titleInfo="Create an application link for a new staff member."
    >
      <DialogScrollContent>
        <FormBusyRegion busy={saving} label="Creating invite…" showOverlay={false}>
          <Grid container spacing={2} sx={{ pt: 2 }}>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="First name"
                value={form.firstName}
                onChange={(e) => {
                  const val = e.target.value;
                  const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
                  if (/^[A-Za-z ]*$/.test(newName)) {
                    updateField('firstName', newName);
                  }
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="Middle name"
                value={form.middleName}
                onChange={(e) => {
                  const val = e.target.value;
                  const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
                  if (/^[A-Za-z ]*$/.test(newName)) {
                    updateField('middleName', newName);
                  }
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="Last name"
                value={form.lastName}
                onChange={(e) => {
                  const val = e.target.value;
                  const newName = val ? val.charAt(0).toUpperCase() + val.slice(1) : '';
                  if (/^[A-Za-z ]*$/.test(newName)) {
                    updateField('lastName', newName);
                  }
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="Email"
                required
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
                error={emailError}
                helperText={emailError ? 'Enter a valid email address.' : ' '}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mr: 0.5 }}>
                        <Iconify icon="mdi-light:email" width={22} color="text.disabled" />
                        <Divider orientation="vertical" flexItem sx={{ height: 20, my: 'auto' }} />
                      </Box>
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <PhoneInput
                name="mobileNo"
                value={form.mobileNo || ''}
                onChange={(value) => updateField('mobileNo', value ?? '')}
                label="Primary Contact No. (optional)"
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="Position"
                value={form.positionAppliedFor}
                onChange={(event) => updateField('positionAppliedFor', event.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <WorkAssignmentField
                value={form.workAssignment}
                currentYear={currentYear}
                disabled={saving}
                onChange={(value) => updateField('workAssignment', value)}
                onValidityChange={setWorkAssignmentValid}
              />
            </Grid>
          </Grid>
        </FormBusyRegion>
      </DialogScrollContent>
      <Divider sx={{ pb: 2 }} />
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          onClick={close}
          disabled={saving}
          variant="outlined"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleCreate}
          disabled={!canCreateInvite || saving}
          loading={saving}
          size="small"
          startIcon={<Iconify icon="mdi:link-plus" />}
        >
          Create link
        </Button>
      </DialogActions>
    </CustomDialog>
  );

  return (
    <>
      {dialog}
      {confirmation}
    </>
  );
}
