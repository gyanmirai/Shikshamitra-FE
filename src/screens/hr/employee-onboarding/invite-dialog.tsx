import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import PhoneInput from 'src/components/phone-input';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import WorkAssignmentField from 'src/screens/hr/employee-onboarding/work-assignment-field';
import { useCreateEmployeeApplicationInviteMutation } from 'src/redux/hr/employeeOnboardingApi';
import {
  Box,
  Grid,
  Button,
  Divider,
  TextField,
  DialogActions,
  DialogContent,
  InputAdornment,
} from '@mui/material';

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
export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form, setForm] = useState<InviteFormState>(defaultInviteForm);
  const [createInvite, { isLoading }] = useCreateEmployeeApplicationInviteMutation();
  const emailError = Boolean(form.email) && !isValidEmail(form.email);
  const [workAssignmentValid, setWorkAssignmentValid] = useState(true);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const canCreateInvite = isValidEmail(form.email) && workAssignmentValid;

  const updateField = (field: keyof InviteFormState, value: string | EmployeeWorkAssignment) =>
    setForm((current) => ({ ...current, [field]: value }));

  const handleCreate = async () => {
    if (!canCreateInvite || isLoading) return;
    try {
      const result = await createInvite({
        ...form,
        email: form.email.trim(),
        workAssignment: workAssignmentRequest(form.workAssignment),
      }).unwrap();
      await copyToClipboard(buildPublicLink(result.publicPath), 'Application link');
      showInviteEmailDeliveryToast(
        result.emailDeliverySucceeded,
        'Invite created and emailed',
        'Invite created, but email failed',
        result.emailDeliveryMessage
      );
      setForm(defaultInviteForm);
      onClose();
    } catch (error) {
      shikshaMitraToast.error({
        message: getOnboardingErrorMessage(error, 'Could not create invite'),
      });
    }
  };

  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      maxWidth="sm"
      data-testid="employee-onboarding-invite-dialog"
      title={
        <Box display="flex" alignItems="center" gap={1}>
          Create onboarding invite
          <CustomTooltip
            arrow
            placement="right"
            sx={{ textAlign: 'justify' }}
            title="Create an invite link to onboard a new staff."
          >
            <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
          </CustomTooltip>
        </Box>
      }
    >
      <DialogContent>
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
              disabled={isLoading}
              onChange={(value) => updateField('workAssignment', value)}
              onValidityChange={setWorkAssignmentValid}
            />
          </Grid>
        </Grid>
      </DialogContent>
      <Divider sx={{ pb: 2 }} />
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          onClick={onClose}
          variant="outlined"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <LoadingButton
          variant="contained"
          onClick={handleCreate}
          disabled={!canCreateInvite}
          loading={isLoading}
          size="small"
          startIcon={<Iconify icon="mdi:link-plus" />}
        >
          Create link
        </LoadingButton>
      </DialogActions>
    </CustomDialog>
  );
}
