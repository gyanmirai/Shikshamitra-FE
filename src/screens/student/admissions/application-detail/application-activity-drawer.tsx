'use client';

import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { AdmissionApplication } from 'src/redux/student/admissions/admission-applications-api';

import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { useTabs } from 'src/hooks/use-tabs';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { fDateTime, fTimestamp } from 'src/utils/format-time';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { useId, useRef, useState, useEffect, useCallback } from 'react';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { useStudentDrawerExit } from 'src/screens/student/components/use-student-drawer-exit';
import { useGetAdmissionApplicant360Query } from 'src/redux/student/admissions/admission-applicants-api';
import {
  Box,
  Tab,
  Stack,
  Button,
  Drawer,
  Divider,
  Skeleton,
  Typography,
  IconButton,
  LinearProgress,
} from '@mui/material';

import AdmissionApplicantNotes from '../admission-applicant-notes';
import { useApplicationFollowUps } from './use-application-follow-ups';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { FollowUpCard } from '../inquiry-management/inquiry-follow-ups';
import { useFollowUpScheduler } from '../inquiry-management/use-follow-up-scheduler';
import { ADMISSION_APPLICATION_PERMISSIONS } from '../admission-application-permissions';
import { InquiryFollowUpScheduler } from '../inquiry-management/inquiry-follow-up-scheduler';

import type { ApplicantNote } from '../admission-applicant-notes';

type Props = {
  open: boolean;
  application: AdmissionApplication;
  onClose: () => void;
  onBusyChange?: (busy: boolean) => void;
};

const ACTIVITY_TABS = [
  { value: 'notes', label: 'Notes' },
  { value: 'follow-ups', label: 'Follow-Ups' },
] as const;

const activityTimestamp = (date: string) => Number(fTimestamp(date)) || 0;

function ActivityLoading({ label }: { label: string }) {
  return (
    <Stack role="status" aria-label={label} spacing={1}>
      <Skeleton width="80%" />
      <Skeleton width="40%" />
    </Stack>
  );
}

/** Mount queries and drafts only for an open drawer; closing discards only after the shared guard. */
export function ApplicationActivityDrawer({ open, ...props }: Props) {
  return open ? <ApplicationActivityContent key={props.application.id} {...props} /> : null;
}

function ApplicationActivityContent({ application, onClose, onBusyChange }: Omit<Props, 'open'>) {
  const { closing, closeAfterExit, onExited } = useStudentDrawerExit();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canViewNotes =
    Boolean(application.applicantId) &&
    hasGrantedPermission(permissions, 'Students.Admissions.Applicants.View');
  const canEditNotes =
    canViewNotes && hasGrantedPermission(permissions, 'Students.Admissions.Applicants.Add');
  const canViewFollowUps =
    Boolean(application.inquiryId) &&
    hasGrantedPermission(permissions, ADMISSION_APPLICATION_PERMISSIONS.view);
  const notesQuery = useGetAdmissionApplicant360Query(application.applicantId ?? '', {
    skip: !canViewNotes,
  });
  const followUps = useApplicationFollowUps(application.id, !canViewFollowUps);
  const tabs = useTabs(!canViewNotes && canViewFollowUps ? 'follow-ups' : 'notes');
  const activityScroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (activityScroll.current) activityScroll.current.scrollTop = 0;
  }, [tabs.value]);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [schedulerOpen, setSchedulerOpen] = useState(false);
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteDirty, setNoteDirty] = useState(false);
  const [finishing, setFinishing] = useState<Record<string, boolean>>({});
  const [finishDrafts, setFinishDrafts] = useState<Record<string, boolean>>({});
  const updateFinishBusy = useCallback((id: string, value: boolean) => {
    setFinishing((previous) => (previous[id] === value ? previous : { ...previous, [id]: value }));
  }, []);
  const updateFinishDirty = useCallback((id: string, value: boolean) => {
    setFinishDrafts((previous) =>
      previous[id] === value ? previous : { ...previous, [id]: value }
    );
  }, []);
  const canSchedule =
    canViewFollowUps && !followUps.query.isError && Boolean(followUps.value?.canManageFollowUps);
  const showScheduler = canSchedule && schedulerOpen;
  const loading =
    (canViewNotes && notesQuery.isFetching) || (canViewFollowUps && followUps.query.isFetching);
  const mutationBusy = noteBusy || followUps.saving || Object.values(finishing).some(Boolean);
  const scheduler = useFollowUpScheduler({
    actions: followUps.actions,
    blocked: !canSchedule || loading || mutationBusy,
    onScheduled: () => setSchedulerOpen(false),
  });
  const writeBusy = mutationBusy || scheduler.scheduling;
  const busy = loading || writeBusy;
  const dirty = noteDirty || scheduler.dirty || Object.values(finishDrafts).some(Boolean);
  const router = useRouter();
  const guard = useUnsavedNavigation(dirty, {
    guardContextChanges: true,
    push: router.push,
    blockNavigation: writeBusy,
    title: 'Discard Unsaved Activity?',
    description: 'Your unsaved note or follow-up changes will be discarded.',
  });
  const close = () => guard.requestNavigation(() => closeAfterExit(onClose));
  const titleId = useId();
  const tabId = (value: string) => `${titleId}-${value}-tab`;
  const panelId = (value: string) => `${titleId}-${value}-panel`;
  useEffect(() => {
    onBusyChange?.(writeBusy);
  }, [writeBusy, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  const notes = [...(notesQuery.currentData?.notes ?? [])].sort(
    (a, b) => activityTimestamp(b.creationTime) - activityTimestamp(a.creationTime)
  );
  const items = followUps.value?.followUps ?? [];
  const scheduled = items
    .filter((item) => item.status === 0)
    .sort((a, b) => activityTimestamp(a.scheduledAt) - activityTimestamp(b.scheduledAt));
  const finished = items
    .filter((item) => item.status !== 0)
    .sort(
      (a, b) =>
        activityTimestamp(b.completedAt || b.scheduledAt) -
        activityTimestamp(a.completedAt || a.scheduledAt)
    );
  const renderNotes = (onEdit: (note: ApplicantNote) => void) =>
    notes.length ? (
      <Stack spacing={1.5} divider={<Divider />}>
        {notes.map((note) => (
          <Stack
            key={note.id}
            direction="row"
            alignItems="flex-start"
            justifyContent="space-between"
            spacing={1}
          >
            <Stack spacing={0.5} sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {note.text}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {fDateTime(note.creationTime, ADMISSION_DATE_TIME_FORMAT)}
                {note.lastEditedAt
                  ? ` · edited ${fDateTime(note.lastEditedAt, ADMISSION_DATE_TIME_FORMAT)}`
                  : ''}
              </Typography>
            </Stack>
            {canEditNotes && (
              <CustomTooltip title="Edit note">
                <Box component="span" sx={{ display: 'inline-flex', flexShrink: 0 }}>
                  <IconButton
                    size="small"
                    aria-label="Edit note"
                    disabled={busy || noteDirty || notesQuery.isError}
                    onClick={() => onEdit(note)}
                  >
                    <Iconify icon={GlobalIcons.edit} width={18} aria-hidden />
                  </IconButton>
                </Box>
              </CustomTooltip>
            )}
          </Stack>
        ))}
      </Stack>
    ) : notesQuery.isFetching ? (
      <ActivityLoading label="Loading Notes" />
    ) : (
      !notesQuery.isError && (
        <EmptyContent
          filled
          title="No Notes Yet"
          sx={{ py: 1.5 }}
          slotProps={{ img: { maxWidth: 48 } }}
        />
      )
    );
  const recentNotesSection = (children: ReactNode) => (
    <FormSectionCard
      title="Recent Notes"
      icon="mdi:note-text-outline"
      descriptionTooltip="Internal notes for staff working on this application."
      action={
        canEditNotes &&
        notesQuery.currentData &&
        !noteEditorOpen && (
          <Button
            size="small"
            variant="contained"
            disabled={busy || notesQuery.isError}
            onClick={() => setNoteEditorOpen(true)}
            startIcon={<Iconify icon="mdi:note-plus-outline" />}
          >
            Add Note
          </Button>
        )
      }
    >
      {notesQuery.isFetching && notes.length > 0 && (
        <LinearProgress aria-label="Refreshing Notes" sx={{ mb: 1.5 }} />
      )}
      {children}
    </FormSectionCard>
  );
  return (
    <>
      <Drawer
        anchor="right"
        open={!closing}
        onClose={close}
        onTransitionExited={onExited}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': titleId,
            inert: closing || undefined,
            sx: {
              width: { xs: '100%', sm: 560 },
              maxWidth: '100%',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            },
          },
        }}
      >
        <Stack direction="row" alignItems="center" sx={{ px: 2, py: 1, flexShrink: 0 }}>
          <Typography id={titleId} variant="h6">
            Notes &amp; Follow-Ups
          </Typography>
          <InfoTooltipIcon
            title="Save notes for your team and schedule the next contact with the family."
            label="About Notes and Follow-Ups"
          />
          <IconButton
            disabled={writeBusy}
            aria-label="Close Notes & Follow-Ups"
            onClick={close}
            sx={{ ml: 'auto' }}
          >
            <Iconify icon={GlobalIcons.cancel} />
          </IconButton>
        </Stack>
        <CustomTabs
          value={tabs.value}
          onChange={tabs.onChange}
          aria-label="Notes and follow-ups"
          density="compact"
          guardUnsavedChanges={false}
          slotProps={{ scroller: { px: 0 } }}
          sx={{ mx: 2, bgcolor: 'transparent' }}
        >
          {ACTIVITY_TABS.map(({ value, label }) => (
            <Tab
              key={value}
              value={value}
              label={label}
              id={tabId(value)}
              aria-controls={panelId(value)}
              disabled={writeBusy}
            />
          ))}
        </CustomTabs>
        <Divider />
        <Scrollbar ref={activityScroll} sx={{ flex: '1 1 auto', minHeight: 0 }}>
          <Stack spacing={2} useFlexGap sx={{ p: 2 }}>
            {canViewNotes && notesQuery.isError && (
              <StudentFeedback
                notificationKey="STU-0167"
                presentation="toast"
                severity="error"
                toastAction={
                  <Button size="small" disabled={busy} onClick={notesQuery.refetch}>
                    Retry Notes
                  </Button>
                }
              >
                Applicant notes could not be loaded. Try again.
              </StudentFeedback>
            )}
            {canViewFollowUps && followUps.query.isError && (
              <StudentFeedback
                notificationKey="STU-0168"
                presentation="toast"
                severity="error"
                toastAction={
                  !followUps.sourceUnavailable && (
                    <Button size="small" disabled={busy} onClick={followUps.query.refetch}>
                      Retry Follow-Ups
                    </Button>
                  )
                }
              >
                {followUps.problem?.detail && followUps.problem.detail !== 'Something went wrong'
                  ? followUps.problem.detail
                  : 'Unable to Load Application Follow-ups.'}
              </StudentFeedback>
            )}
            {/* Keep both drafts mounted when switching tabs. The drawer owns the leave guard. */}
            <Box
              hidden={tabs.value !== 'notes'}
              role="tabpanel"
              id={panelId('notes')}
              aria-labelledby={tabId('notes')}
              tabIndex={0}
            >
              {!canViewNotes &&
                recentNotesSection(
                  <StudentFeedback notificationKey="STU-0169" presentation="inline" severity="info">
                    You need applicant view access to see notes.
                  </StudentFeedback>
                )}
              {canViewNotes &&
                !notesQuery.currentData &&
                recentNotesSection(
                  notesQuery.isFetching && <ActivityLoading label="Loading Notes" />
                )}
              {canViewNotes && notesQuery.currentData && (
                <AdmissionApplicantNotes
                  applicantId={application.applicantId!}
                  notes={notes}
                  embedded
                  compact
                  readOnly={!canEditNotes}
                  disabled={busy || notesQuery.isError}
                  showEditor={noteEditorOpen}
                  onBusyChange={setNoteBusy}
                  onDirtyChange={setNoteDirty}
                  onEditStart={() => setNoteEditorOpen(true)}
                  onEditorClose={() => setNoteEditorOpen(false)}
                  renderSections={({ editor, editing, onEdit }) => (
                    <Stack spacing={2}>
                      {editor && (
                        <FormSectionCard
                          title={editing ? 'Edit Note' : 'New Note'}
                          icon={editing ? GlobalIcons.edit : 'mdi:note-plus-outline'}
                        >
                          {editor}
                        </FormSectionCard>
                      )}
                      {(!editor || notes.length > 0) && recentNotesSection(renderNotes(onEdit))}
                    </Stack>
                  )}
                />
              )}
            </Box>
            <Box
              hidden={tabs.value !== 'follow-ups'}
              role="tabpanel"
              id={panelId('follow-ups')}
              aria-labelledby={tabId('follow-ups')}
              tabIndex={0}
            >
              <Stack spacing={2}>
                {showScheduler && (
                  <FormSectionCard title="Schedule Follow-Up" icon="mdi:calendar-plus-outline">
                    <InquiryFollowUpScheduler
                      embedded
                      scheduledAt={scheduler.scheduledAt}
                      purpose={scheduler.purpose}
                      disabled={busy}
                      scheduling={scheduler.scheduling}
                      dateError={scheduler.dateError}
                      onDateChange={scheduler.setScheduledAt}
                      onDateError={scheduler.setDateError}
                      onPurposeChange={scheduler.setPurpose}
                      onSchedule={scheduler.schedule}
                      onClose={() => {
                        scheduler.reset();
                        setSchedulerOpen(false);
                      }}
                    />
                  </FormSectionCard>
                )}
                <FormSectionCard
                  title="Scheduled"
                  icon="mdi:calendar-clock-outline"
                  descriptionTooltip="Upcoming calls and tasks, with the next one listed first."
                  actionFullWidthOnMobile
                  sx={showScheduler && !scheduled.length ? { display: 'none' } : undefined}
                  action={
                    canSchedule &&
                    !schedulerOpen && (
                      <Button
                        size="small"
                        variant="contained"
                        disabled={busy}
                        onClick={() => setSchedulerOpen(true)}
                        startIcon={<Iconify icon="mdi:calendar-plus-outline" />}
                        sx={{ display: 'flex', ml: 'auto' }}
                      >
                        Schedule Follow-Up
                      </Button>
                    )
                  }
                >
                  {!canViewFollowUps && (
                    <StudentFeedback
                      notificationKey="STU-0170"
                      presentation="inline"
                      severity="info"
                    >
                      {application.inquiryId
                        ? 'You need application view access to see follow-ups.'
                        : 'This application has no linked inquiry, so follow-ups are unavailable.'}
                    </StudentFeedback>
                  )}
                  {canViewFollowUps && !followUps.value && followUps.query.isFetching && (
                    <ActivityLoading label="Loading Follow-Ups" />
                  )}
                  {canViewFollowUps && scheduled.length > 0 && (
                    <Stack spacing={1.5} divider={<Divider />}>
                      {scheduled.map((item) => (
                        <FollowUpCard
                          key={item.id}
                          compact
                          showFinishActionsFirst
                          item={item}
                          readOnly={!canSchedule}
                          busy={busy}
                          actions={followUps.actions}
                          onBusyChange={updateFinishBusy}
                          onDirtyChange={updateFinishDirty}
                        />
                      ))}
                    </Stack>
                  )}
                  {canViewFollowUps &&
                    followUps.value &&
                    !followUps.query.isError &&
                    !scheduled.length && (
                      <EmptyContent
                        filled
                        title="No Scheduled Follow-Ups"
                        sx={{ py: 1.5 }}
                        slotProps={{ img: { maxWidth: 48 } }}
                      />
                    )}
                </FormSectionCard>
                {canViewFollowUps && finished.length > 0 && (
                  <FormSectionCard
                    title="Follow-Up History"
                    icon="mdi:history"
                    descriptionTooltip="Completed and cancelled follow-ups."
                    collapsible
                    defaultExpanded={false}
                  >
                    <Stack spacing={1.5} divider={<Divider />}>
                      {finished.map((item) => (
                        <FollowUpCard
                          key={item.id}
                          compact
                          item={item}
                          readOnly
                          busy={busy}
                          actions={followUps.actions}
                        />
                      ))}
                    </Stack>
                  </FormSectionCard>
                )}
              </Stack>
            </Box>
          </Stack>
        </Scrollbar>
      </Drawer>
      {guard.confirmation}
    </>
  );
}
