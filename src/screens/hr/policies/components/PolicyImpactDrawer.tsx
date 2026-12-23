'use client';

import type { HrPolicyAssignmentConflict } from 'src/redux/hr/hr-policy-api';

import React from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { HrNotice, HrLoadingNotice } from 'src/screens/hr/components/hr-notice';
import { SetupInlineDrawer } from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  Box,
  Chip,
  Alert,
  Stack,
  Button,
  Divider,
  TableRow,
  TableCell,
  Accordion,
  Typography,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import { PolicyImpactPeriods } from './PolicyImpactPeriods';
import { PolicyImpactWarnings } from './PolicyImpactWarnings';
import { cleanVersionDisplayValue } from '../hr-policy-ui-utils';
import { toLabel, formatNumber } from '../hr-policy-workspace-utils';
import { EmptyRows, DrawerHeader, SectionTable } from './HRPolicySharedUI';
import { ConflictingAssignmentDrawer } from './ConflictingAssignmentDrawer';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export function PolicyImpactDrawer({ ctx }: { ctx: HRPolicyWorkspaceContext }) {
  const {
    impactDrawerOpen,
    impactPreview,
    impactPreviewError,
    pendingImpactAction,
    isPolicyOperationActive,
    activePolicyOperation,
    drawerTransitionDuration,
    previewPolicyImpactState,
    previewPolicyAssignmentImpactState,
    closeImpactDrawer,
    confirmPendingImpactAction,
  } = ctx;

  const [selectedConflict, setSelectedConflict] = React.useState<HrPolicyAssignmentConflict | null>(
    null
  );
  React.useEffect(() => {
    if (!impactDrawerOpen) setSelectedConflict(null);
  }, [impactDrawerOpen]);

  const conflictCount = impactPreview?.effectiveAssignmentConflicts?.length ?? 0;
  const isPreviewLoading =
    previewPolicyImpactState.isLoading || previewPolicyAssignmentImpactState.isLoading;
  return (
    <SetupInlineDrawer
      anchor="right"
      open={impactDrawerOpen}
      onClose={closeImpactDrawer}
      transitionDuration={drawerTransitionDuration}
      PaperProps={{ sx: { width: { xs: '100%', md: 560 } } }}
    >
      <DrawerHeader
        title="Policy Impact"
        helpText="Preview how this action affects staff, assignments, versions, and risks before confirming."
        onClose={closeImpactDrawer}
        closeDisabled={isPolicyOperationActive}
      />
      <Divider />
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
        <Box
          sx={{
            px: 2.5,
            pt: 2.5,
            pb: 1.5,
            minHeight: 0,
            overflow: 'auto',
            flexShrink: 1,
            maxHeight: impactPreview ? '55%' : undefined,
          }}
        >
          <Stack spacing={1.5}>
            {impactPreviewError ? <Alert severity="error">{impactPreviewError}</Alert> : null}
            {isPreviewLoading ? (
              <HrLoadingNotice>Loading impact preview...</HrLoadingNotice>
            ) : !impactPreview && !impactPreviewError ? (
              <HrNotice>Impact preview is not loaded yet.</HrNotice>
            ) : null}
            {impactPreview?.resolutionSummary ? (
              <HrNotice severity="info" sx={{ py: 0.75 }}>
                {impactPreview.resolutionSummary}
              </HrNotice>
            ) : null}

            {impactPreview ? (
              <>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    label={toLabel(impactPreview.policyType)}
                    color="primary"
                    variant="outlined"
                  />
                  <Chip size="small" label={toLabel(impactPreview.action)} variant="outlined" />
                  <Chip
                    size="small"
                    label={`v${impactPreview.currentVersion ?? '-'} -> v${impactPreview.proposedVersion ?? '-'}`}
                  />
                  <Chip
                    size="small"
                    label={`${formatNumber(impactPreview.affectedEmployeeCount)} staff`}
                  />
                  <Chip
                    size="small"
                    label={`${formatNumber(impactPreview.affectedAssignmentCount)} assignments`}
                  />
                  <Chip
                    size="small"
                    label={`${formatNumber(impactPreview.lockedPayrollMonths?.length)} locked months`}
                    color={impactPreview.lockedPayrollMonths?.length ? 'error' : 'default'}
                  />
                </Stack>

                <PolicyImpactWarnings
                  impactPreview={impactPreview}
                  openConflictingAssignment={setSelectedConflict}
                />
                {conflictCount > 0 ? (
                  <Accordion
                    key={`conflicts-${impactPreview.confirmationToken || impactPreview.action}`}
                    defaultExpanded
                    disableGutters
                    elevation={0}
                    sx={{
                      backgroundColor: (theme) =>
                        `${(theme.vars || theme).palette.background.neutral} !important`,
                      border: '1px solid',
                      borderColor: 'warning.light',
                      borderRadius: '8px !important',
                      overflow: 'hidden',
                      '&:before': { display: 'none' },
                      '& .MuiAccordionSummary-root': {
                        backgroundColor: (theme) =>
                          `${(theme.vars || theme).palette.background.neutral} !important`,
                      },
                      '& .MuiAccordionDetails-root': {
                        backgroundColor: (theme) =>
                          `${(theme.vars || theme).palette.background.neutral} !important`,
                      },
                    }}
                  >
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 44, py: 0 }}>
                      <Typography variant="subtitle2" color="text.primary">
                        Effective Policy Conflicts&nbsp;
                        <Typography component="span" variant="caption" color="text.secondary">
                          ({conflictCount})
                        </Typography>
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{ pt: 0, pb: 1.5, px: 2 }}>
                      <Stack spacing={1}>
                        {(impactPreview.effectiveAssignmentConflicts ?? []).map((conflict) => (
                          <Box
                            key={`${conflict.employeeId}-${conflict.date}`}
                            sx={{
                              p: 1.25,
                              borderRadius: 1,
                              bgcolor: 'background.paper',
                              border: (theme) =>
                                `1px solid ${(theme.vars || theme).palette.divider}`,
                            }}
                          >
                            <Typography variant="body2" fontWeight={600} color="text.primary">
                              {conflict.employeeName || conflict.employeeId}
                            </Typography>
                            <Typography variant="caption" display="block" color="text.secondary">
                              Winner:{' '}
                              {conflict.winningAssignment?.targetDisplayName ||
                                conflict.winningAssignment?.targetKey ||
                                '-'}
                            </Typography>
                            <Typography variant="caption" display="block" color="text.secondary">
                              Candidates:{' '}
                              {conflict.candidateAssignments
                                .map(
                                  (candidate) =>
                                    `${candidate.targetDisplayName || candidate.targetKey} (${toLabel(candidate.status)}: ${toLabel(candidate.skipReason)})`
                                )
                                .join(', ')}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    </AccordionDetails>
                  </Accordion>
                ) : null}
              </>
            ) : null}
          </Stack>
        </Box>

        {impactPreview ? (
          <>
            <Divider />
            <Box sx={{ flex: 1, overflow: 'auto', px: 2.5, py: 2 }}>
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2">Current versus proposed rules</Typography>
                {impactPreview.ruleDifferencesStatus === 'calculated' ? (
                  impactPreview.ruleDifferences?.length ? (
                    <SectionTable columns={['Rule', 'Current', 'Proposed']}>
                      {impactPreview.ruleDifferences.map((difference) => (
                        <TableRow key={difference.fieldKey || difference.field}>
                          <TableCell>
                            {difference.fieldLabel || toLabel(difference.field)}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                            {cleanVersionDisplayValue(
                              difference.fromDisplayValue ?? difference.fromValue,
                              { full: true }
                            )}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                            {cleanVersionDisplayValue(
                              difference.toDisplayValue ?? difference.toValue,
                              { full: true }
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </SectionTable>
                  ) : (
                    <Typography variant="body2">No rule changes in the compared fields.</Typography>
                  )
                ) : (
                  <Typography variant="body2">
                    {impactPreview.ruleDifferencesStatus === 'new_policy'
                      ? 'New policy: there is no saved configuration to compare.'
                      : 'Rule comparison not calculated for this action.'}
                  </Typography>
                )}
              </Box>
              <Stack spacing={1.5} sx={{ mb: 2 }}>
                <PolicyImpactPeriods
                  title="Affected Payroll Periods"
                  description="Review and recompute required where indicated"
                  periods={impactPreview.affectedPayrollMonths}
                  canOpen={ctx.canOpenPayrollWorkbench}
                />
                <PolicyImpactPeriods
                  title="Locked Payroll Periods"
                  description="Blocked: locked payroll must remain unchanged"
                  periods={impactPreview.lockedPayrollMonths}
                  canOpen={ctx.canOpenPayrollWorkbench}
                />
                <PolicyImpactPeriods
                  title="Attendance Evaluation Periods"
                  description="Attendance evaluation may need recomputation"
                  periods={impactPreview.affectedAttendanceEvaluationMonths}
                  canOpen={ctx.canOpenAttendanceRegister}
                  attendancePeriod
                />
              </Stack>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Affected Staff&nbsp;
                <Typography component="span" variant="caption" color="text.secondary">
                  ({formatNumber(impactPreview.affectedEmployees?.length ?? 0)})
                </Typography>
              </Typography>
              <SectionTable
                tableId="hr-policy-affected-staff"
                tableTitle="Affected staff"
                columns={['Staff', 'Department', 'Type']}
              >
                {impactPreview.affectedEmployees?.length ? (
                  impactPreview.affectedEmployees.map((employee) => (
                    <TableRow key={employee.employeeId} hover>
                      <TableCell>
                        <Stack spacing={0.25}>
                          <Typography variant="body2">
                            {employee.employeeName || employee.employeeId}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {employee.employeeCode}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>{employee.department || '-'}</TableCell>
                      <TableCell>{employee.employeeType || '-'}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <EmptyRows colSpan={3} message="No staff found in preview." />
                )}
              </SectionTable>
            </Box>
          </>
        ) : null}

        {pendingImpactAction ? (
          <>
            <Divider />
            <Stack
              direction="row"
              justifyContent="flex-end"
              spacing={1.5}
              sx={{ px: 2.5, py: 2, bgcolor: 'background.paper', flexShrink: 0 }}
            >
              <Button
                onClick={closeImpactDrawer}
                disabled={isPolicyOperationActive}
                size="small"
                variant="outlined"
                startIcon={<Iconify icon="mdi:close" />}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                color="warning"
                disabled={
                  Boolean(impactPreview?.blockingWarnings?.length) || isPolicyOperationActive
                }
                startIcon={<Iconify icon={GlobalIcons.submit} />}
                loading={activePolicyOperation?.key === 'confirm-impact'}
                onClick={confirmPendingImpactAction}
                size="small"
              >
                Confirm {pendingImpactAction.label}
              </Button>
            </Stack>
          </>
        ) : null}
      </Box>
      <ConflictingAssignmentDrawer
        selectedConflict={selectedConflict}
        onClose={() => setSelectedConflict(null)}
      />
    </SetupInlineDrawer>
  );
}
