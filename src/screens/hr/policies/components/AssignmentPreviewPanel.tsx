import React from 'react';
import {
  Box,
  Chip,
  Alert,
  Paper,
  Stack,
  Divider,
  TableRow,
  TableCell,
  TextField,
  Typography,
  Autocomplete,
} from '@mui/material';

import { DrawerField, SectionTable } from './HRPolicySharedUI';
import { getAssignmentLeavePolicyName } from '../leave-policy-workspace-utils';
import { toLabel, formatRange, optionLabel, getErrorMessage } from '../hr-policy-workspace-utils';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

type AssignmentPreviewContext = Pick<
  HRPolicyWorkspaceContext,
  | 'assignmentForm'
  | 'assignmentPreview'
  | 'assignmentPreviewLoading'
  | 'assignmentPreviewError'
  | 'assignmentResolutionPreview'
  | 'assignmentResolutionLoading'
  | 'assignmentResolutionError'
  | 'assignmentSampleEmployeeId'
  | 'setAssignmentSampleEmployeeId'
  | 'employeeOptions'
  | 'payroll'
  | 'attendance'
  | 'leavePolicies'
  | 'canPreviewImpact'
>;

export function AssignmentPreviewPanel({ ctx }: { ctx: AssignmentPreviewContext }) {
  const {
    assignmentForm,
    assignmentPreview: legacyPreview,
    assignmentPreviewLoading: legacyPreviewLoading,
    assignmentPreviewError: legacyPreviewError,
    assignmentResolutionPreview,
    assignmentResolutionLoading,
    assignmentResolutionError,
    assignmentSampleEmployeeId,
    setAssignmentSampleEmployeeId,
    employeeOptions = [],
    payroll = [],
    attendance = [],
    leavePolicies = [],
  } = ctx;
  const sampleId = React.useId();
  const usesSample = assignmentForm.targetType === 'group' && Boolean(assignmentSampleEmployeeId);
  const resolvedCurrent =
    !assignmentResolutionLoading && !assignmentResolutionError
      ? assignmentResolutionPreview?.current
      : undefined;
  const assignmentPreview = resolvedCurrent || (usesSample ? undefined : legacyPreview);
  const assignmentPreviewLoading =
    !resolvedCurrent && (assignmentResolutionLoading || (!usesSample && legacyPreviewLoading));
  const assignmentPreviewError =
    !resolvedCurrent && (assignmentResolutionError || (!usesSample && legacyPreviewError));
  const proposed =
    !assignmentResolutionLoading &&
    !assignmentResolutionError &&
    assignmentResolutionPreview?.isComplete
      ? assignmentResolutionPreview.proposed
      : null;

  return (
    <Paper
      variant="outlined"
      sx={{
        width: '100%',
        p: 2,
        borderRadius: 1,
        bgcolor: (theme) => (theme.vars || theme).palette.background.neutral,
      }}
    >
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <Typography variant="subtitle2" fontWeight={700}>
            Assignment Preview
          </Typography>
          {assignmentPreviewLoading ? <Chip size="small" label="Resolving..." /> : null}
        </Stack>
        {assignmentPreviewError ? (
          <Alert severity="warning">
            {getErrorMessage(assignmentPreviewError, 'Could not resolve this assignment preview.')}
          </Alert>
        ) : null}
        <Box>
          <Typography variant="caption" color="text.secondary">
            This assignment applies to
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {assignmentForm.targetDisplayName || assignmentForm.targetKey || '-'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {toLabel(assignmentForm.targetType)} -{' '}
            {formatRange(assignmentForm.effectiveFrom, assignmentForm.effectiveTo)}
          </Typography>
        </Box>
        <Typography variant="subtitle2">After this assignment (proposal)</Typography>
        {assignmentForm.targetType === 'group' && ctx.canPreviewImpact ? (
          <DrawerField
            label="Sample staff"
            inputId={sampleId}
            helperText="Select staff to include their other groups and staff override. Without a sample, this preview covers only the selected group."
          >
            <Autocomplete
              id={sampleId}
              options={employeeOptions}
              value={employeeOptions.find((item) => item.id === assignmentSampleEmployeeId) || null}
              getOptionLabel={optionLabel}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              onChange={(_, value) => setAssignmentSampleEmployeeId(value?.id || '')}
              renderInput={(params) => (
                <TextField
                  {...params}
                  size="small"
                  placeholder="Select sample staff"
                  inputProps={{
                    ...params.inputProps,
                    'aria-labelledby': `${sampleId}-label`,
                    'aria-describedby': `${sampleId}-description`,
                  }}
                />
              )}
            />
          </DrawerField>
        ) : null}
        {assignmentResolutionLoading ? (
          <Typography role="status">Resolving proposed policies...</Typography>
        ) : assignmentResolutionError ? (
          <Alert severity="warning">
            Proposed policies unavailable.{' '}
            {getErrorMessage(assignmentResolutionError, 'Refresh and try again.')}
          </Alert>
        ) : proposed ? (
          <Box>
            <Typography>Payroll: {proposed.payrollPolicy?.name || 'Unknown'}</Typography>
            <Typography>Attendance: {proposed.attendancePolicy?.name || 'Unknown'}</Typography>
            <Typography>
              Leave:{' '}
              {proposed.leavePolicy
                ? getAssignmentLeavePolicyName(proposed.leavePolicy)
                : 'Unknown'}
            </Typography>
            <Typography>
              Source: {toLabel(proposed.policySource)} —{' '}
              {proposed.matchedTargetDisplayName ||
                proposed.matchedTargetKey ||
                'Default policy fallback'}
              {proposed.matchedPriority != null ? ` — Priority ${proposed.matchedPriority}` : ''}
            </Typography>
            <Typography variant="caption">
              {assignmentResolutionPreview?.scope === 'selected_group_only'
                ? 'Selected group only; individual staff and other matching groups may override this result.'
                : 'Selected staff, including matching groups and staff precedence.'}
            </Typography>
          </Box>
        ) : (
          <Typography>
            {assignmentResolutionPreview?.unavailableReason || 'Proposed policies not resolved.'}
          </Typography>
        )}
        <Typography variant="subtitle2">Selected assignment values</Typography>
        <Typography variant="body2" color="text.secondary">
          Selected {toLabel(assignmentForm.targetType)} assignment, priority{' '}
          {assignmentForm.priority || '0'}. Use Preview impact to review conflicts and write safety.
        </Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Chip
            size="small"
            label={`Payroll: ${
              payroll.find((item) => item.id === assignmentForm.payrollPolicyId)?.name || '-'
            }`}
            color="primary"
            variant="outlined"
          />
          <Chip
            size="small"
            label={`Attendance: ${
              attendance.find((item) => item.id === assignmentForm.attendancePolicyId)?.name || '-'
            }`}
            color="success"
            variant="outlined"
          />
          <Chip
            size="small"
            label={`Leave: ${
              getAssignmentLeavePolicyName(
                leavePolicies.find((item: any) => item.id === assignmentForm.leavePolicyId)
              ) || '-'
            }`}
            color="info"
            variant="outlined"
          />
        </Stack>
        <Box>
          <Typography variant="caption" color="text.secondary">
            Currently effective on {assignmentForm.effectiveFrom || 'selected date'}
          </Typography>
          {assignmentPreviewLoading ? (
            <Typography variant="body2">Resolving current policies...</Typography>
          ) : assignmentPreviewError ? (
            <Typography variant="body2">Current policies unavailable.</Typography>
          ) : !assignmentPreview ? (
            <Typography variant="body2">Current policies not resolved.</Typography>
          ) : (
            <>
              <Typography variant="body2">
                Payroll: {assignmentPreview.payrollPolicy?.name || 'Unknown'}
              </Typography>
              <Typography variant="body2">
                Attendance: {assignmentPreview.attendancePolicy?.name || 'Unknown'}
              </Typography>
              <Typography variant="body2">
                Leave:{' '}
                {assignmentPreview.leavePolicy
                  ? getAssignmentLeavePolicyName(assignmentPreview.leavePolicy)
                  : 'Unknown'}
              </Typography>
              <Typography variant="body2" fontWeight={700}>
                {assignmentPreview?.policySource
                  ? `${toLabel(assignmentPreview.policySource)} scope`
                  : 'Unknown source'}
                {assignmentPreview?.matchedPriority != null
                  ? ` - Priority ${assignmentPreview.matchedPriority}`
                  : ''}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {assignmentPreview?.matchedTargetDisplayName ||
                  assignmentPreview?.matchedTargetKey ||
                  'Default policy fallback'}
              </Typography>
            </>
          )}
        </Box>
        {!assignmentPreviewLoading &&
        !assignmentPreviewError &&
        assignmentPreview?.resolutionSteps?.length ? (
          <Box>
            <SectionTable
              tableId="hr-assignment-resolution"
              tableTitle="Assignment resolution"
              columns={['Scope', 'Target', 'Status', 'Reason', 'Priority']}
              columnDefinitions={[{}, {}, {}, {}, { filterType: 'number' }]}
            >
              {assignmentPreview.resolutionSteps.map((step, index) => (
                <TableRow key={`${step.source}-${step.targetKey || index}`} hover>
                  <TableCell>{toLabel(step.targetType || step.source)}</TableCell>
                  <TableCell>{step.targetDisplayName || step.targetKey || '-'}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={toLabel(step.status)}
                      color={step.status === 'matched' ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{toLabel(step.skipReason)}</TableCell>
                  <TableCell>{step.priority ?? '-'}</TableCell>
                </TableRow>
              ))}
            </SectionTable>
          </Box>
        ) : null}
        <Divider />
        <Typography variant="caption" color="text.secondary">
          Precedence: Staff &gt; Group &gt; Default
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Priority applies within the same scope: higher numbers win, then the later effective start
          date. A staff assignment takes precedence over group assignments regardless of their
          priority.
        </Typography>
      </Stack>
    </Paper>
  );
}
