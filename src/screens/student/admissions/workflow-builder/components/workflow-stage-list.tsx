'use client';

import type { ReactNode } from 'react';
import type {
  AdmissionWorkflowStage,
  AdmissionWorkflowTransition,
  AdmissionWorkflowValidationIssue,
} from 'src/redux/student/admissions/admission-workflows-api';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Stack, Alert, Button, IconButton, Typography } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

import { WorkflowStageCard } from './workflow-stage-card';
import { FINAL_DECISION_REQUIRED, getWorkflowFinalStageError } from '../workflow-final-stage';
import {
  summarizeWorkflowRouteGap,
  getSequentialWorkflowRepair,
  summarizeWorkflowRouteCycles,
  suggestIncomingWorkflowRoute,
} from '../workflow-stage-graph';

type Props = {
  dirty?: boolean;
  footerActions: ReactNode | ((journeyReady: boolean) => ReactNode);
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  stages: AdmissionWorkflowStage[];
  transitions: AdmissionWorkflowTransition[];
  readOnly: boolean;
  loadingStageTypes: boolean;
  issuesByStage?: Record<string, AdmissionWorkflowValidationIssue[]>;
  hasBlockingIssues?: boolean;
  pendingValidation?: boolean;
  validationFailed?: boolean;
  onRetryValidation?: () => void;
  workflowIssues?: AdmissionWorkflowValidationIssue[];
  onAdd: () => void;
  onEdit: (stage: AdmissionWorkflowStage) => void;
  onFixConnections: () => void;
  onDelete: (stage: AdmissionWorkflowStage) => void;
  onAddPath: (stage: AdmissionWorkflowStage) => void;
  onEditPath: (transition: AdmissionWorkflowTransition) => void;
};

export function WorkflowStageList({
  dirty = false,
  footerActions,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  stages,
  transitions,
  readOnly,
  loadingStageTypes,
  issuesByStage = {},
  hasBlockingIssues = false,
  pendingValidation = false,
  validationFailed = false,
  onRetryValidation,
  workflowIssues = [],
  onAdd,
  onEdit,
  onFixConnections,
  onDelete,
  onAddPath,
  onEditPath,
}: Props) {
  const orderedStages = [...stages].sort((left, right) => left.displayOrder - right.displayOrder);
  const graph = { stages, transitions };
  const sequenceRepair = !readOnly ? getSequentialWorkflowRepair(graph) : undefined;
  const routeCycles = summarizeWorkflowRouteCycles(graph, issuesByStage);
  const routeIssues = routeCycles?.issuesByStage ?? issuesByStage;
  const routeGap = summarizeWorkflowRouteGap(graph, routeIssues);
  const hasEndingStage = stages.some((stage) => stage.isTerminalStage);
  // Without an ending stage, every upstream reachability error has the same cause.
  // Keep all server blockers in hasBlockingIssues and display the prerequisite once.
  const visibleIssuesByStage = Object.fromEntries(
    Object.entries(routeGap?.issuesByStage ?? routeIssues).map(([stageId, issues]) => [
      stageId,
      issues.filter(
        (issue) =>
          (hasEndingStage || issue.code !== 'Admissions.WorkflowTerminalUnreachable') &&
          (!sequenceRepair || ![
            'Admissions.WorkflowOrphanStage',
            'Admissions.WorkflowUnreachableStage',
            'Admissions.WorkflowDeadEndStage',
            'Admissions.WorkflowTerminalUnreachable',
            'Admissions.WorkflowDuplicateTransition',
            'Admissions.WorkflowDuplicateDefaultTransition',
          ].includes(issue.code))
      ),
    ])
  );
  const stageIds = new Set(stages.map((stage) => stage.id));
  const hasEntryStage = stages.filter((stage) => stage.isEntryStage).length === 1;
  const finalStageError = getWorkflowFinalStageError(stages, transitions);
  const hasTerminalStage = readOnly ? hasEndingStage : !finalStageError;
  const incomingStageIds = new Set(transitions.map((route) => route.toStageId));
  const outgoingStageIds = new Set(transitions.map((route) => route.fromStageId));
  const hasCompleteRoutes = stages.every(
    (stage) =>
      (stage.isTerminalStage || outgoingStageIds.has(stage.id)) &&
      (stage.isEntryStage || incomingStageIds.has(stage.id))
  );
  const hasValidDestinations = transitions.every(
    (transition) => stageIds.has(transition.fromStageId) && stageIds.has(transition.toStageId)
  );
  const journeyConnected =
    stages.length > 0 &&
    hasEntryStage &&
    hasTerminalStage &&
    hasCompleteRoutes &&
    hasValidDestinations &&
    !hasBlockingIssues &&
    !routeCycles &&
    !sequenceRepair;
  const journeyReady = journeyConnected && !pendingValidation && !validationFailed;
  const checkingJourney = journeyConnected && pendingValidation;
  const lastStage = orderedStages.at(-1);
  let finalStageMessage = readOnly ? undefined : finalStageError;
  if (finalStageMessage === FINAL_DECISION_REQUIRED) {
    if (lastStage?.stageType !== 7) {
      finalStageMessage = 'Add an Admission decision as the final stage before saving or publishing.';
    } else if (!lastStage.isTerminalStage) {
      finalStageMessage =
        'Set the last Admission decision as the end of the journey before saving or publishing.';
    }
  }
  const blockingMessages = [
    ...new Set([
      ...(finalStageMessage ? [finalStageMessage] : []),
      ...(!hasEntryStage ? ['Choose one entry stage.'] : []),
      ...(!hasValidDestinations && !sequenceRepair ? ['Review the routes that point to missing stages.'] : []),
      ...workflowIssues
        .filter((issue) => {
          if (finalStageMessage && issue.code === 'Admissions.WorkflowInvalidFinalStage') return false;
          if (!hasEntryStage && issue.code === 'Admissions.WorkflowInvalidInitialStage') return false;
          if (routeCycles && issue.code === 'Admissions.WorkflowCycleDetected') return false;
          return true;
        })
        .map((issue) =>
          issue.code === 'Admissions.WorkflowCycleDetected'
            ? 'Some next steps send applicants back to stages they have already completed. Review the next-step connections.'
            : issue.message
        ),
    ]),
  ];

  return (
    <Stack
      component="section"
      aria-labelledby="workflow-stages-heading"
      sx={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        spacing={1.5}
        sx={{
          flexShrink: 0,
          px: 1,
          py: 1.5,
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
            <Typography id="workflow-stages-heading" variant="subtitle1" component="h2">
              Admission Journey
            </Typography>
            <Stack direction="row" alignItems="center">
              <Label>Starts after inquiry</Label>
              <InfoTooltipIcon
                label="About the Admission Journey After Inquiry"
                title="Configure the stages applicants follow after inquiry through admission finalization. These stages appear in Applicant 360."
              />
            </Stack>
          </Stack>
        </Box>
        {!readOnly && (
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="flex-end">
            <Stack role="group" aria-label="Journey Edit History" direction="row" spacing={0.5}>
              <CustomTooltip title="Undo">
                <span>
                  <IconButton
                    aria-label="Undo"
                    disabled={!canUndo}
                    onClick={onUndo}
                    sx={{
                      width: 30,
                      height: 30,
                      border: 1,
                      borderColor: 'divider',
                      borderRadius: 1,
                    }}
                  >
                    <Iconify icon="mdi:undo" width={20} />
                  </IconButton>
                </span>
              </CustomTooltip>
              <CustomTooltip title="Redo">
                <span>
                  <IconButton
                    aria-label="Redo"
                    disabled={!canRedo}
                    onClick={onRedo}
                    sx={{
                      width: 30,
                      height: 30,
                      border: 1,
                      borderColor: 'divider',
                      borderRadius: 1,
                    }}
                  >
                    <Iconify icon="mdi:redo" width={20} />
                  </IconButton>
                </span>
              </CustomTooltip>
            </Stack>
            {stages.length > 0 && (
              <Button
                aria-label="Add Stage"
                size="small"
                variant="contained"
                startIcon={<Iconify icon="mdi:plus" />}
                onClick={onAdd}
                disabled={loadingStageTypes}
                sx={{
                  flexShrink: 0,
                  bgcolor: 'text.primary',
                  color: 'background.paper',
                  '&:hover': { bgcolor: 'text.secondary' },
                }}
              >
                Stage
              </Button>
            )}
          </Stack>
        )}
      </Stack>
      <Scrollbar
        fillContent
        sx={{ flex: 1 }}
        slotProps={{ content: { minWidth: 0 } }}
        ariaLabel="Admission journey stages"
      >
        {stages.length === 0 && (
          <Box sx={{ p: 2 }}>
            <EmptyContent
              filled
              title="Build the Admission Journey"
              description="Add stages and finish with an Admission decision."
              action={
                !readOnly ? (
                  <Button
                    aria-label="Add Stage"
                    size="small"
                    variant="contained"
                    startIcon={<Iconify icon="mdi:plus" />}
                    onClick={onAdd}
                    disabled={loadingStageTypes}
                    sx={{
                      mt: 2,
                      bgcolor: 'text.primary',
                      color: 'background.paper',
                      '&:hover': { bgcolor: 'text.secondary' },
                    }}
                  >
                    Stage
                  </Button>
                ) : undefined
              }
              sx={{ minHeight: 280, py: 4 }}
              slotProps={{ img: { maxWidth: 104 } }}
            />
          </Box>
        )}
        {stages.length > 0 && (
          <Box sx={{ minWidth: 0, p: { xs: 1, sm: 2 }, pb: { xs: 1, sm: 1.5 } }}>
            {(blockingMessages.length > 0 || routeCycles || sequenceRepair) && (
              <Alert
                severity="warning"
                variant="outlined"
                role="status"
                sx={{
                  mb: 1.25,
                  py: 0,
                  bgcolor: 'background.paper',
                  borderColor: 'divider',
                  color: 'text.primary',
                  '& .MuiAlert-message': { width: 1, minWidth: 0 },
                }}
              >
                <Stack spacing={0.5}>
                  {blockingMessages.map((message) => (
                    <Typography variant="body2" key={message} sx={{ overflowWrap: 'anywhere' }}>
                      {message}
                    </Typography>
                  ))}
                  {sequenceRepair && !routeCycles && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'flex-start', sm: 'center' }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                          {sequenceRepair.missing.length === 1
                            ? `Connect ${sequenceRepair.missing[0].source.name} to ${sequenceRepair.missing[0].destination.name}.`
                            : 'Some stage connections do not follow the displayed order.'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Fix the connections to follow the displayed stage order.
                        </Typography>
                      </Box>
                      <Button size="small" variant="outlined" onClick={onFixConnections} sx={{ flexShrink: 0 }}>
                        Fix next step
                      </Button>
                    </Stack>
                  )}
                  {(sequenceRepair ? routeCycles?.routes.slice(0, 1) : routeCycles?.routes)?.map(({ route, source, destination }) => {
                    const editable = !readOnly && route.isDefault && !route.conditionRuleJson;
                    return (
                      <Stack
                        key={route.id}
                        direction={{ xs: 'column', sm: 'row' }}
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                        spacing={0.5}
                      >
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                            {source.id === destination.id
                              ? `${source.name} sends applicants back to the same stage.`
                              : `${source.name} sends applicants back to ${destination.name}, which already leads to ${source.name}.`}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                            {sequenceRepair && sequenceRepair.missing.length === 1
                              ? `Change the next step after ${sequenceRepair.missing[0].source.name} to ${sequenceRepair.missing[0].destination.name}.`
                              : sequenceRepair
                                ? 'Fix the connections to follow the displayed stage order.'
                              : editable && routeCycles?.suggestion
                              ? `Change the next step after ${source.name} to ${routeCycles.suggestion.name}.`
                              : editable
                                ? `Choose a different next step after ${source.name} so applicants can complete admission.`
                                : 'This saved next step needs to be corrected in an editable draft.'}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => sequenceRepair ? onFixConnections() : onEditPath(route)}
                          aria-label={`${editable ? 'Fix' : 'View'} next step after ${source.name}`}
                          sx={{ flexShrink: 0 }}
                        >
                          {editable ? 'Fix next step' : 'View next step'}
                        </Button>
                      </Stack>
                    );
                  })}
                </Stack>
              </Alert>
            )}
            <Stack
              component="ol"
              aria-label="Journey Stage Sequence"
              spacing={1.25}
              sx={{
                position: 'relative',
                listStyle: 'none',
                m: 0,
                p: 0,
                '&::before': {
                  content: '""',
                  position: 'absolute',
                  top: 34,
                  bottom: 34,
                  left: 28,
                  width: '1px',
                  bgcolor: 'divider',
                },
              }}
            >
              {orderedStages.map((stage, index) => (
                <WorkflowStageCard
                  key={stage.id}
                  stage={stage}
                  stages={stages}
                  transitions={transitions.filter((item) => item.fromStageId === stage.id)}
                  stepNumber={index + 1}
                  nextStage={orderedStages[index + 1]}
                  sequenceRepairRequired={Boolean(sequenceRepair)}
                  readOnly={readOnly}
                  issues={visibleIssuesByStage[stage.id] ?? []}
                  missingIncomingRoute={
                    !stage.isEntryStage &&
                    !sequenceRepair &&
                    !incomingStageIds.has(stage.id) &&
                    routeCycles?.suggestion?.id !== stage.id
                  }
                  incomingRoute={
                    !readOnly &&
                    !sequenceRepair &&
                    routeCycles?.suggestion?.id !== stage.id &&
                    ((!stage.isEntryStage && !incomingStageIds.has(stage.id)) ||
                      routeIssues[stage.id]?.some(
                        (issue) => issue.code === 'Admissions.WorkflowOrphanStage'
                      ))
                      ? routeGap?.route.toStageId === stage.id
                        ? routeGap.route
                        : suggestIncomingWorkflowRoute(graph, stage)
                      : undefined
                  }
                  missingNextRoute={
                    !sequenceRepair && !stage.isTerminalStage && orderedStages[index + 1] &&
                    !outgoingStageIds.has(stage.id) &&
                    suggestIncomingWorkflowRoute(graph, orderedStages[index + 1])?.fromStageId !== stage.id
                      ? { id: '', fromStageId: stage.id, toStageId: orderedStages[index + 1].id,
                          priority: 0, isDefault: true }
                      : undefined
                  }
                  onEdit={() => onEdit(stage)}
                  onDelete={() => onDelete(stage)}
                  onAddNextStage={() => onAddPath(stage)}
                  onEditPath={onEditPath}
                />
              ))}
            </Stack>
          </Box>
        )}
      </Scrollbar>
      <Stack
        component="footer"
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        sx={{
          flexShrink: 0,
          px: 1,
          py: 1.25,
          bgcolor: 'background.paper',
          borderTop: 1,
          borderColor: 'divider',
        }}
      >
        {stages.length > 0 ? (
          <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
            <Stack
              role="status"
              aria-label="Journey Validation Summary"
              direction="row"
              spacing={1}
              useFlexGap
              flexWrap="wrap"
              alignItems="center"
            >
              <Iconify
                icon={journeyReady ? 'mdi:check-circle' : 'mdi:alert-circle-outline'}
                color={journeyReady ? 'success.main' : 'warning.main'}
                width={20}
              />
              <Typography
                variant="body2"
                fontWeight={600}
                color={journeyReady ? 'success.main' : 'warning.main'}
              >
                {validationFailed
                  ? 'Journey Validation Unavailable'
                  : checkingJourney
                    ? 'Checking Journey…'
                    : journeyReady
                      ? 'Journey Connected'
                      : 'Journey Needs Attention'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                · {stages.length} Stages · {transitions.length} Routes
              </Typography>
              {dirty && <Label color="warning">Unsaved Changes</Label>}
              {validationFailed && onRetryValidation && (
                <Button size="small" onClick={onRetryValidation}>
                  Retry validation
                </Button>
              )}
            </Stack>
          </Stack>
        ) : (
          <Box />
        )}
        {typeof footerActions === 'function' ? footerActions(journeyReady) : footerActions}
      </Stack>
    </Stack>
  );
}
