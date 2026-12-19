import type { LabelColor } from 'src/components/label/types';
import type { StudentDiaryRemark } from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { formatDateOnly } from 'src/utils/date-only';
import CancelButton from 'src/components/cancel-button';
import { Alert, Stack, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';

const statusColors: Record<StudentDiaryRemark['status'], LabelColor> = {
  Draft: 'default',
  Sent: 'info',
  Acknowledged: 'success',
  Replied: 'success',
  Withdrawn: 'default',
  Legacy: 'default',
};

const activityLabels: Record<string, string> = {
  Legacy: 'Remark created',
  DraftSaved: 'Draft saved',
  Sent: 'Remark posted',
  Edited: 'Remark edited',
  Withdrawn: 'Remark withdrawn',
  ReplacementPosted: 'Replacement posted',
  Acknowledged: 'Acknowledged',
  Replied: 'Parent replied',
};

export function RemarkStatus({ status = 'Legacy' }: { status?: StudentDiaryRemark['status'] }) {
  return <Label color={statusColors[status]}>{status}</Label>;
}

export default function StudentDiaryRemarkDetails({
  remark,
  onClose,
}: {
  remark: StudentDiaryRemark;
  onClose: () => void;
}) {
  const comment = remark.parentComment?.trim();
  const acknowledger = remark.acknowledgedByName || 'parent';
  let review = 'Awaiting acknowledgment';
  if (remark.isAcknowledged) review = `Acknowledged by ${acknowledger}`;
  else if (remark.isWithdrawn) review = 'Remark withdrawn';
  else if (!remark.isSent) review = 'Awaiting posting';

  return (
    <CustomDialog
      open
      handleClose={onClose}
      closeButtonLabel="Close remark details"
      closeOnBackdropClick
      hasForm={false}
      guardUnsavedChanges={false}
      maxWidth="md"
      bodyId="student-diary-remark-details"
      title={remark.title?.trim() ? remark.title : 'Legacy remark'}
      titleStatus={<RemarkStatus status={remark.status} />}
      titleInfo="Review the saved remark, parent response, and activity. Times use your device's time zone."
      titleInfoPlacement="right"
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          <DetailSection
            title="Remark Details"
            icon={GlobalIcons.notebook}
            helpText="The staff record includes the original description and the incident date when one was recorded."
          >
            {remark.isWithdrawn && (
              <Alert severity="warning">
                {remark.replacementRemarkId
                  ? 'This remark was withdrawn and a replacement was posted.'
                  : 'This remark was withdrawn.'}
              </Alert>
            )}
            <DetailGrid>
              <DetailField
                label="Incident date"
                labelAppearance="standard"
                value={
                  remark.incidentDate ? formatDateOnly(remark.incidentDate, 'DD MMM YYYY') : null
                }
              />
              <DetailField
                label="Category"
                labelAppearance="standard"
                value={remark.categoryLabel}
              />
              <DetailField
                label="Subject"
                labelAppearance="standard"
                value={remark.subjectName || (remark.subjectId ? null : 'Class remark')}
              />
              <DetailField
                label="Created"
                labelAppearance="standard"
                value={fDateTime(remark.creationTime)}
              />
              <DetailField
                label="Description"
                labelAppearance="standard"
                value={remark.text}
                fullWidth
              />
            </DetailGrid>
          </DetailSection>
          <DetailSection
            title="Parent Follow-up"
            icon={GlobalIcons.feedback}
            helpText="This section records the parent's acknowledgment and any comment they left."
          >
            <DetailGrid>
              <DetailField
                label="Review"
                labelAppearance="standard"
                value={review}
                secondary={fDateTime(remark.acknowledgedAt) ?? undefined}
              />
              <DetailField
                label="Parent comment"
                labelAppearance="standard"
                value={comment ? remark.parentComment : 'No comment'}
                secondary={
                  comment
                    ? [remark.parentCommentByName || 'Parent', fDateTime(remark.parentCommentAt)]
                        .filter(Boolean)
                        .join(' · ')
                    : undefined
                }
                fullWidth
              />
            </DetailGrid>
          </DetailSection>
          <DetailSection
            title="Remark Activity"
            icon={GlobalIcons.history}
            helpText="Activity shows when staff and parents took actions on this remark."
          >
            {remark.timeline?.length ? (
              <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {remark.timeline.map((item, index) => (
                  <Stack component="li" key={`${item.time}-${index}`} spacing={0.25}>
                    <Typography variant="body2">
                      {activityLabels[item.action] ?? item.action}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {[fDateTime(item.time), item.actorName].filter(Boolean).join(' · ')}
                    </Typography>
                    {item.details &&
                      item.action !== 'Withdrawn' &&
                      item.action !== 'ReplacementPosted' && (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ overflowWrap: 'anywhere' }}
                        >
                          {item.details}
                        </Typography>
                      )}
                  </Stack>
                ))}
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No recorded activity yet.
              </Typography>
            )}
          </DetailSection>
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <CancelButton
          buttonText="Close"
          startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
          onClick={onClose}
        />
      </DialogActions>
    </CustomDialog>
  );
}
