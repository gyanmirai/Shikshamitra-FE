import { hrPaths } from 'src/constants/hr-menus';
import CustomDialog from 'src/components/customDialog';
import { RouterLink } from 'src/routes/components/router-link';
import { Alert, Stack, Button, Typography, DialogActions, DialogContent } from '@mui/material';

import { salaryEditorHref } from '../payroll/structure/salary-editor-navigation';

export function StaffCreatedDialog({
  createdEmployee,
  canOpenProfile,
  canOpenEdit,
  canOpenSalary,
  onClose,
}: {
  createdEmployee?: { id: string; name: string; rehire?: boolean };
  canOpenEdit: boolean;
  canOpenProfile: boolean;
  canOpenSalary: boolean;
  onClose: () => void;
}) {
  return (
    <CustomDialog
      open={Boolean(createdEmployee)}
      handleClose={onClose}
      title="Staff created"
      maxWidth="sm"
      hasForm={false}
    >
      <DialogContent>
        <Stack spacing={2}>
          <Alert severity="warning">
            <Typography variant="subtitle2">Payroll setup required</Typography>
            <Typography variant="body2">
              {createdEmployee?.name || 'The staff member'} is inactive.
              {!canOpenEdit &&
                ' Ask a staff editor to complete the remaining profile details.'}{' '}
              {createdEmployee?.rehire
                ? 'Complete the new payroll setup and verify permissions. Use Change Status to approve sign-in for this employment period.'
                : 'Salary setup and activation are separate steps.'}
            </Typography>
          </Alert>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button size="small" onClick={onClose}>
          Close
        </Button>
        {createdEmployee && canOpenProfile && (
          <Button size="small" href={`${hrPaths.employee.list}?employee=${createdEmployee.id}`}>
            View staff
          </Button>
        )}
        {createdEmployee && canOpenSalary && (
          <Button
            size="small"
            component={RouterLink}
            href={salaryEditorHref(
              createdEmployee.id,
              `${hrPaths.employee.list}?employee=${createdEmployee.id}`
            )}
            variant="contained"
          >
            Set up salary
          </Button>
        )}
      </DialogActions>
    </CustomDialog>
  );
}
