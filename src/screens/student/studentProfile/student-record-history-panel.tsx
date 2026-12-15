import type { Dayjs } from 'dayjs';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';
import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';
import type { RecordRegistrationSource } from 'src/redux/student/records/student-record-details-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { useId, useRef, useMemo, useState, useCallback } from 'react';
import { recordFieldLabel } from 'src/screens/student/records/record-diff';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';
import RecordPhotoPreview from 'src/screens/student/records/record-photo-preview';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { useProfileChangeDiff } from 'src/screens/student/records/student-record-change-diff';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';
import { useGetStudentRecordChangeQuery } from 'src/redux/student/records/student-record-changes-api';
import {
  Box,
  Stack,
  Drawer,
  Button,
  Divider,
  Skeleton,
  ButtonBase,
  IconButton,
  Pagination,
  Typography,
} from '@mui/material';

import { PROFILE_SECTIONS } from './student-record-profile-model';
import { StudentRecordSavedAnswers } from './student-record-saved-answers';
import { useStudentDrawerExit } from '../components/use-student-drawer-exit';
import { StudentRecordDecisionActions } from './student-record-decision-actions';

function changeSectionLabel(change: RecordChange) {
  if (change.isDivisionChange) return 'Division';
  if (change.isRollNumberChange) return 'Roll number';
  return change.section === 'registration-form'
    ? 'Registration form'
    : change.section === 'custom-details'
      ? 'School details'
      : (PROFILE_SECTIONS.find((section) => section.key === change.section)?.label ??
        recordFieldLabel(change.section));
}

function changeStatusColor(status: string) {
  if (status === 'Applied') return 'success' as const;
  if (status === 'Conflict' || status === 'Pending') return 'warning' as const;
  if (status === 'Rejected') return 'error' as const;
  return 'default' as const;
}

const auditColumns: IColumn[] = [
  {
    id: 'reason',
    label: 'Reason',
    minWidth: 200,
    render: (reason: string) => (
      <TableOverflowText variant="body2" color="text.secondary" lines={2}>
        {reason}
      </TableOverflowText>
    ),
  },
  {
    id: 'occurredAt',
    label: 'Date & time',
    minWidth: 155,
    render: (value: string) =>
      Number.isFinite(Date.parse(value)) ? (
        <Box
          component="time"
          dateTime={value}
          sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
        >
          {fDateTime(value, formatStr.split.dateTime)}
        </Box>
      ) : (
        '—'
      ),
  },
  { id: 'actor', label: 'Submitted by', minWidth: 135, cellSx: { overflowWrap: 'anywhere' } },
  {
    id: 'status',
    label: 'Status',
    width: 96,
    sticky: true,
    stickyPosition: 'right',
    render: (status: string) => <Label color={changeStatusColor(status)}>{status}</Label>,
  },
];

export function StudentRecordHistoryPanel({
  student,
  changes,
  sources,
  canReadChanges,
  isLoading = false,
  isFetching = false,
  isError = false,
  onRetry,
  dateFilter,
  onDateFilterChange,
  page = 0,
  pageSize = 25,
  totalCount = changes.length,
  onPageChange,
  linkedRequestId,
  onCloseLinkedRequest,
  canReviewCustomDetails = false,
}: {
  student: Pick<StudentRecordProfile, 'studentId'>;
  changes: RecordChange[];
  sources: RecordRegistrationSource[];
  canReadChanges: boolean;
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  dateFilter: Dayjs | null;
  onDateFilterChange: (value: Dayjs | null) => void;
  page?: number;
  pageSize?: number;
  totalCount?: number;
  onPageChange?: (page: number) => void;
  linkedRequestId?: string;
  onCloseLinkedRequest?: () => void;
  canReviewCustomDetails?: boolean;
}) {
  const [selection, setSelection] = useState<{ studentId: string; changeId: string } | null>(null);
  const [closedLink, setClosedLink] = useState<string>();
  const [decisionBusy, setDecisionBusy] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const exit = useStudentDrawerExit();
  const { reopen } = exit;
  const openChange = useCallback(
    (changeId: string, opener: Element | null) => {
      trigger.current = opener instanceof HTMLElement ? opener : null;
      reopen();
      setSelection({ studentId: student.studentId, changeId });
    },
    [reopen, student.studentId]
  );
  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'change',
        label: 'Change',
        minWidth: 220,
        rowHeader: true,
        render: (title: string, { id, section }) => (
          <ButtonBase
            tabIndex={-1}
            disabled={isFetching}
            aria-label={`View ${section} change history`}
            aria-haspopup="dialog"
            onClick={(event) => openChange(id, event.currentTarget.closest('tr'))}
            sx={{
              typography: 'subtitle2',
              display: 'inline',
              textAlign: 'start',
              overflowWrap: 'anywhere',
            }}
          >
            {title}
          </ButtonBase>
        ),
      },
      ...auditColumns,
    ],
    [isFetching, openChange]
  );
  const rows = useMemo(
    () =>
      changes
        .map((change) => {
          const section = changeSectionLabel(change);
          return {
            id: change.id,
            change: `${section} ${change.status === 'Applied' ? 'updated' : 'change requested'}`,
            reason: change.payloadMasked
              ? 'Details restricted by school policy.'
              : change.reason || 'No reason recorded',
            occurredAt: change.creationTime,
            actor: change.requestedByName ?? 'Staff member',
            status: change.status,
            section,
          };
        })
        .sort((a, b) => (Date.parse(b.occurredAt) || 0) - (Date.parse(a.occurredAt) || 0)),
    [changes]
  );
  const selectedId = canReadChanges
    ? ((selection?.studentId === student.studentId ? selection.changeId : undefined) ??
      (linkedRequestId !== closedLink ? linkedRequestId : undefined))
    : undefined;
  const detail = useGetStudentRecordChangeQuery(selectedId ?? '', {
    skip: !selectedId,
    refetchOnMountOrArgChange: true,
  });
  const detailData = detail.currentData;
  const selected =
    canReadChanges &&
    selectedId &&
    !detail.isError &&
    detailData?.id === selectedId &&
    detailData.studentId === student.studentId
      ? detailData
      : undefined;
  const titleId = useId();
  const {
    diffs,
    isLoading: loadingLabels,
    isError: labelsError,
    retry: retryLabels,
  } = useProfileChangeDiff(selected, sources);
  const closeDetail = () => {
    if (decisionBusy) return;
    exit.closeAfterExit(() => {
      const opener = trigger.current;
      trigger.current = null;
      setSelection(null);
      if (linkedRequestId) {
        setClosedLink(linkedRequestId);
        onCloseLinkedRequest?.();
      }
      window.requestAnimationFrame(() => {
        if (opener?.isConnected && trigger.current === null) opener.focus();
      });
    });
  };
  const loadingHistory = isLoading || (isFetching && !changes.length && !isError);
  return (
    <>
      {canReadChanges &&
        sources
          .filter((source) => Boolean(source.submittedDetails?.length))
          .map((source) => (
            <StudentRecordSavedAnswers
              key={source.submissionId}
              title={`Original submission · ${source.applicationNumber} · Version ${source.formVersion}`}
              help={`Answers recorded on ${fDateTime(source.submittedAt)}.`}
              answers={source.submittedDetails!}
            />
          ))}
      {canReadChanges ? (
        <FormSectionCard
          icon={GlobalIcons.history}
          title="Audit History"
          descriptionTooltip="Student record changes from all academic years, newest first."
          titleTypographyProps={{ fontWeight: 600 }}
          actionFullWidthOnMobile
          action={
            <DatePicker
              label="Date"
              format={formatStr.split.date}
              views={['year', 'month', 'day']}
              openTo="day"
              slots={{ calendarHeader: DatePickerCalendarHeader }}
              slotProps={{
                textField: { size: 'small', sx: { width: { xs: 1, md: 220 } } },
                field: { clearable: true },
                openPickerButton: { 'aria-label': 'Choose date' },
              }}
              value={dateFilter}
              onChange={(date, context) => {
                if (!context.validationError && (context.source === 'field' || !date)) {
                  onDateFilterChange(date);
                }
              }}
              onAccept={(date, context) => {
                if (!context.validationError) onDateFilterChange(date);
              }}
            />
          }
          sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
          contentSx={{ flex: 1, minHeight: 0 }}
        >
          {isError ? (
            <StudentFeedback
              notificationKey="STU-0771"
              presentation="toast"
              severity="error"
              toastAction={
                onRetry ? (
                  <Button size="small" onClick={onRetry}>
                    Retry History
                  </Button>
                ) : undefined
              }
            >
              Record change history could not be loaded.
            </StudentFeedback>
          ) : loadingHistory || changes.length ? (
            <CustomizableTable
              tableId="student-record-audit-history"
              tableTitle="Student record audit history"
              variant="embedded"
              columns={columns}
              data={rows}
              getRowAction={(row) => ({
                label: `Open ${row.change}`,
                onClick: () => openChange(row.id, document.activeElement),
                disabled: isFetching,
              })}
              rowProps={() => ({
                onClick: (event) => {
                  const textSelection = window.getSelection();
                  if (
                    textSelection &&
                    !textSelection.isCollapsed &&
                    event.currentTarget.contains(textSelection.anchorNode)
                  ) {
                    event.preventDefault();
                  }
                },
              })}
              showToolbar={false}
              isPagination={false}
              serverSidePagination
              defaultRowsPerPage={4}
              isShowedDense={false}
              isLoading={loadingHistory}
              isRefreshing={isFetching && !loadingHistory}
              refreshIndicator="none"
              tableContainerProps={{ sx: { height: 1 } }}
              wrapperProps={{
                sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' },
                role: loadingHistory ? 'status' : undefined,
                'aria-label': loadingHistory ? 'Loading record changes' : undefined,
              }}
            />
          ) : (
            <EmptyContent
              title={dateFilter ? 'No record changes on this date' : 'No record changes yet'}
              description={
                dateFilter
                  ? 'Choose another date or clear the filter.'
                  : 'Profile edits and their recorded outcomes will appear here.'
              }
              action={
                dateFilter ? (
                  <Button size="small" onClick={() => onDateFilterChange(null)}>
                    Clear filter
                  </Button>
                ) : undefined
              }
              filled
              sx={{ flex: 1, minHeight: 0 }}
              slotProps={{ img: { maxWidth: 80 } }}
            />
          )}
          {!isLoading && !isError && totalCount > pageSize && onPageChange && (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              alignItems="center"
              justifyContent="space-between"
              sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}
            >
              <Typography variant="caption" color="text.secondary">
                {page * pageSize + 1}–{Math.min((page + 1) * pageSize, totalCount)} of {totalCount}{' '}
                entries
              </Typography>
              <Pagination
                count={Math.ceil(totalCount / pageSize)}
                page={page + 1}
                onChange={(_event, value) => onPageChange(value - 1)}
                size="small"
                disabled={isFetching}
                siblingCount={0}
              />
            </Stack>
          )}
        </FormSectionCard>
      ) : (
        <StudentFeedback notificationKey="STU-0773" presentation="inline" severity="info">
          Record change history is not available with your current access.
        </StudentFeedback>
      )}
      <Drawer
        anchor="right"
        open={Boolean(selectedId) && !exit.closing}
        onClose={closeDetail}
        onTransitionExited={exit.onExited}
        ModalProps={{ disableRestoreFocus: true }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': titleId,
            inert: exit.closing || undefined,
            sx: {
              width: { xs: 1, sm: 440 },
              maxWidth: 1,
              display: 'flex',
              flexDirection: 'column',
            },
          },
        }}
      >
        <Stack
          component="header"
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ p: 2, flexShrink: 0 }}
        >
          <Stack direction="row" alignItems="center" flexWrap="wrap" sx={{ flex: 1, minWidth: 0 }}>
            <Typography id={titleId} component="h2" variant="h6">
              Record Change History
            </Typography>
            <InfoTooltipIcon
              title="Review who requested this change, its status, and any visible reason and field changes."
              label="Record Change History information"
            />
          </Stack>
          <IconButton
            aria-label="Close record change history"
            onClick={closeDetail}
            disabled={exit.closing || decisionBusy}
            sx={{ width: 44, height: 44, flexShrink: 0 }}
          >
            <Iconify icon={GlobalIcons.cancel} width={20} />
          </IconButton>
        </Stack>
        <Divider />
        <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
          <Stack spacing={2} sx={{ p: 2 }}>
            {!selected && detail.isFetching && (
              <Skeleton height={160} aria-label="Loading record change details" />
            )}
            {detail.isError && (
              <StudentFeedback
                notificationKey="STU-0774"
                presentation="toast"
                severity="error"
                toastAction={
                  <Button size="small" onClick={() => detail.refetch()}>
                    Retry
                  </Button>
                }
              >
                This audit entry could not be loaded.
              </StudentFeedback>
            )}
            {!selected && !detail.isError && !detail.isFetching && detail.currentData && (
              <StudentFeedback notificationKey="STU-0775" presentation="inline" severity="info">
                This audit entry is not available for this student.
              </StudentFeedback>
            )}
            {selected && (
              <>
                <DetailSection
                  title={changeSectionLabel(selected)}
                  icon={selected.section === 'photo' ? GlobalIcons.image : GlobalIcons.history}
                  helpText="See who submitted the change and when it was applied."
                  action={
                    <Label color={changeStatusColor(selected.status)}>{selected.status}</Label>
                  }
                >
                  <DetailGrid desktopColumns={2} desktopMinWidth={300}>
                    <DetailField
                      label="Submitted by"
                      value={selected.requestedByName ?? 'Staff member'}
                      labelAppearance="standard"
                    />
                    <DetailField
                      label="Submitted on"
                      value={fDateTime(selected.creationTime, formatStr.split.dateTime)}
                      labelAppearance="standard"
                    />
                    <DetailField
                      label="Applied on"
                      value={
                        selected.appliedAt
                          ? fDateTime(selected.appliedAt, formatStr.split.dateTime)
                          : 'Not applied'
                      }
                      labelAppearance="standard"
                    />
                  </DetailGrid>
                </DetailSection>
                {selected.payloadMasked ? (
                  <StudentFeedback notificationKey="STU-0776" presentation="inline" severity="info">
                    These details are restricted by school policy.
                  </StudentFeedback>
                ) : (
                  <>
                    <DetailSection
                      title="Reason"
                      icon={GlobalIcons.notebook}
                      helpText="Shows the reason recorded when the change was submitted."
                    >
                      <Typography
                        variant="body2"
                        sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}
                      >
                        {selected.reason || 'No reason recorded'}
                      </Typography>
                    </DetailSection>
                    <DetailSection
                      title="Field Changes"
                      icon={GlobalIcons.edit}
                      helpText="Compare the previous and updated values for each changed field."
                    >
                      {loadingLabels && (
                        <Skeleton height={120} aria-label="Loading changed field labels" />
                      )}
                      {labelsError && (
                        <StudentFeedback
                          notificationKey="STU-0777"
                          presentation="toast"
                          severity="error"
                          toastAction={
                            <Button size="small" onClick={retryLabels}>
                              Retry Labels
                            </Button>
                          }
                        >
                          Changed field labels could not be loaded.
                        </StudentFeedback>
                      )}
                      {!loadingLabels &&
                        !labelsError &&
                        (diffs.length ? (
                          diffs.map((diff, index) => (
                            <Stack
                              key={diff.label + index}
                              spacing={1}
                              sx={
                                index > 0
                                  ? { pt: 1.5, borderTop: 1, borderColor: 'divider' }
                                  : undefined
                              }
                            >
                              <Typography variant="body2" sx={{ fontWeight: 'fontWeightSemiBold' }}>
                                {diff.label}
                              </Typography>
                              <DetailGrid desktopColumns={2} desktopMinWidth={300}>
                                <DetailField
                                  label="Before"
                                  value={diff.before}
                                  labelAppearance="standard"
                                />
                                <DetailField
                                  label="After"
                                  value={diff.after}
                                  labelAppearance="standard"
                                />
                              </DetailGrid>
                            </Stack>
                          ))
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            No changes recorded.
                          </Typography>
                        ))}
                    </DetailSection>
                  </>
                )}
                {selected.section === 'photo' &&
                  !selected.payloadMasked &&
                  selected.photoPreviewUrl && (
                    <DetailSection
                      title="Proposed Photo"
                      icon={GlobalIcons.image}
                      helpText="Review the submitted student photo before making a decision."
                    >
                      <RecordPhotoPreview
                        studentId={student.studentId}
                        uri={selected.photoPreviewUrl}
                      />
                    </DetailSection>
                  )}
                {selected.decisions.length > 0 && (
                  <DetailSection
                    title="Recorded Decisions"
                    icon={GlobalIcons.prerequisites}
                    helpText="See each reviewer’s decision and when it was recorded."
                  >
                    {selected.decisions.map((decision, index) => (
                      <Stack
                        key={decision.actorId + index}
                        spacing={0.5}
                        sx={
                          index > 0 ? { pt: 1.5, borderTop: 1, borderColor: 'divider' } : undefined
                        }
                      >
                        <Typography variant="body2">{decision.decision}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {decision.actorName ?? 'Reviewer'} ·{' '}
                          {fDateTime(decision.creationTime, formatStr.split.dateTime)}
                        </Typography>
                        {!selected.payloadMasked && (
                          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                            {decision.reason || 'No reason recorded'}
                          </Typography>
                        )}
                      </Stack>
                    ))}
                  </DetailSection>
                )}
                {(selected.canApprove || selected.canCancel) && (
                  <StudentRecordDecisionActions
                    key={selected.id}
                    change={selected}
                    refresh={() => detail.refetch()}
                    disabled={detail.isFetching}
                    reviewReady={
                      selected.section !== 'custom-details' ||
                      (canReviewCustomDetails && !loadingLabels && !labelsError && diffs.length > 0)
                    }
                    onBusyChange={setDecisionBusy}
                  />
                )}
              </>
            )}
          </Stack>
        </Scrollbar>
      </Drawer>
    </>
  );
}
