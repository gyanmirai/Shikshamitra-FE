import type {
  AdmissionDocumentEvidence,
  AdmissionDocumentPhysicalReceipt,
} from 'src/redux/student/admissions/admission-document-types';

import { fDateTime } from 'src/utils/format-time';
import { Stack, Paper, Divider, Typography } from '@mui/material';

import { DocumentStatusLabel } from './document-status';
import { DocumentDownloadButton } from './document-download-button';

export function DocumentEvidenceHistory({
  evidence,
  physicalReceipt,
  allowDownload,
  studentId,
  dateTimeFormat,
}: {
  evidence: AdmissionDocumentEvidence[];
  physicalReceipt?: AdmissionDocumentPhysicalReceipt | null;
  allowDownload: boolean;
  studentId?: string;
  dateTimeFormat?: string;
}) {
  return (
    <Stack spacing={1}>
      {physicalReceipt && (
        <Paper variant="outlined" sx={{ p: 1.5 }}>
          <Stack spacing={0.5}>
            <Typography variant="subtitle2">Physical copy received</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {fDateTime(physicalReceipt.receivedAt, dateTimeFormat)}
              {physicalReceipt.receivedByName ? ` · ${physicalReceipt.receivedByName}` : ''}
            </Typography>
          </Stack>
        </Paper>
      )}
      {[...evidence].reverse().map((version, index) => (
        <Paper key={version.id} variant="outlined" sx={{ p: 1.5 }}>
          <Stack spacing={0.75}>
            <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
              <Typography variant="subtitle2">
                Version {version.versionNumber}
                {index === 0 ? ' · Latest' : ''}
              </Typography>
              <DocumentStatusLabel status={version.status} />
            </Stack>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {version.kind === 'waiver'
                ? 'Requirement Waived'
                : version.fileName || 'Physical Original Recorded'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Recorded {fDateTime(version.submittedAt, dateTimeFormat)}
            </Typography>
            {version.parentRegistrationId && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {parentAttribution(version.parentContactJson)}
              </Typography>
            )}
            {version.originalSeen && (
              <Typography variant="body2">
                Original Sighted
                {version.originalSeenAt
                  ? ` · ${fDateTime(version.originalSeenAt, dateTimeFormat)}`
                  : ''}
              </Typography>
            )}
            {version.notes && (
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {version.notes}
              </Typography>
            )}
            {version.canDownload && version.fileName && allowDownload && (
              <Stack direction="row">
                <DocumentDownloadButton
                  evidenceId={version.id}
                  fileName={version.fileName}
                  studentId={studentId}
                />
              </Stack>
            )}
            {version.reviews.map((review) => (
              <Stack key={review.id} spacing={0.5}>
                <Divider />
                <Typography variant="caption" color="text.secondary">
                  {review.decision === 'accepted' ? 'Accepted' : 'Replacement Requested'} ·{' '}
                  {fDateTime(review.reviewedAt, dateTimeFormat)}
                </Typography>
                {review.reason && (
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                  >
                    {review.reason}
                  </Typography>
                )}
              </Stack>
            ))}
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

function parentAttribution(json?: string | null) {
  try {
    const contact = JSON.parse(json || '{}');
    const name = contact.fullName ?? contact.FullName;
    const relationship =
      contact.relationshipLabel ??
      contact.RelationshipLabel ??
      contact.relationship ??
      contact.Relationship;
    return [
      'Uploaded by parent',
      typeof relationship === 'string' ? relationship : '',
      typeof name === 'string' ? name : '',
    ]
      .filter(Boolean)
      .join(' · ');
  } catch {
    return 'Uploaded by parent';
  }
}
