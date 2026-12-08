import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { useProfileChangeDiff } from 'src/screens/student/records/student-record-change-diff';
import { useGetStudentRecordChangeQuery } from 'src/redux/student/records/student-record-changes-api';

import { StudentRecordDecisionActions } from './student-record-decision-actions';

export function StudentRecordReviewDialog({
  requestId,
  studentId,
  onClose,
}: {
  requestId: string;
  studentId: string;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const query = useGetStudentRecordChangeQuery(requestId, { refetchOnMountOrArgChange: true });
  const change =
    !query.isError &&
    query.currentData?.id === requestId &&
    query.currentData.studentId === studentId &&
    ['gr-number', 'family'].includes(query.currentData.section)
      ? query.currentData
      : undefined;
  const section = change?.section;
  const gr = section === 'gr-number';
  const family = section === 'family';
  const { diffs, isLoading, isError, retry } = useProfileChangeDiff(
    family ? change : undefined,
    []
  );
  const title = gr
    ? 'Review GR Number Request'
    : family
      ? 'Review Family Record Change'
      : 'Review Student Record Request';
  const value = (key: string) =>
    typeof change?.proposed?.[key] === 'string' ? String(change.proposed[key]) : '—';

  return (
    <CustomDialog
      open
      title={title}
      titleInfo="Review the request and use the available decisions. The server checks who can act."
      handleClose={onClose}
      disableClose={busy}
      maxWidth="sm"
      hasForm={false}
    >
      <DialogScrollContent>
        {!change && query.isFetching && (
          <Skeleton height={180} aria-label="Loading record request" />
        )}
        {!change && !query.isFetching && (
          <StudentFeedback
            notificationKey="STU-0775"
            presentation="persistent"
            severity="error"
            action={
              <Button size="small" onClick={() => query.refetch()}>
                Retry
              </Button>
            }
          >
            This request is unavailable for the current student or with your access.
          </StudentFeedback>
        )}
        {change && (
          <Stack spacing={2} aria-busy={query.isFetching}>
            <DetailSection
              title="Request Details"
              icon={GlobalIcons.admissionDetails}
              helpText="Check what was requested and why before recording a decision."
              action={
                <Label
                  color={
                    change.status === 'Applied'
                      ? 'success'
                      : change.status === 'Pending'
                        ? 'warning'
                        : 'default'
                  }
                >
                  {change.status}
                </Label>
              }
            >
              {change.payloadMasked ? (
                <Typography variant="body2">
                  These details are restricted by school policy.
                </Typography>
              ) : (
                <DetailGrid desktopColumns={2}>
                  {gr && (
                    <>
                      <DetailField
                        label="Requested GR number"
                        value={value('grNumber')}
                        labelAppearance="standard"
                      />
                      <DetailField
                        label="Assignment"
                        value={
                          value('mode') === 'manual'
                            ? 'Manual'
                            : value('mode') === 'auto'
                              ? 'Auto'
                              : '—'
                        }
                        labelAppearance="standard"
                      />
                      {value('mode') === 'manual' && (
                        <DetailField
                          label="Register reference"
                          value={value('registerReference')}
                          labelAppearance="standard"
                        />
                      )}
                    </>
                  )}
                  {family &&
                    diffs.map(({ label, before, after }) => (
                      <DetailField
                        key={label}
                        label={label}
                        value={`${before} → ${after}`}
                        labelAppearance="standard"
                      />
                    ))}
                  <DetailField
                    label="Request reason"
                    value={change.reason || '—'}
                    labelAppearance="standard"
                  />
                </DetailGrid>
              )}
              {family && isLoading && <Skeleton height={56} aria-label="Loading changed fields" />}
              {family && isError && (
                <StudentFeedback
                  notificationKey="STU-0777"
                  presentation="persistent"
                  severity="error"
                  action={
                    <Button size="small" onClick={retry}>
                      Retry details
                    </Button>
                  }
                >
                  Changed fields could not be loaded.
                </StudentFeedback>
              )}
            </DetailSection>
            <StudentRecordDecisionActions
              key={change.id}
              change={change}
              refresh={() => query.refetch()}
              disabled={query.isFetching}
              reviewReady={gr || (family && !isLoading && !isError && diffs.length > 0)}
              onBusyChange={setBusy}
            />
          </Stack>
        )}
      </DialogScrollContent>
      <DialogActions>
        <Button size="small" variant="outlined" color="inherit" onClick={onClose} disabled={busy}>
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
