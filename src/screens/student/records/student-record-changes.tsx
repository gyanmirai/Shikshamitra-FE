'use client';

import type { RootState } from 'src/redux/store';
import type { RecordSection } from 'src/redux/student/records/student-record-changes-api';

import { useState } from 'react';
import { formatStudentName } from 'src/utils/format-student-name';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { readDashboardAcademicScope } from 'src/utils/student-dashboard-drilldown';
import { useGetStudentRecordDetailsQuery } from 'src/redux/student/records/student-record-details-api';
import {
  Box,
  Tab,
  Alert,
  Stack,
  Paper,
  Button,
  Skeleton,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useGetStudentRecordsDirectoryQuery,
  useGetStudentRecordsDirectoryOptionsQuery,
} from 'src/redux/student/records/student-records-api';
import {
  useGetStudentRecordChangeQuery,
  useGetStudentRecordChangesQuery,
  useGetStudentRecordSnapshotQuery,
  useDecideStudentRecordChangeMutation,
} from 'src/redux/student/records/student-record-changes-api';

import RecordChangeForm from './record-change-form';
import RecordPhotoPreview from './record-photo-preview';
import RecordsStudentPicker from './records-student-picker';
import StudentDuplicateReviews from './student-duplicate-reviews';
import { recordDiffValue, recordFieldLabel } from './record-diff';
import { useProfileChangeDiff } from './student-record-change-diff';
import { recordsQueryUrl, positivePageValue } from './records-url-state';

const changeSections: { value: RecordSection; label: string }[] = [
  { value: 'general', label: 'Name, identity, and contact' },
  { value: 'family', label: 'Family and guardians' },
  { value: 'communication', label: 'Communication addresses' },
  { value: 'additional', label: 'Additional details' },
  { value: 'medical', label: 'Medical details' },
  { value: 'bank', label: 'Bank details' },
  { value: 'previous-school', label: 'Previous school' },
  { value: 'placement', label: 'Class and division' },
  { value: 'status', label: 'Active or inactive status' },
  { value: 'photo', label: 'Student photo' },
  { value: 'custom-details', label: 'School details captured at admission' },
];
const editableSections = changeSections.filter((item) => item.value !== 'placement');

const grApplyConflicts: Record<string, string> = {
  'Students:Records:GrAutoPreviewChanged':
    'The proposed GR number is no longer available. Open the student profile to review a new proposal.',
  'Students:Records:GrAlreadyAssigned':
    'This student already has a GR number. Open the student profile to see the assignment.',
  'Students:Records:GrAssignmentIneligible':
    'This student is no longer eligible for GR number assignment. Review the current student record.',
  'Students.Onboarding.IdentifierAlreadyAllocated':
    'The proposed GR number is already assigned. Verify the school register or review a new automatic proposal.',
  'Students:Records:StaleSnapshot':
    'The student record changed before this request could be applied. Review the current student profile.',
  'Students:Records:AuthorityChanged':
    'The authorization for this GR number request changed. Contact an administrator to review access.',
  'Students:Records:ConcurrencyConflict':
    'The GR number could not be assigned because another update changed the record. Review the current student profile.',
};

export default function StudentRecordChanges() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canCreate = hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
  const [decision, setDecision] = useState<'approve' | 'reject' | 'cancel' | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [draftDirty, setDraftDirty] = useState(false);
  const navigationGuard = useUnsavedNavigation(draftDirty, { push: router.push });
  const page = positivePageValue(params.get('page'), 0, 100000);
  const status = params.get('status') ?? '';
  const studentId = params.get('student') ?? '';
  const detailId = params.get('request') ?? '';
  const duplicates = params.get('tab') === 'duplicates';
  const retiredPlacement =
    !duplicates && params.get('mode') === 'new' && params.get('section') === 'placement';
  const newMode = !duplicates && !retiredPlacement && params.get('mode') === 'new';
  const section = editableSections.some((item) => item.value === params.get('section'))
    ? (params.get('section') as RecordSection)
    : 'general';
  const navigate = (values: Record<string, string | number | undefined>) =>
    router.push(recordsQueryUrl(pathname, params.toString(), values), { scroll: false });
  const update = (values: Record<string, string | number | undefined>) =>
    navigationGuard.requestNavigation(() => navigate(values));
  const list = useGetStudentRecordChangesQuery(
    {
      ...(params.get('dashboard') === 'approvable'
        ? { ...readDashboardAcademicScope(params), approvableOnly: true }
        : {}),
      studentId: studentId || undefined,
      status: status || undefined,
      skipCount: page * 25,
      maxResultCount: 25,
    },
    { skip: newMode || duplicates }
  );
  const detail = useGetStudentRecordChangeQuery(detailId, { skip: !detailId });
  const snapshot = useGetStudentRecordSnapshotQuery(
    { studentId, section },
    { skip: !newMode || !studentId || !canCreate, refetchOnMountOrArgChange: true }
  );
  const [decide, decisionState] = useDecideStudentRecordChangeMutation();
  const current = detail.isError ? undefined : detail.currentData;
  const customDetails = useGetStudentRecordDetailsQuery(
    { studentId: current?.studentId ?? '' },
    { skip: !current || current.payloadMasked || current.section !== 'custom-details' }
  );
  const customDiff = useProfileChangeDiff(
    current,
    customDetails.currentData?.registrationSources ?? []
  );
  const canReadDirectory = hasGrantedPermission(permissions, 'Students.Records.StudentList.View');
  const diffOptions = useGetStudentRecordsDirectoryOptionsQuery(
    { academicYearId: current?.academicYearId },
    {
      skip:
        !current || current.payloadMasked || current.section !== 'placement' || !canReadDirectory,
    }
  );
  const siblingChoices = useGetStudentRecordsDirectoryQuery(
    { population: 'All', maxResultCount: 100 },
    { skip: !current || current.payloadMasked || current.section !== 'family' || !canReadDirectory }
  );
  const siblingNames = Object.fromEntries(
    (siblingChoices.currentData?.items ?? []).map((student) => [
      student.studentId,
      formatStudentName(student.firstName, student.middleName, student.lastName) ||
        'Restricted identity',
    ])
  );
  const submitDecision = async () => {
    if (!decision || !current || !decisionReason.trim()) return;
    setFailure(null);
    try {
      const result = await decide({
        id: current.id,
        command: decision,
        concurrencyStamp: current.concurrencyStamp,
        reason: decisionReason.trim(),
      }).unwrap();
      setDecision(null);
      setDecisionReason('');
      if (result.section !== 'gr-number' || result.status !== 'Conflict') {
        shikshaMitraToast.success({ message: 'Review decision recorded.' });
      }
    } catch (error) {
      const { errorCode } = parseApiProblemDetail(error);
      const grConflict =
        current.section === 'gr-number' &&
        errorCode &&
        (errorCode === 'Students:Records:ConcurrencyConflict'
          ? 'This request changed while you were reviewing it. Refresh the request and review the latest details.'
          : grApplyConflicts[errorCode]);
      setFailure(
        grConflict ||
          'The decision could not be recorded. This request may have changed or need a different reviewer. Refresh and retry.'
      );
    }
  };
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, gap: 1.5 }}>
      <CustomBreadcrumbs
        heading="Changes & Approvals"
        description="Request changes, review differences, and track their application to student records."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Student Records', href: studentPaths.records.root },
          { name: 'Changes & Approvals' },
        ]}
        action={
          canCreate && !newMode && !duplicates ? (
            <Button
              variant="contained"
              component={RouterLink}
              href={recordsQueryUrl(pathname, params.toString(), {
                mode: 'new',
                request: undefined,
                ...(params.get('section') === 'placement'
                  ? { section: undefined, corrects: undefined, reload: undefined }
                  : {}),
              })}
            >
              Request change
            </Button>
          ) : newMode ? (
            <Button component={RouterLink} href={studentPaths.records.changes}>
              Back to requests
            </Button>
          ) : undefined
        }
      />
      <CustomTabs
        value={duplicates ? 'duplicates' : 'changes'}
        guardUnsavedChanges={false}
        aria-label="Record review views"
      >
        <Tab
          component={RouterLink}
          value="changes"
          label="Changes & Approvals"
          icon={<Iconify icon="mdi:account-edit-outline" />}
          iconPosition="start"
          id="record-review-tab-changes"
          aria-controls="record-review-panel"
          href={recordsQueryUrl(pathname, params.toString(), {
            tab: undefined,
            status: undefined,
            page: 0,
            mode: undefined,
            request: undefined,
          })}
        />
        <Tab
          component={RouterLink}
          value="duplicates"
          label="Duplicate reviews"
          icon={<Iconify icon="mdi:account-multiple-check-outline" />}
          iconPosition="start"
          id="record-review-tab-duplicates"
          aria-controls="record-review-panel"
          href={recordsQueryUrl(pathname, params.toString(), {
            tab: 'duplicates',
            status: undefined,
            page: 0,
            mode: undefined,
            request: undefined,
          })}
        />
      </CustomTabs>
      <Box
        role="tabpanel"
        id="record-review-panel"
        aria-labelledby={`record-review-tab-${duplicates ? 'duplicates' : 'changes'}`}
        sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1 }}
      >
        {retiredPlacement && (
          <Alert
            severity="info"
            action={
              studentId &&
              canReadDirectory && (
                <Button
                  size="small"
                  color="inherit"
                  component={RouterLink}
                  href={`${studentPaths.records.studentList}?student=${encodeURIComponent(studentId)}&view=overview`}
                >
                  Open profile
                </Button>
              )
            }
          >
            This placement editor has been retired. To switch divisions within the same class, use
            Change division in Onboarding → Student Setup → Division.
          </Alert>
        )}
        {duplicates ? (
          <StudentDuplicateReviews
            studentId={studentId || undefined}
            status={status || undefined}
            page={page}
            onPage={(next) => update({ page: next })}
            onStatus={(next) => update({ status: next || undefined, page: 0 })}
          />
        ) : newMode ? (
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            <Stack spacing={2}>
              {!canCreate ? (
                <StudentFeedback notificationKey="STU-0873" presentation="inline" severity="info">
                  You do not have permission to create student record changes.
                </StudentFeedback>
              ) : (
                <>
                  {!studentId && (
                    <RecordsStudentPicker
                      toastRecovery
                      onSelect={(student) =>
                        update({ student: student?.studentId, request: undefined })
                      }
                    />
                  )}
                  {studentId && (
                    <Typography variant="body2">
                      Student selected.{' '}
                      <Button
                        component={RouterLink}
                        href={`${studentPaths.records.studentList}?student=${encodeURIComponent(studentId)}`}
                      >
                        Open profile
                      </Button>
                      <Button onClick={() => update({ student: undefined })}>
                        Choose another student
                      </Button>
                    </Typography>
                  )}
                  <CustomSelect
                    label="Record section"
                    value={section}
                    options={editableSections}
                    onChange={(value) => update({ section: String(value) })}
                  />
                  {snapshot.isError && (
                    <StudentFeedback
                      notificationKey="STU-0874"
                      presentation="toast"
                      severity="error"
                      toastAction={
                        <Button color="inherit" onClick={() => snapshot.refetch()}>
                          Retry
                        </Button>
                      }
                    >
                      This section could not be opened for editing. Check provisioning access and
                      sensitive-field permissions.
                    </StudentFeedback>
                  )}
                  {studentId && snapshot.isFetching && !draftDirty && (
                    <Stack
                      spacing={2}
                      role="group"
                      aria-busy
                      aria-label="Loading current student section"
                    >
                      <Skeleton variant="text" width="40%" />
                      <Skeleton variant="rounded" height={48} />
                      <Skeleton variant="rounded" height={64} />
                    </Stack>
                  )}
                  {studentId &&
                    !snapshot.isError &&
                    snapshot.currentData &&
                    (!snapshot.isFetching || draftDirty) && (
                      <RecordChangeForm
                        key={`${studentId}-${section}-${params.get('reload') ?? ''}`}
                        studentId={studentId}
                        onDirtyChange={setDraftDirty}
                        snapshot={snapshot.currentData}
                        correctsChangeId={params.get('corrects') ?? undefined}
                        onReload={() => update({ reload: crypto.randomUUID() })}
                        onSubmitted={(id) =>
                          navigate({ mode: undefined, request: id, corrects: undefined })
                        }
                      />
                    )}
                </>
              )}
            </Stack>
          </Box>
        ) : (
          <>
            <Paper variant="outlined" sx={{ p: 1.5 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <CustomSelect
                  label="Request status"
                  value={status}
                  options={[
                    { value: '', label: 'All requests' },
                    ...[
                      'Pending',
                      'Approved',
                      'Scheduled',
                      'Applied',
                      'Conflict',
                      'Rejected',
                      'Cancelled',
                    ].map((value) => ({ value, label: value })),
                  ]}
                  onChange={(value) => update({ status: String(value), page: 0 })}
                />
                <Button
                  onClick={() =>
                    update({ status: undefined, student: undefined, dashboard: undefined, page: 0 })
                  }
                >
                  Clear filters
                </Button>
              </Stack>
              {params.get('dashboard') === 'approvable' && (
                <Typography variant="caption" color="text.secondary">
                  Requests awaiting your approval in the selected dashboard scope.
                </Typography>
              )}
            </Paper>
            {list.isError && (
              <StudentFeedback
                notificationKey="STU-0875"
                presentation="toast"
                severity="error"
                toastAction={
                  <Button color="inherit" onClick={() => list.refetch()}>
                    Retry
                  </Button>
                }
              >
                Change requests could not be loaded.
              </StudentFeedback>
            )}
            <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <CustomizableTable
                tableId="student-record-changes"
                tableTitle="Student record changes"
                columns={[
                  { id: 'studentName', label: 'Student', minWidth: 170 },
                  {
                    id: 'section',
                    label: 'Record section',
                    render: (value, row) =>
                      row.isRollNumberChange
                        ? 'Roll number'
                        : row.isDivisionChange
                        ? 'Division'
                        : value === 'gr-number'
                          ? recordFieldLabel(value)
                          : (changeSections.find((item) => item.value === value)?.label ?? value),
                  },
                  {
                    id: 'status',
                    label: 'Status',
                    render: (value) => (
                      <Label
                        color={
                          value === 'Applied'
                            ? 'success'
                            : ['Conflict', 'Rejected'].includes(value)
                              ? 'error'
                              : value === 'Pending'
                                ? 'warning'
                                : ['Scheduled', 'Approved'].includes(value)
                                  ? 'info'
                                  : 'default'
                        }
                      >
                        {value}
                      </Label>
                    ),
                  },
                  { id: 'reason', label: 'Reason', minWidth: 220 },
                  {
                    id: 'creationTime',
                    label: 'Requested',
                    render: (value) => fDateTime(value, formatStr.split.dateTime),
                  },
                  {
                    id: 'approvalCount',
                    label: 'Reviews',
                    render: (value, row) => `${value} / ${row.requiredApprovals}`,
                  },
                  {
                    id: 'actions',
                    label: 'Actions',
                    isSort: false,
                    isFilter: false,
                    align: 'right',
                    sticky: true,
                    stickyPosition: 'right',
                    excludeFromExport: true,
                    render: (_value, row) => (
                      <Button
                        component={RouterLink}
                        href={recordsQueryUrl(pathname, params.toString(), { request: row.id })}
                        aria-label={`Review change for ${row.studentName}`}
                      >
                        Review
                      </Button>
                    ),
                  },
                ]}
                data={list.currentData?.items ?? []}
                totalCount={list.currentData?.totalCount ?? 0}
                isLoading={list.isFetching && !list.currentData}
                isRefreshing={list.isFetching && !!list.currentData}
                serverSidePagination
                isSearch={false}
                isFilter={false}
                page={page}
                rowsPerPage={25}
                rowsPerPageOptions={[25]}
                onServerPagination={(next) => update({ page: next })}
                wrapperProps={{ sx: { height: 1 } }}
                tableContainerProps={{ sx: { height: 1 } }}
                noDataText="No change requests match this view."
              />
            </Box>
          </>
        )}
      </Box>
      {navigationGuard.confirmation}
      <CustomDialog
        open={Boolean(detailId)}
        handleClose={() => update({ request: undefined })}
        title="Review student record change"
        hasUnsavedChanges={Boolean(decisionReason.trim())}
        disableClose={decisionState.isLoading}
        hasForm={false}
        maxWidth="md"
      >
        <DialogScrollContent>
          <Stack spacing={1.5} aria-busy={detail.isFetching}>
            {detail.isError && (
              <StudentFeedback
                notificationKey="STU-0876"
                presentation="toast"
                severity="error"
                toastAction={
                  <Button color="inherit" onClick={() => detail.refetch()}>
                    Retry
                  </Button>
                }
              >
                This change request could not be loaded.
              </StudentFeedback>
            )}
            {!current && detail.isFetching && (
              <Stack spacing={1} role="group" aria-label="Loading change request">
                <Skeleton variant="text" width="45%" />
                <Skeleton variant="text" width="80%" />
                <Skeleton variant="text" width="35%" />
              </Stack>
            )}
            {current && (
              <>
                <Typography variant="subtitle2">
                  {current.studentName} · {current.status}
                </Typography>
                <Typography variant="body2">{current.reason}</Typography>
                <Typography variant="caption">
                  {current.section !== 'gr-number' &&
                    `Effective: ${fDateTime(current.effectiveAt, formatStr.split.dateTime)} · `}
                  Reviews: {current.approvalCount}/{current.requiredApprovals}
                </Typography>
                {current.exceptionCode && (
                  <StudentFeedback
                    notificationKey="STU-0877"
                    presentation="persistent"
                    severity="warning"
                  >
                    {current.section === 'gr-number'
                      ? (grApplyConflicts[current.exceptionCode] ??
                        'The GR number could not be assigned. Review the current student profile.')
                      : current.section === 'placement'
                        ? 'The placement change could not be applied. Review the current placement in Student Profile.'
                        : 'This change needs attention before it can apply. Review the current student record and submit a correction if necessary.'}
                  </StudentFeedback>
                )}
                {current.photoPreviewUrl && !current.payloadMasked && (
                  <RecordPhotoPreview studentId={current.studentId} uri={current.photoPreviewUrl} />
                )}
                {current.section === 'custom-details' && customDetails.isError && (
                  <StudentFeedback
                    notificationKey="STU-0878"
                    presentation="toast"
                    severity="error"
                    toastAction={<Button onClick={() => customDetails.refetch()}>Retry</Button>}
                  >
                    Field labels could not be loaded. Retry before reviewing this change.
                  </StudentFeedback>
                )}
                {current.section === 'custom-details' && customDiff.isError && (
                  <StudentFeedback
                    notificationKey="STU-0879"
                    presentation="toast"
                    severity="error"
                    toastAction={<Button onClick={customDiff.retry}>Retry</Button>}
                  >
                    Selected field labels could not be loaded. Retry before reviewing this change.
                  </StudentFeedback>
                )}
                {current.payloadMasked ? (
                  <StudentFeedback notificationKey="STU-0880" presentation="inline" severity="info">
                    This request contains protected fields you cannot view.
                  </StudentFeedback>
                ) : (
                  <Box sx={{ overflowX: 'auto' }}>
                    <CustomizableTable
                      tableId={`record-change-diff-${current.id}`}
                      tableTitle="Proposed differences"
                      isSearch={false}
                      isFilter={false}
                      isPagination={false}
                      columns={[
                        { id: 'field', label: 'Field' },
                        { id: 'before', label: 'Current value' },
                        { id: 'proposed', label: 'Proposed value' },
                      ]}
                      isLoading={
                        current.section === 'custom-details' &&
                        (customDetails.isFetching || customDiff.isLoading)
                      }
                      data={
                        current.section === 'custom-details' || current.section === 'gr-number'
                          ? customDiff.diffs.map((item, index) => ({
                              id: String(index),
                              field: item.label,
                              before: item.before,
                              proposed: item.after,
                            }))
                          : Object.keys(current.proposed ?? {})
                              .filter(
                                (key) =>
                                  JSON.stringify(current.before?.[key]) !==
                                  JSON.stringify(current.proposed?.[key])
                              )
                              .map((key) => ({
                                id: key,
                                field: recordFieldLabel(key),
                                before: recordDiffValue(
                                  key,
                                  current.before?.[key],
                                  diffOptions.currentData,
                                  siblingNames
                                ),
                                proposed: recordDiffValue(
                                  key,
                                  current.proposed?.[key],
                                  diffOptions.currentData,
                                  siblingNames
                                ),
                              }))
                      }
                      noDataText="No field differences."
                    />
                  </Box>
                )}
                {current.decisions.map((item, index) => (
                  <Typography key={index} variant="body2">
                    Stage {item.stage}: {item.decision} · {item.actorName ?? 'Reviewer'} ·{' '}
                    {item.reason} · {fDateTime(item.creationTime, formatStr.split.dateTime)}
                  </Typography>
                ))}
                {failure && (
                  <StudentFeedback
                    notificationKey="STU-0881"
                    presentation="persistent"
                    severity="error"
                  >
                    {failure}
                  </StudentFeedback>
                )}
                {decision && (
                  <TextField
                    label="Decision reason"
                    value={decisionReason}
                    onChange={(event) => setDecisionReason(event.target.value)}
                    multiline
                    minRows={2}
                    inputProps={{ maxLength: 2000 }}
                    disabled={decisionState.isLoading}
                  />
                )}
              </>
            )}
          </Stack>
        </DialogScrollContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          {!decision ? (
            <>
              {current?.canApprove &&
                (current.section !== 'custom-details' ||
                  Boolean(
                    customDetails.currentData &&
                    !customDetails.currentData.customDetailsMasked &&
                    !customDetails.isError &&
                    !customDetails.isFetching &&
                    !customDiff.isLoading &&
                    !customDiff.isError
                  )) &&
                hasGrantedPermission(permissions, 'Students.Records.Changes.Add') && (
                  <>
                    <Button onClick={() => setDecision('reject')} color="error">
                      Reject
                    </Button>
                    <Button onClick={() => setDecision('approve')}>Approve stage</Button>
                  </>
                )}
              {current?.canCancel &&
                hasGrantedPermission(permissions, 'Students.Records.Changes.Add') && (
                  <Button onClick={() => setDecision('cancel')}>Cancel request</Button>
                )}
              {current?.status === 'Applied' &&
                current.section !== 'gr-number' &&
                current.section !== 'placement' &&
                canCreate && (
                  <Button
                    component={RouterLink}
                    href={recordsQueryUrl(pathname, '', {
                      mode: 'new',
                      student: current.studentId,
                      section: current.section,
                      corrects: current.id,
                    })}
                  >
                    Request correction
                  </Button>
                )}
            </>
          ) : (
            <>
              <Button
                disabled={decisionState.isLoading}
                onClick={() => {
                  setDecision(null);
                  setDecisionReason('');
                }}
              >
                Keep reviewing
              </Button>
              <Button
                variant="contained"
                loading={decisionState.isLoading}
                disabled={!decisionReason.trim()}
                onClick={submitDecision}
              >
                Confirm {decision}
              </Button>
            </>
          )}
          <Button
            disabled={decisionState.isLoading}
            onClick={() => {
              setDecision(null);
              setDecisionReason('');
              update({ request: undefined });
            }}
          >
            Close
          </Button>
        </DialogActions>
      </CustomDialog>
    </Box>
  );
}
