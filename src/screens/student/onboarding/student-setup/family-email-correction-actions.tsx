import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';

import { Button } from '@mui/material';
import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { studentPaths } from 'src/constants/student-menu';
import { StudentFeedback } from 'src/components/student-feedback';
import { recordsQueryUrl } from 'src/screens/student/records/records-url-state';
import { useGetStudentRecordChangesQuery } from 'src/redux/student/records/student-record-changes-api';
import GuardianProfileEmailDialog from 'src/screens/student/studentProfile/guardian-profile-email-dialog';
import { StudentRecordReviewDialog } from 'src/screens/student/studentProfile/student-record-review-dialog';
import { findFamilyEmailCorrection } from 'src/screens/student/studentProfile/student-family-email-correction';

import type { FamilyRelationship } from 'src/screens/student/studentProfile/student-family-email-correction';

export function FamilyEmailCorrectionActions({
  studentId,
  studentLabel,
  relationship,
  canOpenProfile,
  canCorrect,
  disabled,
  onDialogChange,
  onSaved,
}: {
  studentId: string;
  studentLabel: string;
  relationship: FamilyRelationship;
  canOpenProfile: boolean;
  canCorrect: boolean;
  disabled: boolean;
  onDialogChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [correcting, setCorrecting] = useState(false);
  const [reviewId, setReviewId] = useState<string>();
  const [saved, setSaved] = useState<Pick<RecordChange, 'id' | 'status'>>();
  const pending = useGetStudentRecordChangesQuery(
    { studentId, section: 'family', inProgressOnly: true, maxResultCount: 100 },
    { refetchOnMountOrArgChange: true }
  );
  const current =
    (!pending.isError &&
      findFamilyEmailCorrection(pending.currentData?.items, studentId, relationship)) ||
    (saved?.status !== 'Applied' ? saved : undefined);

  useEffect(() => () => onDialogChange(false), [onDialogChange]);

  if (!canCorrect && !current && !reviewId && !correcting) return null;

  return (
    <>
      {current ? (
        <StudentFeedback
          notificationKey="STU-1015"
          presentation="inline"
          severity="warning"
          action={
            <Button
              component={canOpenProfile ? RouterLink : 'button'}
              href={
                canOpenProfile
                  ? recordsQueryUrl(studentPaths.records.studentList, '', {
                      student: studentId,
                      view: 'history',
                      reviewRequest: current.id,
                    })
                  : undefined
              }
              size="small"
              disabled={disabled}
              startIcon={<Iconify icon={GlobalIcons.openInNew} width={18} />}
              onClick={() => {
                if (!canOpenProfile) {
                  setReviewId(current.id);
                  onDialogChange(true);
                }
              }}
            >
              Review correction
            </Button>
          }
        >
          {current.status === 'Pending'
            ? 'Email correction awaits Records approval. The saved email changes after approval.'
            : 'Review the email correction before sending login details.'}
        </StudentFeedback>
      ) : canCorrect && pending.isError ? (
        <StudentFeedback
          notificationKey="STU-0950"
          presentation="persistent"
          severity="warning"
          action={
            <Button size="small" color="inherit" onClick={() => pending.refetch()}>
              Retry
            </Button>
          }
        >
          Pending email corrections could not be checked.
        </StudentFeedback>
      ) : canCorrect ? (
        <Button
          component={canOpenProfile ? RouterLink : 'button'}
          href={
            canOpenProfile
              ? `${recordsQueryUrl(studentPaths.records.studentList, '', {
                  student: studentId,
                  view: 'details',
                  correctEmail: relationship,
                })}#student-family-email`
              : undefined
          }
          size="small"
          variant="outlined"
          sx={{ alignSelf: 'flex-start' }}
          startIcon={<Iconify icon={GlobalIcons.edit} width={18} />}
          disabled={disabled || pending.isFetching || !pending.currentData}
          onClick={() => {
            if (!canOpenProfile) {
              setCorrecting(true);
              onDialogChange(true);
            }
          }}
        >
          Correct saved email
        </Button>
      ) : null}
      {correcting && (
        <GuardianProfileEmailDialog
          studentId={studentId}
          relationship={relationship}
          caseLabel={studentLabel}
          onClose={() => {
            setCorrecting(false);
            onDialogChange(false);
          }}
          onSaved={(change) => {
            setSaved(change);
            onSaved();
          }}
        />
      )}
      {reviewId && (
        <StudentRecordReviewDialog
          requestId={reviewId}
          studentId={studentId}
          onClose={() => {
            setReviewId(undefined);
            setSaved(undefined);
            onDialogChange(false);
            onSaved();
          }}
        />
      )}
    </>
  );
}
