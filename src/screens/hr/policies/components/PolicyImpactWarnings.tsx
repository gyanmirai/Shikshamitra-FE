import type { HrPolicyImpactPreview, HrPolicyAssignmentConflict } from 'src/redux/hr/hr-policy-api';

import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import {
  Alert,
  Stack,
  Button,
  Accordion,
  Typography,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import { formatDate } from '../hr-policy-workspace-utils';

export function PolicyImpactWarnings({
  impactPreview,
  openConflictingAssignment,
}: {
  impactPreview: HrPolicyImpactPreview;
  openConflictingAssignment: (conflict: HrPolicyAssignmentConflict) => void;
}) {
  const displayedWarnings = [
    ...(impactPreview.warnings ?? []),
    ...(impactPreview.blockingWarnings ?? []).filter(
      (blockingWarning) =>
        !(impactPreview.warnings ?? []).some(
          (warning) =>
            warning.code === blockingWarning.code && warning.message === blockingWarning.message
        )
    ),
  ];
  const warningCount = displayedWarnings.length + (impactPreview.requiresConfirmation ? 1 : 0);
  const hasBlockingWarnings = Boolean(impactPreview.blockingWarnings?.length);
  const summarySeverity = hasBlockingWarnings
    ? 'error'
    : impactPreview.requiresConfirmation
      ? 'warning'
      : impactPreview.warnings?.length
        ? 'info'
        : 'success';

  return (
    <>
      {warningCount > 0 ? (
        <Accordion
          key={`warnings-${impactPreview.confirmationToken || impactPreview.action}-${hasBlockingWarnings}`}
          defaultExpanded={hasBlockingWarnings}
          disableGutters
          elevation={0}
          sx={{
            backgroundColor: (theme) =>
              `${(theme.vars || theme).palette.background.neutral} !important`,
            border: '1px solid',
            borderColor: hasBlockingWarnings ? 'error.light' : 'warning.light',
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
              {hasBlockingWarnings ? 'Errors' : 'Warnings'}&nbsp;
              <Typography component="span" variant="caption" color="text.secondary">
                ({warningCount})
              </Typography>
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 0, pb: 1.5, px: 2 }}>
            <Stack spacing={1}>
              {displayedWarnings.map((warning) => (
                <HrNotice
                  key={`${warning.code}-${warning.message}`}
                  severity={warning.severity === 'blocking' ? 'error' : warning.severity}
                  sx={{ py: 0.75 }}
                  action={
                    warning.conflict ? (
                      <Button
                        color="inherit"
                        size="small"
                        onClick={() => openConflictingAssignment(warning.conflict!)}
                      >
                        View conflict
                      </Button>
                    ) : undefined
                  }
                >
                  <Stack spacing={0.5}>
                    <Typography variant="body2">{warning.message}</Typography>
                    {warning.conflict ? (
                      <Typography variant="caption" sx={{ mt: 1, display: 'block', opacity: 0.8 }}>
                        Reference ID: {warning.conflict.assignmentId.substring(0, 8).toUpperCase()}
                      </Typography>
                    ) : null}
                  </Stack>
                </HrNotice>
              ))}
              {impactPreview.requiresConfirmation ? (
                <Alert severity={hasBlockingWarnings ? 'error' : 'warning'} sx={{ py: 0.75 }}>
                  {hasBlockingWarnings
                    ? 'This action is blocked until the listed risks are resolved.'
                    : `Confirmation required${impactPreview.expiresAt ? ` before ${formatDate(impactPreview.expiresAt)}` : ''}.`}
                </Alert>
              ) : null}
            </Stack>
          </AccordionDetails>
        </Accordion>
      ) : null}
      {impactPreview.riskSummary || impactPreview.recommendedAction ? (
        <HrNotice severity={summarySeverity} sx={{ py: 0.75 }}>
          {impactPreview.riskSummary || ''}
          {impactPreview.riskSummary && impactPreview.recommendedAction ? ' ' : ''}
          {impactPreview.recommendedAction || ''}
        </HrNotice>
      ) : null}
    </>
  );
}
