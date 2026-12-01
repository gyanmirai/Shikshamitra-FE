import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Stack, Accordion, Typography, AccordionDetails, AccordionSummary } from '@mui/material';

import { ADMISSION_DATE_FORMAT } from '../admission-date-formats';
import { STAGE_STATUS_LABELS } from '../application-detail/application-progress-model';
import {
  AssessmentHistoryDetails,
  ApplicationAssessmentPanel,
} from '../application-detail/application-workspace-panels';

import type { ApplicationStageReadinessHandler } from '../application-detail/application-stage-readiness';

type Props = {
  applicationId: string;
  admissionOfferingId: string;
  stages: AdmissionApplicationStage[];
  currentStage?: AdmissionApplicationStage;
  canAdvance: boolean;
  advancing: boolean;
  onComplete: () => void;
  compact?: boolean;
  showStageTitle?: boolean;
  selectedStageId?: string;
  showCompletionAction?: boolean;
  onReadinessChange?: ApplicationStageReadinessHandler;
  onOpenAssessments?: (url: string) => void;
  openAssessmentBooking?: boolean;
  onAssessmentBookingOpened?: () => void;
};

export function ApplicationAssessments({ stages, currentStage, selectedStageId, ...props }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const selectedStage = selectedStageId
    ? stages.find((stage) => stage.id === selectedStageId)
    : undefined;
  if (selectedStageId) {
    if (!selectedStage?.assessmentEnabled) return null;
    if (selectedStage.status < 2)
      return (
        <ApplicationAssessmentPanel
          key={selectedStage.id}
          {...props}
          canAdvance={props.canAdvance && selectedStage.id === currentStage?.id}
          openAssessmentBooking={props.openAssessmentBooking && selectedStage.id === currentStage?.id}
          stage={selectedStage}
        />
      );
    return (
      <Stack spacing={1}>
        {props.showStageTitle !== false && (
          <Typography variant="subtitle1">{selectedStage.name}</Typography>
        )}
        <AssessmentHistoryDetails
          applicationId={props.applicationId}
          stageInstanceId={selectedStage.id}
          compact={props.compact}
        />
      </Stack>
    );
  }
  const history = stages.filter(
    (stage) => stage.assessmentEnabled && stage.id !== currentStage?.id && stage.status >= 2
  );
  if (!currentStage?.assessmentEnabled && !history.length) return null;
  return (
    <Stack spacing={1}>
      {currentStage?.assessmentEnabled && (
        <ApplicationAssessmentPanel key={currentStage.id} {...props} stage={currentStage} />
      )}
      {history.map((stage) => (
        <Accordion
          key={stage.id}
          expanded={expanded === stage.id}
          onChange={(_, open) => setExpanded(open ? stage.id : null)}
        >
          <AccordionSummary expandIcon={<Iconify icon="mdi:chevron-down" />}>
            <Stack>
              <Typography variant="subtitle2">{stage.name} · Assessment History</Typography>
              <Typography variant="caption" color="text.secondary">
                {STAGE_STATUS_LABELS[stage.status] ?? 'Previous Step'}
                {stage.completedAt
                  ? ` · ${dayjs(stage.completedAt).format(ADMISSION_DATE_FORMAT)}`
                  : ''}
              </Typography>
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            {expanded === stage.id && (
              <AssessmentHistoryDetails
                applicationId={props.applicationId}
                stageInstanceId={stage.id}
              />
            )}
          </AccordionDetails>
        </Accordion>
      ))}
    </Stack>
  );
}
