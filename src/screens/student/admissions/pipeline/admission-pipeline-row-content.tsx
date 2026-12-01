import type { KeyboardEvent } from 'react';
import type { AdmissionPipelineItem } from 'src/redux/student/admissions/admission-pipeline-api';

import { useId, useState } from 'react';
import { Label } from 'src/components/label';
import { Box, Stack, Typography } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';
import CustomTooltip from 'src/components/custom-tooltip';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';

const visuallyHidden = {
  border: 0,
  margin: '-1px',
  padding: 0,
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  position: 'absolute',
  whiteSpace: 'nowrap',
  clip: 'rect(0 0 0 0)',
} as const;

export function renderPipelineStep(row: AdmissionPipelineItem) {
  const stages = row.stageProgress ?? [];
  const current = stages.findIndex((stage) => stage.id === row.currentStageInstanceId);
  const name = row.currentStageName || 'No current step';
  return (
    <Stack spacing={0.5} sx={{ minWidth: 0, maxWidth: 280 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
        <TableOverflowText variant="body2">{name}</TableOverflowText>
        {current >= 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
            {formatNumber(current + 1)} of {formatNumber(stages.length)}
          </Typography>
        )}
      </Stack>
      {current >= 0 && <PipelineStageProgress stages={stages} current={current} name={name} />}
    </Stack>
  );
}

function PipelineStageProgress({
  stages,
  current,
  name,
}: {
  stages: NonNullable<AdmissionPipelineItem['stageProgress']>;
  current: number;
  name: string;
}) {
  const [focusedStage, setFocusedStage] = useState<string>();
  const keyboardHelpId = useId();
  const focusedIndex = stages.findIndex((stage) => stage.id === focusedStage);
  const tabIndex = focusedIndex < 0 ? current : focusedIndex;

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const segments = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[data-stage-segment]')
    );
    const index = segments.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    let next = index;
    if (event.key === 'ArrowLeft') next = Math.max(0, index - 1);
    if (event.key === 'ArrowRight') next = Math.min(segments.length - 1, index + 1);
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = segments.length - 1;
    event.preventDefault();
    event.stopPropagation();
    segments[next]?.focus();
  };

  return (
    <Box
      role="group"
      aria-label="Admission Stages"
      aria-describedby={keyboardHelpId}
      onKeyDown={handleKeyDown}
      sx={{ display: 'flex', gap: 0.5 }}
    >
      <Box component="span" id={keyboardHelpId} sx={visuallyHidden}>
        Use the left and right arrow keys to review stages.
      </Box>
      <Box
        role="progressbar"
        aria-label="Admission Journey"
        aria-valuemin={1}
        aria-valuemax={stages.length}
        aria-valuenow={current + 1}
        aria-valuetext={`Step ${current + 1} of ${stages.length}: ${name}`}
        sx={visuallyHidden}
      />
      {stages.map((stage, index) => (
        <CustomTooltip key={stage.id} title={<span>{stage.name}</span>} arrow describeChild>
          <Box
            component="span"
            role="img"
            data-stage-segment
            tabIndex={index === tabIndex ? 0 : -1}
            onFocus={() => setFocusedStage(stage.id)}
            aria-label={`${stage.name}: ${['Pending', 'Active', 'Completed', 'Skipped', 'Failed', 'Cancelled'][stage.status] ?? 'Unavailable'}`}
            sx={{
              flex: 1,
              minWidth: 0,
              height: 12,
              display: 'flex',
              alignItems: 'center',
              borderRadius: 1,
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
            }}
          >
            <Box
              aria-hidden="true"
              sx={{
                width: 1,
                height: 4,
                borderRadius: 1,
                bgcolor:
                  index === current
                    ? 'info.main'
                    : stage.status === 2
                      ? 'success.main'
                      : stage.status === 3
                        ? 'warning.main'
                        : stage.status === 4
                          ? 'error.main'
                          : 'action.disabledBackground',
              }}
            />
          </Box>
        </CustomTooltip>
      ))}
    </Box>
  );
}

export function renderPipelineFollowUps(row: AdmissionPipelineItem) {
  if (row.inquiryId === null || !row.openFollowUpCount) {
    return (
      <TableOverflowText variant="body2" color="text.secondary">
        {row.inquiryId === null ? 'No Inquiry Follow-ups' : 'No Open Follow-ups'}
      </TableOverflowText>
    );
  }
  // Older servers expose only a boolean; never label every open follow-up as overdue.
  const overdue = row.overdueFollowUpCount;
  const badge = row.hasOverdueFollowUp
    ? overdue && overdue > 0
      ? `${formatNumber(overdue)} overdue`
      : 'Overdue'
    : `${formatNumber(row.openFollowUpCount)} open`;
  const purpose = row.nextFollowUpPurpose?.trim() || 'Follow up with family';
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
      <Label color={row.hasOverdueFollowUp ? 'warning' : 'default'} sx={{ flexShrink: 0 }}>
        {badge}
      </Label>
      <TableOverflowText variant="body2" sx={{ maxWidth: 170 }}>
        {purpose}
      </TableOverflowText>
    </Stack>
  );
}

export function pipelineActionLabel(row: AdmissionPipelineItem) {
  switch (row.stageType) {
    case 0:
      return 'Review inquiry';
    case 1:
      return 'Complete form';
    case 2:
      if (row.assessmentAction === 'book') return 'Book Assessment';
      if (row.assessmentAction === 'view') return 'View Assessment';
      return 'Continue';
    case 4:
      return 'Collect fees';
    case 5:
      return 'Verify documents';
    case 7:
      return 'Review admission';
    case 12:
      return 'Appointment';
    default:
      return 'Continue';
  }
}
