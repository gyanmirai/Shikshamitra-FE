import dayjs from 'dayjs';
import ExpandMore from '@mui/icons-material/ExpandMore';
import {
  Box,
  Stack,
  Alert,
  Button,
  Skeleton,
  Accordion,
  Typography,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import { deliveryLabels } from './use-payslip-send';
import { formatPayslipIssueDate } from './payslip-issue-date';

import type { usePayslipDocuments } from './use-payslip-documents';

const deliveryGuidance: Record<string, string> = {
  EMPLOYEE_EMAIL_REQUIRED: 'Update the employee email and retry.',
  RECIPIENT_CHANGED: 'The employee email changed. Check the recipient before resending.',
  SEND_OUTCOME_UNKNOWN: 'Confirm receipt before deliberately resending.',
  SEND_RETRY_SCHEDULED: 'The mail server was unreachable. A retry is scheduled.',
  SEND_CONNECTION_FAILED: 'The mail server was unreachable after retries. Check the connection before resending.',
};

type Props = Pick<
  ReturnType<typeof usePayslipDocuments>,
  | 'versions'
  | 'currentDocument'
  | 'displayedDocument'
  | 'deliveries'
  | 'documentStatusKnown'
  | 'unknownDocumentStatus'
  | 'selectionKey'
  | 'setViewedVersion'
>;

export function PayslipHistory({
  versions,
  currentDocument,
  displayedDocument,
  deliveries,
  documentStatusKnown,
  unknownDocumentStatus,
  selectionKey,
  setViewedVersion,
}: Props) {
  return (
    <>
      {currentDocument && (
        <Accordion disableGutters elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography variant="subtitle2">Delivery history</Typography>
          </AccordionSummary>
          <AccordionDetails>
            {deliveries.isError && (
              <Alert
                severity="error"
                action={
                  <Button size="small" onClick={() => deliveries.refetch()}>
                    Retry
                  </Button>
                }
              >
                History could not be loaded.
              </Alert>
            )}
            {deliveries.isFetching && !deliveries.currentData && (
              <Skeleton aria-label="Loading delivery history" height={48} />
            )}
            {!deliveries.isError && !deliveries.isFetching && !deliveries.currentData?.length && (
              <Typography variant="body2">No delivery attempts.</Typography>
            )}
            {deliveries.currentData?.map((attempt) => (
              <Stack
                key={attempt.id}
                sx={{
                  py: 1,
                  borderBottom: 1,
                  borderColor: 'divider',
                  overflowWrap: 'anywhere',
                }}
              >
                <Typography variant="body2">
                  Revision {attempt.revision} · {deliveryLabels[attempt.status]} ·{' '}
                  {attempt.recipient || 'Employee email not resolved'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {dayjs(attempt.requestedAt).format('DD MMM YYYY HH:mm')}
                  {` · Requested by: ${attempt.requestedByDisplayName?.trim() || (attempt.requestedBy ? 'Unavailable' : 'Not recorded')}`}
                  {attempt.errorCategory
                    ? ` · ${deliveryGuidance[attempt.errorCategory] ?? 'Review employee access or document status.'}`
                    : ''}
                </Typography>
              </Stack>
            ))}
          </AccordionDetails>
        </Accordion>
      )}
      {!!versions.currentData?.length && (
        <Accordion disableGutters elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography variant="subtitle2">Document versions</Typography>
          </AccordionSummary>
          <AccordionDetails>
            {versions.currentData.map((version) => (
              <Stack
                key={version.id}
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{ py: 1 }}
              >
                <Box flex={1}>
                  <Typography variant="body2">
                    Revision {version.revision} ·{' '}
                    {documentStatusKnown
                      ? version.isCurrent
                        ? 'Current'
                        : 'Replaced'
                      : unknownDocumentStatus}{' '}
                    · {formatPayslipIssueDate(version.issuedAt, true)}
                  </Typography>
                  {version.replacementReason && (
                    <Typography variant="body2" color="text.secondary">
                      {version.replacementReason}
                    </Typography>
                  )}
                </Box>
                <Button
                  size="small"
                  disabled={displayedDocument?.id === version.id}
                  onClick={() => {
                    if (selectionKey) setViewedVersion({ selection: selectionKey, id: version.id });
                  }}
                >
                  View
                </Button>
              </Stack>
            ))}
          </AccordionDetails>
        </Accordion>
      )}
    </>
  );
}
