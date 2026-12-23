'use client';

import React from 'react';
import dayjs from 'dayjs';
import { useRouter } from 'src/routes/hooks';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { hrPaths } from 'src/constants/hr-menus';
import {
  Box,
  Alert,
  Stack,
  Button,
  Switch,
  Dialog,
  Divider,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { PolicySetupAlert } from './PolicySetupAlert';
import { ActivePolicyPicker } from './ActivePolicyPicker';
import { formatRange } from '../hr-policy-workspace-utils';
import { AssignmentPreviewPanel } from './AssignmentPreviewPanel';
import { AssignmentTargetPicker } from './AssignmentTargetPicker';
import { getAssignmentLeavePolicyName } from '../leave-policy-workspace-utils';
import { DrawerField, DrawerHeader, DrawerFormGrid, DrawerSelectField } from './HRPolicySharedUI';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';
import type { PolicyAssignmentTargetType } from '../types/hr-policy-workspace.types';

export { AssignmentPreviewPanel };
export function AssignmentPolicyDrawer({ ctx }: { ctx: HRPolicyWorkspaceContext }) {
  const {
    drawer,
    formError,
    assignmentForm,
    setAssignmentForm,
    assignmentConflict,
    assignmentDateError,
    setAssignmentDateError,
    activePayroll = [],
    activeAttendance = [],
    activeLeavePolicies = [],
    leaveSetupState,
    canOpenLeavePolicies,
    activePolicyOperation,
    isPolicyOperationActive,
    createAssignmentState,
    updateAssignmentState,
    previewPolicyAssignmentImpactState,
    canAssignPolicy,
    canPreviewImpact,
    closeDrawer,
    saveAssignment,
    previewCurrentAssignmentImpact,
  } = ctx;

  const originalForm = React.useRef(JSON.stringify(assignmentForm));
  const fromId = React.useId();
  const toId = React.useId();
  const router = useRouter();
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);
  const openLeavePolicies = () => {
    if (!canOpenLeavePolicies || isPolicyOperationActive) return;
    if (drawer?.mode !== 'view' && originalForm.current !== JSON.stringify(assignmentForm)) {
      setConfirmDiscard(true);
      return;
    }
    if (ctx.discardDrawer()) router.push(hrPaths.policies.leavePolicies);
  };

  if (!drawer || drawer.kind !== 'assignment') return null;
  const isViewMode = drawer.mode === 'view';
  const title =
    drawer.mode === 'view'
      ? 'View Assignment'
      : `${drawer.mode === 'edit' ? 'Edit' : 'New'} Assignment`;

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        height: 1,
        bgcolor: 'background.default',
      }}
    >
      <DrawerHeader
        title={title}
        helpText="Assign payroll, attendance, and leave policies to a staff member or group. Groups cover role, department, employment type, and mixed dynamic targeting."
        onClose={closeDrawer}
        closeDisabled={isPolicyOperationActive}
      />
      <Divider />
      <Box sx={{ flex: 1, overflow: 'auto', p: { xs: 2, sm: 3 } }}>
        {formError ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {formError}
          </Alert>
        ) : null}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="flex-start">
          <Stack spacing={2} sx={{ flex: 1, width: '100%' }}>
            <DrawerSelectField
              label="Target Type"
              value={assignmentForm.targetType}
              disabled={isViewMode}
              onChange={(event) => {
                setAssignmentForm((current) => ({
                  ...current,
                  targetType: event.target.value as PolicyAssignmentTargetType,
                  targetKey: '',
                  targetDisplayName: '',
                }));
                ctx.setAssignmentSampleEmployeeId('');
              }}
            >
              <MenuItem value="employee">Staff</MenuItem>
              <MenuItem value="group">Group</MenuItem>
            </DrawerSelectField>
            <AssignmentTargetPicker ctx={ctx} disabled={isViewMode} />
            {!isViewMode ? (
              <PolicySetupAlert
                state={leaveSetupState}
                policy="leave"
                canOpen={canOpenLeavePolicies && !isPolicyOperationActive}
                onOpen={openLeavePolicies}
              />
            ) : null}
            <ActivePolicyPicker
              kind="payroll"
              label="Payroll Policy *"
              academicYearId={ctx.academicYearId}
              selectedId={assignmentForm.payrollPolicyId}
              selectedName={
                assignmentForm.payrollPolicyName ||
                activePayroll.find((item) => item.id === assignmentForm.payrollPolicyId)?.name
              }
              disabled={isViewMode || !canAssignPolicy || isPolicyOperationActive}
              onChange={(choice) =>
                setAssignmentForm((current) => ({
                  ...current,
                  payrollPolicyId: choice?.id || '',
                  payrollPolicyName: choice?.name,
                }))
              }
            />
            <ActivePolicyPicker
              kind="attendance"
              label="Attendance Policy *"
              academicYearId={ctx.academicYearId}
              selectedId={assignmentForm.attendancePolicyId}
              selectedName={
                assignmentForm.attendancePolicyName ||
                activeAttendance.find((item) => item.id === assignmentForm.attendancePolicyId)?.name
              }
              disabled={isViewMode || !canAssignPolicy || isPolicyOperationActive}
              onChange={(choice) =>
                setAssignmentForm((current) => ({
                  ...current,
                  attendancePolicyId: choice?.id || '',
                  attendancePolicyName: choice?.name,
                }))
              }
            />
            <ActivePolicyPicker
              kind="leave"
              label="Leave Policy *"
              academicYearId={ctx.academicYearId}
              selectedId={assignmentForm.leavePolicyId}
              selectedName={
                assignmentForm.leavePolicyName ||
                getAssignmentLeavePolicyName(
                  activeLeavePolicies.find((item) => item.id === assignmentForm.leavePolicyId)
                )
              }
              disabled={
                isViewMode ||
                !canAssignPolicy ||
                isPolicyOperationActive ||
                !ctx.canReadLeavePolicies
              }
              onChange={(choice) =>
                setAssignmentForm((current) => ({
                  ...current,
                  leavePolicyId: choice?.id || '',
                  leavePolicyName: choice?.name,
                }))
              }
            />
            <DrawerFormGrid>
              <DrawerField
                label="Effective From *"
                inputId={fromId}
                helperText={assignmentDateError || undefined}
              >
                <DatePicker
                  value={assignmentForm.effectiveFrom ? dayjs(assignmentForm.effectiveFrom) : null}
                  onChange={(val) => {
                    setAssignmentDateError('');
                    setAssignmentForm((current) => ({
                      ...current,
                      effectiveFrom: val?.format('YYYY-MM-DD') || '',
                    }));
                  }}
                  format="DD-MM-YYYY"
                  slotProps={{
                    textField: {
                      id: fromId,
                      InputProps: {
                        'aria-labelledby': `${fromId}-label`,
                        'aria-describedby': assignmentDateError
                          ? `${fromId}-description`
                          : undefined,
                      },
                      size: 'small',
                      fullWidth: true,
                      error: Boolean(assignmentDateError),
                      disabled: isViewMode,
                    },
                  }}
                />
              </DrawerField>
              <DrawerField
                label="Effective To"
                inputId={toId}
                helperText={assignmentDateError || 'Leave blank for no end date.'}
              >
                <DatePicker
                  value={assignmentForm.effectiveTo ? dayjs(assignmentForm.effectiveTo) : null}
                  onChange={(val) => {
                    setAssignmentDateError('');
                    setAssignmentForm((current) => ({
                      ...current,
                      effectiveTo: val?.format('YYYY-MM-DD') || '',
                    }));
                  }}
                  format="DD-MM-YYYY"
                  slotProps={{
                    textField: {
                      id: toId,
                      InputProps: {
                        'aria-labelledby': `${toId}-label`,
                        'aria-describedby': `${toId}-description`,
                      },
                      size: 'small',
                      fullWidth: true,
                      placeholder: 'No end date',
                      error: Boolean(assignmentDateError),
                      disabled: isViewMode,
                    },
                  }}
                />
              </DrawerField>
            </DrawerFormGrid>
            {assignmentConflict ? (
              <Alert severity="error">
                <Stack spacing={0.5}>
                  <Typography variant="body2" fontWeight={700}>
                    Conflicts with{' '}
                    {assignmentConflict.targetDisplayName || assignmentConflict.targetKey}
                  </Typography>
                  <Typography variant="caption">
                    {formatRange(assignmentConflict.effectiveFrom, assignmentConflict.effectiveTo)}{' '}
                    - Priority {assignmentConflict.priority}
                  </Typography>
                  <Typography variant="caption">
                    Payroll: {assignmentConflict.payrollPolicyName} - Attendance:{' '}
                    {assignmentConflict.attendancePolicyName} - Leave:{' '}
                    {assignmentConflict.leavePolicyName || assignmentConflict.leavePolicyId || '-'}
                  </Typography>
                </Stack>
              </Alert>
            ) : null}
            <DrawerField label="Priority">
              <TextField
                fullWidth
                type="number"
                size="small"
                value={assignmentForm.priority}
                disabled={isViewMode}
                onChange={(event) =>
                  setAssignmentForm((current) => ({
                    ...current,
                    priority: event.target.value,
                  }))
                }
              />
            </DrawerField>
            <DrawerField label="Reason">
              <TextField
                fullWidth
                size="small"
                multiline
                minRows={2}
                value={assignmentForm.assignmentReason}
                disabled={isViewMode}
                onChange={(event) =>
                  setAssignmentForm((current) => ({
                    ...current,
                    assignmentReason: event.target.value,
                  }))
                }
              />
            </DrawerField>
            <DrawerField
              label="Status"
              help="When active, this assignment is evaluated and applied during policy resolution. If inactive, the assignment is ignored and will not apply the policies to the target."
            >
              <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 40 }}>
                <FormControlLabel
                  sx={{ m: 0 }}
                  control={
                    <Switch
                      checked={assignmentForm.isActive}
                      disabled={isViewMode}
                      onChange={(event) =>
                        setAssignmentForm((current) => ({
                          ...current,
                          isActive: event.target.checked,
                        }))
                      }
                    />
                  }
                  label={assignmentForm.isActive ? 'Active' : 'Inactive'}
                />
              </Box>
            </DrawerField>
          </Stack>
          <Box sx={{ flex: 1, width: '100%', minWidth: 0 }}>
            <AssignmentPreviewPanel ctx={ctx} />
          </Box>
        </Stack>
      </Box>
      <Divider />
      <Stack
        direction="row"
        justifyContent="flex-end"
        spacing={1.5}
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.5,
          bgcolor: 'background.paper',
          position: 'sticky',
          bottom: 0,
          zIndex: 1,
        }}
      >
        <Button
          variant="outlined"
          startIcon={<Iconify icon="basil:cross-solid" />}
          onClick={closeDrawer}
          size="small"
          disabled={isPolicyOperationActive}
        >
          {isViewMode ? 'Close' : 'Cancel'}
        </Button>
        <Button
          variant="outlined"
          disabled={!canPreviewImpact || isPolicyOperationActive}
          loading={
            previewPolicyAssignmentImpactState.isLoading ||
            activePolicyOperation?.key === 'preview-impact'
          }
          size="small"
          onClick={previewCurrentAssignmentImpact}
        >
          Preview impact
        </Button>
        {!isViewMode ? (
          <Button
            variant="contained"
            disabled={!canAssignPolicy || isPolicyOperationActive}
            loading={
              createAssignmentState.isLoading ||
              updateAssignmentState.isLoading ||
              activePolicyOperation?.key === 'save-assignment'
            }
            size="small"
            startIcon={<Iconify icon="material-symbols-light:save" width={20} height={20} />}
            onClick={saveAssignment}
          >
            {activePolicyOperation?.key === 'save-assignment' ? 'Saving...' : 'Submit'}
          </Button>
        ) : null}
      </Stack>
      <Dialog open={confirmDiscard} onClose={() => setConfirmDiscard(false)}>
        <DialogTitle>Discard changes?</DialogTitle>
        <DialogContent>Unsaved assignment changes will be lost.</DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => setConfirmDiscard(false)}>
            Keep editing
          </Button>
          <Button
            size="small"
            color="warning"
            disabled={isPolicyOperationActive}
            onClick={() => {
              setConfirmDiscard(false);
              if (ctx.discardDrawer()) router.push(hrPaths.policies.leavePolicies);
            }}
          >
            Discard and open Leave Policies
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
