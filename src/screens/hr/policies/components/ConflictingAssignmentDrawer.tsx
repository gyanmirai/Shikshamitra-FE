import type { HrPolicyAssignmentConflict } from 'src/redux/hr/hr-policy-api';

import { Box, Stack, Button, Divider, Typography } from '@mui/material';
import { SetupInlineDrawer } from 'src/screens/hr/setup/hr-setup-editor-context';

import { DrawerHeader } from './HRPolicySharedUI';
import { toLabel, formatDate } from '../hr-policy-workspace-utils';

export function ConflictingAssignmentDrawer({
  selectedConflict,
  onClose,
}: {
  selectedConflict: HrPolicyAssignmentConflict | null;
  onClose: () => void;
}) {
  return (
    <SetupInlineDrawer
      anchor="right"
      open={Boolean(selectedConflict)}
      onClose={onClose}
      PaperProps={{
        'aria-label': 'Conflicting assignment',
        sx: { width: { xs: '100%', sm: 'min(640px, 92vw)' }, maxWidth: '100%' },
      }}
    >
      <DrawerHeader
        title="Conflicting Assignment"
        helpText="Saved assignment details that conflict with the proposed policy change."
        onClose={onClose}
      />
      <Divider />
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 2.5 }}>
        <Stack spacing={1}>
          <Typography>
            {selectedConflict?.targetDisplayName || selectedConflict?.targetKey}
          </Typography>
          <Typography>Scope: {toLabel(selectedConflict?.targetType || '')}</Typography>
          <Typography>
            Effective: {formatDate(selectedConflict?.effectiveFrom)} -{' '}
            {selectedConflict?.effectiveTo
              ? formatDate(selectedConflict.effectiveTo)
              : 'No end date'}
          </Typography>
          <Typography>Priority: {selectedConflict?.priority}</Typography>
          <Typography>
            Payroll: {selectedConflict?.payrollPolicyName || selectedConflict?.payrollPolicyId}
          </Typography>
          <Typography>
            Attendance:{' '}
            {selectedConflict?.attendancePolicyName || selectedConflict?.attendancePolicyId}
          </Typography>
          <Typography>
            Leave:{' '}
            {selectedConflict?.leavePolicyName ||
              selectedConflict?.leavePolicyId ||
              'Default fallback'}
          </Typography>
          <Typography variant="body2">
            Your proposed changes remain in the editor. Return to the impact preview to continue
            reviewing them.
          </Typography>
        </Stack>
      </Box>
      <Divider />
      <Stack
        direction="row"
        justifyContent="flex-end"
        sx={{ px: { xs: 2, sm: 3 }, py: 1.5, flexShrink: 0 }}
      >
        <Button size="small" variant="outlined" onClick={onClose}>
          Return to impact
        </Button>
      </Stack>
    </SetupInlineDrawer>
  );
}
