'use client';

import type {
  AdmissionWorkflowStage,
  AdmissionWorkflowTransition,
  AdmissionWorkflowValidationIssue,
} from 'src/redux/student/admissions/admission-workflows-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { readAdmissionDocumentPolicy } from 'src/redux/student/admissions/admission-document-policy';
import {
  Box,
  Card,
  Stack,
  Button,
  Avatar,
  ButtonBase,
  Typography,
} from '@mui/material';

type Props = {
  stage: AdmissionWorkflowStage;
  stages: AdmissionWorkflowStage[];
  transitions: AdmissionWorkflowTransition[];
  stepNumber: number;
  readOnly: boolean;
  issues: AdmissionWorkflowValidationIssue[];
  missingIncomingRoute: boolean;
  incomingRoute?: AdmissionWorkflowTransition;
  missingNextRoute?: AdmissionWorkflowTransition;
  nextStage?: AdmissionWorkflowStage;
  sequenceRepairRequired: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onAddNextStage: () => void;
  onEditPath: (transition: AdmissionWorkflowTransition) => void;
};

const textActionFocusSx = {
  '&.Mui-focusVisible': {
    outline: '2px solid',
    outlineColor: 'primary.main',
    outlineOffset: 2,
  },
};

export function WorkflowStageCard({
  stage,
  stages,
  transitions,
  stepNumber,
  readOnly,
  issues,
  missingIncomingRoute,
  incomingRoute,
  missingNextRoute,
  nextStage,
  sequenceRepairRequired,
  onEdit,
  onDelete,
  onAddNextStage,
  onEditPath,
}: Props) {
  const orderedTransitions = transitions
    .slice()
    .sort(
      (left, right) =>
        Number(right.isDefault) - Number(left.isDefault) || left.priority - right.priority
    );
  const getDestination = (path: AdmissionWorkflowTransition) =>
    stages.find((item) => item.id === path.toStageId)?.name ?? 'Missing stage';
  const canAddNextStage =
    !readOnly && !nextStage && !stage.isTerminalStage && !orderedTransitions.some((path) => path.isDefault);
  const specialPaths = orderedTransitions.filter((path) => !path.isDefault || path.conditionRuleJson);
  const unusualPath = !sequenceRepairRequired && orderedTransitions.find(
    (path) => path.isDefault && !path.conditionRuleJson && path.toStageId !== nextStage?.id
  );
  const hasMissingNextStep = !stage.isTerminalStage && orderedTransitions.length === 0;
  const hasMissingIncomingRoute = missingIncomingRoute || issues.some(
    (issue) => issue.code === 'Admissions.WorkflowOrphanStage'
  );
  const source = incomingRoute && stages.find((item) => item.id === incomingRoute.fromStageId);
  const visibleIssues = issues.filter(({ code }) => {
    if (
      hasMissingNextStep &&
      (code === 'Admissions.WorkflowDeadEndStage' ||
        code === 'Admissions.WorkflowTerminalUnreachable')
    )
      return false;
    if (hasMissingIncomingRoute && code === 'Admissions.WorkflowOrphanStage') return false;
    if (hasMissingIncomingRoute && code === 'Admissions.WorkflowUnreachableStage') return false;
    return true;
  });
  const documentPolicy =
    stage.stageType === 5 ? readAdmissionDocumentPolicy(stage.configurationJson) : null;
  const isMissingDocumentIssue = (issue: AdmissionWorkflowValidationIssue) =>
    stage.stageType === 5 &&
    issue.code === 'Admissions:Documents:InvalidPolicy' &&
    /configure between 1 and 30 document requirements/i.test(issue.message) &&
    (!documentPolicy || documentPolicy.requirements.length === 0);
  const renderIssue = (issue: AdmissionWorkflowValidationIssue, index: number) => {
    const issueTransition = transitions.find((item) => item.id === issue.transitionId);
    const missingDocument = isMissingDocumentIssue(issue);
    const blocking = issue.severity === 0;
    const actionLabel = readOnly ? 'View Route' : 'Edit Route';
    return (
      <Stack
        key={`${issue.code}-${issue.transitionId ?? issue.stageId ?? 'workflow'}-${index}`}
        direction="row"
        alignItems="center"
        useFlexGap
        gap={0.5}
        flexWrap="wrap"
        sx={{ mt: 0.5, minWidth: 0 }}
      >
        <Iconify
          icon="mdi:alert-circle-outline"
          width={16}
          color={blocking && !missingDocument ? 'error.main' : 'warning.main'}
          sx={{ flexShrink: 0 }}
        />
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
        >
          {missingDocument
            ? 'At least one document is required for this stage.'
            : issue.code === 'Admissions.WorkflowTerminalUnreachable'
              ? 'Applicants cannot reach Admission finalization. Review the next steps.'
              : issue.message}
        </Typography>
        {issueTransition && (
          <Button
            size="small"
            onClick={() => onEditPath(issueTransition)}
            aria-label={`${actionLabel} for ${stage.name}`}
          >
            {actionLabel}
          </Button>
        )}
      </Stack>
    );
  };

  return (
    <Card
      id={`workflow-stage-${stage.id}`}
      component="li"
      variant="outlined"
      sx={{
        zIndex: 1,
        minWidth: 0,
        borderRadius: 2,
        bgcolor: 'background.paper',
        borderColor: 'divider',
        '&:hover': { borderColor: 'text.disabled' },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={{ xs: 0, sm: 1.25 }}
        sx={{
          p: { xs: 1, sm: 1.25 },
          display: { xs: 'grid', sm: 'flex' },
          gridTemplateColumns: '36px minmax(0, 1fr) auto',
          rowGap: 0.75,
        }}
      >
        <Avatar
          sx={{
            width: 36,
            height: 36,
            flexShrink: 0,
            gridColumn: 1,
            gridRow: 1,
            typography: 'subtitle2',
            color: 'text.primary',
            bgcolor: 'background.neutral',
            border: 1,
            borderColor: 'divider',
          }}
        >
          {stepNumber}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0, gridColumn: '1 / -1', gridRow: 2 }}>
          <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap">
            <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
              {readOnly ? (
                <ButtonBase
                  onClick={onEdit}
                  aria-label={`View ${stage.name}`}
                  sx={{
                    ...textActionFocusSx,
                    typography: 'inherit',
                    textAlign: 'left',
                    borderRadius: 0.5,
                  }}
                >
                  {stage.name}
                </ButtonBase>
              ) : (
                stage.name
              )}
            </Typography>
            {stage.isEntryStage && (
              <Label color="info" variant="soft">
                Entry
              </Label>
            )}
            {stage.isTerminalStage && <Label variant="soft">Final</Label>}
          </Stack>
          {stage.description && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: { xs: 'none', sm: 'block' },
                lineHeight: 1.5,
                overflowWrap: 'anywhere',
              }}
            >
              {stage.description}
            </Typography>
          )}
          {visibleIssues.map(renderIssue)}
          {!readOnly && missingNextRoute && (
            <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" gap={0.5}>
              <Typography variant="caption" color="text.secondary">
                Connect this stage to the next step.
              </Typography>
              <Button size="small" onClick={() => onEditPath(missingNextRoute)} aria-label={`Fix next step after ${stage.name}`}>
                Fix next step
              </Button>
            </Stack>
          )}
          {hasMissingIncomingRoute && (
            <Stack
              direction="row"
              alignItems="center"
              gap={0.5}
              useFlexGap
              flexWrap="wrap"
              sx={{ mt: 0.25 }}
            >
              <Stack direction="row" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
                <Iconify
                  icon="mdi:arrow-right"
                  width={16}
                  color="warning.main"
                  sx={{ flexShrink: 0 }}
                />
                <Typography
                  variant="caption"
                  color="warning.main"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {source
                    ? `Connect ${source.name} to ${stage.name} before publishing.`
                    : 'Connect this stage before publishing.'}
                </Typography>
              </Stack>
              {!readOnly && incomingRoute && (
                <Button
                  size="small"
                  onClick={() => onEditPath(incomingRoute)}
                    aria-label={`Fix next step for ${stage.name}`}
                >
                    Fix next step
                </Button>
              )}
            </Stack>
          )}
          {unusualPath && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Saved next step: {getDestination(unusualPath)}
            </Typography>
          )}
          {specialPaths.map((path) => (
            <ButtonBase
              key={path.id}
              aria-label={`View Route To ${getDestination(path)}`}
              onClick={() => onEditPath(path)}
              sx={{ ...textActionFocusSx, typography: 'caption', color: 'text.secondary',
                display: 'flex', mt: 0.5, textAlign: 'left', overflowWrap: 'anywhere' }}
            >
              View saved path to {getDestination(path)}
            </ButtonBase>
          ))}
        </Box>

        {canAddNextStage && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:source-branch-plus" width={17} />}
            onClick={onAddNextStage}
            sx={{
              flexShrink: 0,
              gridColumn: '1 / -1',
              gridRow: 3,
              justifySelf: 'start',
            }}
          >
            Add next stage
          </Button>
        )}

        {!readOnly && (
          <ThreeDotsActions
            showThreeDots={false}
            sx={{ gridColumn: 3, gridRow: 1, flexShrink: 0, gap: 0 }}
            directActions={[
              {
                id: 'edit',
                label: 'Edit Stage',
                ariaLabel: `Edit ${stage.name}`,
                icon: GlobalIcons.edit,
                onClick: onEdit,
              },
              {
                id: 'delete',
                label: 'Delete Stage',
                ariaLabel: `Delete ${stage.name}`,
                icon: GlobalIcons.delete,
                color: 'error.main',
                onClick: onDelete,
              },
            ]}
          />
        )}
      </Stack>
    </Card>
  );
}
