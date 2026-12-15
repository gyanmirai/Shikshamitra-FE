'use client';

import type {
  AdmissionApplication,
  AdmissionApplicationStage,
  AdmissionApplicationWorkflow,
} from 'src/redux/student/admissions/admission-applications-api';

import { createPortal } from 'react-dom';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import LoadingButton from '@mui/lab/LoadingButton';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import CustomAccordion from 'src/components/custom-accordian';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Box, Paper, Stack, Divider, TextField, Typography } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { useApproveAdmissionApplicationMutation } from 'src/redux/student/admissions/admission-applications-api';

import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { ApplicationDecisionReviewSummary } from './application-decision-review-summary';

export function ApplicationAdmissionsReview({
  application,
  stage,
  workflow,
  canManage,
  disabled,
  canContinue,
  advancing,
  footerElement,
  onBusyChange,
  onDirtyChange,
  onContinue,
  onSelectStage,
}: {
  application: AdmissionApplication;
  stage: AdmissionApplicationStage;
  workflow: AdmissionApplicationWorkflow;
  canManage: boolean;
  disabled: boolean;
  canContinue: boolean;
  advancing: boolean;
  footerElement?: HTMLElement | null;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onContinue: () => void;
  onSelectStage?: (stageId: string) => void;
}) {
  const [note, setNote] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [committed, setCommitted] = useState(false);
  const submitting = useRef(false);
  const [saveRecommendation, { isLoading: saving }] = useApproveAdmissionApplicationMutation();
  const recommendation = stage.reviewRecommendation;
  const saved = Boolean(recommendation) || committed;
  const active = stage.status === 1 && workflow.currentStageInstanceId === stage.id;
  const editable = active && canManage && !saved;

  useEffect(() => {
    onBusyChange?.(saving);
  }, [onBusyChange, saving]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  useEffect(() => {
    onDirtyChange?.(editable && Boolean(note.trim()));
  }, [editable, note, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const save = async () => {
    if (!editable || disabled || saving || submitting.current || !application.concurrencyStamp)
      return;
    submitting.current = true;
    try {
      await saveRecommendation({
        id: application.id,
        input: { concurrencyStamp: application.concurrencyStamp, reason: note.trim() || undefined },
      }).unwrap();
      setCommitted(true);
      shikshaMitraToast.success({
        message: 'Recommendation saved. Select Continue to send it to the Principal.',
      });
    } catch (error) {
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(error).detail || 'Unable to save the admissions recommendation.',
      });
    } finally {
      submitting.current = false;
    }
  };

  const action = active && canManage && (
    <Stack direction="row" justifyContent="flex-end" useFlexGap flexWrap="wrap" spacing={1}>
      {saved ? (
        <LoadingButton
          size="small"
          variant="contained"
          color="inherit"
          loading={advancing}
          disabled={!recommendation || !canContinue || disabled}
          endIcon={<Iconify icon="mdi:arrow-right" />}
          onClick={onContinue}
        >
          Continue
        </LoadingButton>
      ) : (
        <LoadingButton
          size="small"
          variant="contained"
          color="inherit"
          loading={saving}
          disabled={disabled || !application.concurrencyStamp}
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          onClick={save}
        >
          Save Recommendation
        </LoadingButton>
      )}
    </Stack>
  );

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
          gap: 1.5,
          alignItems: 'start',
        }}
      >
        <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0, boxShadow: 'none' }}>
          <ApplicationDecisionReviewSummary
            application={application}
            workflow={workflow}
            disabled={disabled || saving}
            onSelectStage={onSelectStage}
          />
        </Paper>
        <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0, boxShadow: 'none' }}>
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="subtitle1" component="h3">
                Recommendation
              </Typography>
              <InfoTooltipIcon
                label="Recommendation information"
                title="Save the admissions team's review, then continue to the Principal's decision."
                compact
              />
              {saved && <Label color="success">Recommended</Label>}
            </Stack>
            <Divider />
            <TextField
              label="Review note (optional)"
              size="small"
              fullWidth
              multiline
              minRows={3}
              value={recommendation ? (recommendation.note ?? '') : note}
              disabled={saving}
              slotProps={{
                input: { readOnly: !editable || disabled },
                htmlInput: { maxLength: 512 },
              }}
              onChange={(event) => setNote(event.target.value)}
            />
            <CustomAccordion
              title="Decision History"
              expanded={historyOpen}
              onChange={() => setHistoryOpen((value) => !value)}
              content={
                <Typography variant="body2" color="text.secondary">
                  {recommendation
                    ? `Recommended by ${recommendation.recordedByName || 'Admissions staff'} · ${fDateTime(recommendation.recordedAt, ADMISSION_DATE_TIME_FORMAT)}`
                    : 'No recommendation has been recorded.'}
                </Typography>
              }
            />
          </Stack>
        </Paper>
      </Box>
      {footerElement && action ? createPortal(action, footerElement) : action}
    </>
  );
}
