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
import { Box, Stack, Button, IconButton, Typography } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

import { WorkflowStageCard } from './workflow-stage-card';
import { getWorkflowFinalStageError } from '../workflow-final-stage';
import { summarizeWorkflowRouteGap, suggestIncomingWorkflowRoute } from '../workflow-stage-graph';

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
  workflowIssues?: AdmissionWorkflowValidationIssue[];
  onAdd: () => void;
  onEdit: (stage: AdmissionWorkflowStage) => void;
  onDuplicate: (stage: AdmissionWorkflowStage) => void;
  onDelete: (stage: AdmissionWorkflowStage) => void;
  onAddPath: (stage: AdmissionWorkflowStage) => void;
  onEditPath: (transition: AdmissionWorkflowTransition) => void;
  onDeletePath: (transitionId: string) => void;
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
  workflowIssues = [],
  onAdd,
  onEdit,
  onDuplicate,
  onDelete,
  onAddPath,
  onEditPath,
  onDeletePath,
}: Props) {
  const orderedStages = [...stages].sort((left, right) => left.displayOrder - right.displayOrder);
  const graph = { stages, transitions };
  const routeGap = summarizeWorkflowRouteGap(graph, issuesByStage);
  const visibleIssuesByStage = routeGap?.issuesByStage ?? issuesByStage;
  const stageIds = new Set(stages.map((stage) => stage.id));
  const hasEntryStage = stages.filter((stage) => stage.isEntryStage).length === 1;
  const hasTerminalStage = readOnly
    ? stages.some((stage) => stage.isTerminalStage)
    : !getWorkflowFinalStageError(stages, transitions);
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
    !hasBlockingIssues;
  const journeyReady = journeyConnected && !pendingValidation;
  const checkingJourney = journeyConnected && pendingValidation;
  const blockingStages = !journeyConnected
    ? orderedStages.flatMap((stage) => {
        const connection = routeGap?.route;
        if (connection?.toStageId === stage.id) {
          const source = stages.find((item) => item.id === connection.fromStageId);
          if (source && !readOnly) {
            return [
              {
                key: stage.id,
                message: `Connect ${source.name} to ${stage.name} before publishing.`,
                onClick: () => onEditPath(connection),
              },
            ];
          }
        }
        const issue = visibleIssuesByStage[stage.id]?.find((item) => item.severity === 0);
        if (issue) {
          const route = transitions.find((item) => item.id === issue.transitionId);
          return [
            {
              key: stage.id,
              message: `${stage.name}: ${issue.message}`,
              onClick: () => (route ? onEditPath(route) : onEdit(stage)),
            },
          ];
        }
        if (connection?.fromStageId === stage.id && !readOnly) return [];
        if (!stage.isTerminalStage && !outgoingStageIds.has(stage.id)) {
          return [
            {
              key: stage.id,
              message: `Choose the next step for ${stage.name}.`,
              onClick: () => (readOnly ? onEdit(stage) : onAddPath(stage)),
            },
          ];
        }
        if (stage.isEntryStage || incomingStageIds.has(stage.id)) return [];
        return [
          {
            key: stage.id,
            message: `Connect ${stage.name} to the journey.`,
            onClick: () => onEdit(stage),
          },
        ];
      })
    : [];
  const blockingMessages = [
    ...(!hasEntryStage ? ['Choose one entry stage.'] : []),
    ...(!hasValidDestinations ? ['Review the routes that point to missing stages.'] : []),
    ...new Set(workflowIssues.map((issue) => issue.message)),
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
                  readOnly={readOnly}
                  issues={visibleIssuesByStage[stage.id] ?? []}
                  incomingRoute={
                    !readOnly &&
                    issuesByStage[stage.id]?.some(
                      (issue) => issue.code === 'Admissions.WorkflowOrphanStage'
                    )
                      ? routeGap?.route.toStageId === stage.id
                        ? routeGap.route
                        : suggestIncomingWorkflowRoute(graph, stage)
                      : undefined
                  }
                  onEdit={() => onEdit(stage)}
                  onDuplicate={() => onDuplicate(stage)}
                  onDelete={() => onDelete(stage)}
                  onAddPath={() => onAddPath(stage)}
                  onEditPath={onEditPath}
                  onDeletePath={onDeletePath}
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
          <Stack spacing={0.5} sx={{ minWidth: 0 }}>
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
                {checkingJourney
                  ? 'Checking Journey…'
                  : journeyReady
                    ? 'Journey Connected'
                    : 'Journey Needs Attention'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                · {stages.length} Stages · {transitions.length} Routes
              </Typography>
              {dirty && <Label color="warning">Unsaved Changes</Label>}
            </Stack>
            {(blockingStages.length > 0 || blockingMessages.length > 0) && (
              <Box
                component="ul"
                aria-label="Publish blockers"
                sx={{ m: 0, pl: 2.5, maxHeight: 96, overflowY: 'auto' }}
              >
                {blockingStages.map(({ key, message, onClick }) => (
                  <li key={key}>
                    <Button size="small" onClick={onClick} sx={{ p: 0, textAlign: 'left' }}>
                      {message}
                    </Button>
                  </li>
                ))}
                {blockingMessages.map((message) => (
                  <Typography component="li" variant="body2" key={message}>
                    {message}
                  </Typography>
                ))}
              </Box>
            )}
          </Stack>
        ) : (
          <Box />
        )}
        {typeof footerActions === 'function' ? footerActions(journeyReady) : footerActions}
      </Stack>
    </Stack>
  );
}
