'use client';

import type { RootState } from 'src/redux/store';
import type { AdmissionInquiry } from 'src/redux/student/admissions/admission-inquiries-api';
import type { InquiryFollowUpNote } from 'src/redux/student/admissions/admission-inquiry-management-api';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useRef, useState, useEffect } from 'react';
import { fDate, fTime } from 'src/utils/format-time';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { EmptyContent } from 'src/components/empty-content';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Scrollbar } from 'src/components/scrollbar';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { STUDENT_EMPTY_STATE_SRC } from 'src/assets/illustrations/student-character-asset';
import { useGetAdmissionInquiryQuery } from 'src/redux/student/admissions/admission-inquiries-api';
import {
  useGetAdmissionInquiryManagementQuery,
  useRecordAdmissionInquiryFollowUpNoteMutation,
} from 'src/redux/student/admissions/admission-inquiry-management-api';
import {
  Box,
  Menu,
  Stack,
  Paper,
  Button,
  Avatar,
  MenuItem,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';

import { getAdmissionInquiryAccess } from '../inquiry-access';
import { ADMISSION_DATE_FORMAT } from '../admission-date-formats';
import { useAdmissionDraftGuard } from '../use-admission-draft-guard';
import {
  inquiryStatusColor,
  inquiryStatusLabel,
  INQUIRY_STATUS_OPTIONS,
  normalizeInquiryStatus,
} from './admission-inquiry-list-options';
import {
  inquiryReminderAt,
  inquiryFollowUpSchema,
  type InquiryFollowUpValues,
  INQUIRY_FOLLOW_UP_TEMPLATES,
  INQUIRY_FOLLOW_UP_NOTE_LIMIT,
  inquiryFollowUpReadOnlyReason,
} from './inquiry-follow-up-model';

export function InquiryFollowUpDialog({
  inquiry,
  onClose,
  onStatusChanged,
}: {
  inquiry: AdmissionInquiry | null;
  onClose: () => void;
  onStatusChanged?: (inquiryId: string, status: InquiryFollowUpValues['status']) => void;
}) {
  return inquiry ? (
    <InquiryFollowUpContent
      key={inquiry.id}
      inquiry={inquiry}
      onClose={onClose}
      onStatusChanged={onStatusChanged}
    />
  ) : null;
}

function InquiryFollowUpContent({
  inquiry,
  onClose,
  onStatusChanged,
}: {
  inquiry: AdmissionInquiry;
  onClose: () => void;
  onStatusChanged?: (inquiryId: string, status: InquiryFollowUpValues['status']) => void;
}) {
  const [templateAnchor, setTemplateAnchor] = useState<HTMLButtonElement | null>(null);
  const [openedAt] = useState(() => Date.now());
  const management = useGetAdmissionInquiryManagementQuery(inquiry.id, {
    refetchOnMountOrArgChange: true,
  });
  const managementReady = Boolean(
    management.currentData &&
    !management.isFetching &&
    !management.isError &&
    management.fulfilledTimeStamp &&
    management.fulfilledTimeStamp >= openedAt
  );
  // Management can initialize a legacy row and rotate the inquiry stamp.
  const detail = useGetAdmissionInquiryQuery(inquiry.id, {
    skip: !managementReady,
    refetchOnMountOrArgChange: true,
  });
  const [record, recording] = useRecordAdmissionInquiryFollowUpNoteMutation();
  const savingRef = useRef(false);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const currentUserId = useSelector(
    (state: RootState) => state.auth.user?.sub as string | undefined
  );
  const { canManage } = getAdmissionInquiryAccess(permissions);
  const initialized = useBoolean();
  const [requestError, setRequestError] = useState('');
  const current = detail.currentData;
  const state = management.currentData;
  const fetching = detail.isFetching || management.isFetching;
  const freshForOpening = Boolean(
    managementReady &&
    detail.fulfilledTimeStamp &&
    management.fulfilledTimeStamp &&
    detail.fulfilledTimeStamp >= management.fulfilledTimeStamp
  );
  const queryError = Boolean(
    detail.isError ||
    management.isError ||
    (freshForOpening &&
      !fetching &&
      current &&
      state &&
      (!current.concurrencyStamp?.trim() || !state.concurrencyStamp?.trim()))
  );
  const ready = Boolean(current && state && freshForOpening && !fetching && !queryError);
  const readOnlyReason =
    current && state
      ? inquiryFollowUpReadOnlyReason(current, state, canManage, currentUserId)
      : null;

  const formik = useFormik<InquiryFollowUpValues>({
    initialValues: { note: '', reminderDate: null, status: 0 },
    validationSchema: inquiryFollowUpSchema,
    onSubmit: async (values, helpers) => {
      if (
        !ready ||
        !initialized.value ||
        !current ||
        !state ||
        readOnlyReason ||
        recording.isLoading ||
        savingRef.current
      )
        return;
      savingRef.current = true;
      setRequestError('');
      try {
        const updated = await record({
          inquiryId: current.id,
          concurrencyStamp: state.concurrencyStamp,
          inquiryConcurrencyStamp: current.concurrencyStamp,
          note: values.note.trim(),
          status: values.status,
          reminderAt: inquiryReminderAt(values),
        }).unwrap();
        helpers.resetForm();
        const savedStatus = updated.status ?? values.status;
        if (normalizeInquiryStatus(current.status) !== savedStatus) {
          onStatusChanged?.(current.id, savedStatus);
        }
        shikshaMitraToast.success({ message: 'Follow-up saved.' });
        onClose();
      } catch (error) {
        const problem = parseApiProblemDetail(error);
        const conflict = problem.errorCode?.includes('ConcurrencyConflict');
        const generic = /^(one or more|something went wrong|typeerror:|failed to fetch)/i.test(
          problem.detail
        );
        const message = conflict
          ? 'This inquiry changed. Reload its details and submit your note again.'
          : !problem.detail || generic
            ? 'Unable to save the follow-up. Your draft is preserved; try again.'
            : problem.detail;
        setRequestError(message);
        shikshaMitraToast.error({ message });
      } finally {
        savingRef.current = false;
      }
    },
  });

  useEffect(() => {
    // Cached results can be rendered before the mount refetch starts.
    if (initialized.value || !ready || !freshForOpening || !current) return;
    const status = normalizeInquiryStatus(current.status);
    const reminderAt =
      state?.nextReminderAt ??
      state?.followUps
        ?.filter((followUp) => followUp.status === 0)
        .sort((a, b) => dayjs(a.scheduledAt).valueOf() - dayjs(b.scheduledAt).valueOf())[0]
        ?.scheduledAt ??
      current.nextFollowUpAt;
    const reminder = reminderAt ? dayjs(reminderAt) : null;
    formik.resetForm({
      values: {
        note: '',
        status,
        reminderDate:
          status !== 6 && reminder?.isValid() && reminder.isAfter(dayjs(), 'day') ? reminder : null,
      },
    });
    initialized.onTrue();
  }, [current, formik, freshForOpening, initialized, ready, state]);

  const saving = recording.isLoading || formik.isSubmitting;
  const loading = !queryError && (fetching || !initialized.value);
  const busy = saving || loading;
  const locked = saving || !ready || !initialized.value || Boolean(readOnlyReason);
  const templateDrafts = INQUIRY_FOLLOW_UP_TEMPLATES.map((template) => ({
    ...template,
    draft: [formik.values.note.trimEnd(), template.note].filter(Boolean).join('\n\n'),
  }));
  const templatesFit = templateDrafts.some(
    ({ draft }) => draft.length <= INQUIRY_FOLLOW_UP_NOTE_LIMIT
  );
  const guard = useAdmissionDraftGuard({
    dirty: formik.dirty,
    busy,
    reset: formik.resetForm,
  });
  const close = () => guard.requestNavigation(onClose);
  const reload = () => {
    // Skipping/resubscribing the detail query refetches it after management succeeds.
    management.refetch();
  };
  const notes = [...(state?.notes ?? [])].sort(
    (a, b) => dayjs(b.occurredAt).valueOf() - dayjs(a.occurredAt).valueOf()
  );
  const noteError = Boolean((formik.touched.note || formik.submitCount) && formik.errors.note);
  const dateError = Boolean(
    (formik.touched.reminderDate || formik.submitCount) && formik.errors.reminderDate
  );

  return (
    <>
      <CustomDialog
        open
        title="Follow-Up"
        titleInfo="Review contact history and record a note, reminder and follow-up status for this inquiry."
        titleInfoPlacement="right"
        maxWidth="sm"
        hasForm={false}
        handleClose={close}
        disableClose={busy}
        guardUnsavedChanges={false}
        hasUnsavedChanges={formik.dirty}
      >
        <Box component="form" noValidate onSubmit={formik.handleSubmit}>
          <FormBusyRegion
            busy={busy}
            label={saving ? 'Saving Follow-Up' : 'Loading Follow-Up'}
            showLabel={false}
            fillContent
            flattenFieldset
          >
            <DialogScrollContent aria-label="Follow-Up Content">
              <Stack spacing={1}>
                <FormSectionCard
                  title="Follow-Up History"
                  icon={GlobalIcons.history}
                  descriptionTooltip="Saved notes appear newest first, with their recorded author, status and reminder."
                  contentSpacing={1}
                >
                  <Stack spacing={1.5}>
                    {queryError && (
                      <StudentFeedback
                        notificationKey="STU-0406"
                        presentation="toast"
                        severity="error"
                        toastAction={
                          <Button size="small" color="inherit" onClick={reload}>
                            Retry
                          </Button>
                        }
                      >
                        Follow-up notes could not be loaded.
                      </StudentFeedback>
                    )}
                    {readOnlyReason && (
                      <StudentFeedback
                        notificationKey="STU-0407"
                        presentation="persistent"
                        severity="info"
                      >
                        {readOnlyReason}
                      </StudentFeedback>
                    )}
                    {!queryError && initialized.value && !notes.length && !fetching && (
                      <EmptyContent
                        title="No follow-up notes yet."
                        imgUrl={STUDENT_EMPTY_STATE_SRC}
                        slotProps={{ img: { maxWidth: 112 }, title: { fontWeight: 500 } }}
                        sx={{ height: 'auto', px: 0, py: 2 }}
                      />
                    )}
                    {!queryError && initialized.value && notes.length > 0 && (
                      <Scrollbar
                        role="region"
                        aria-label="Follow-Up History Notes"
                        tabIndex={0}
                        sx={{
                          maxHeight: 'min(390px, 42dvh)',
                          flexGrow: 0,
                          pr: 1,
                        }}
                      >
                        <Stack spacing={1.5}>
                          {notes.map((note) => (
                            <FollowUpNoteCard key={note.id} note={note} />
                          ))}
                        </Stack>
                      </Scrollbar>
                    )}
                  </Stack>
                </FormSectionCard>
                <FormSectionCard
                  title="Follow-Up Details"
                  icon={GlobalIcons.admissionDetails}
                  descriptionTooltip="Add a note and choose the inquiry status. Pending or Interested requires a future reminder; Not interested clears it."
                  contentSpacing={1}
                  actionFullWidthOnMobile
                  action={
                    !readOnlyReason && (
                      <>
                        <Button
                          type="button"
                          size="small"
                          variant="outlined"
                          color="inherit"
                          startIcon={<Iconify icon={GlobalIcons.edit} />}
                          disabled={locked || !templatesFit}
                          aria-haspopup="menu"
                          aria-expanded={Boolean(templateAnchor) && !locked}
                          onClick={(event) => setTemplateAnchor(event.currentTarget)}
                        >
                          Quick templates
                        </Button>
                        <Menu
                          anchorEl={templateAnchor}
                          open={Boolean(templateAnchor) && !locked}
                          onClose={() => setTemplateAnchor(null)}
                          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                          slotProps={{ list: { 'aria-label': 'Quick templates' } }}
                        >
                          {templateDrafts.map(({ status, label, draft }) => (
                            <MenuItem
                              key={status}
                              disabled={draft.length > INQUIRY_FOLLOW_UP_NOTE_LIMIT}
                              onClick={() => {
                                if (locked) return;
                                setTemplateAnchor(null);
                                formik.setValues((values) => ({
                                  ...values,
                                  note: draft,
                                  status,
                                  reminderDate: status === 6 ? null : values.reminderDate,
                                }));
                              }}
                            >
                              {label}
                            </MenuItem>
                          ))}
                        </Menu>
                      </>
                    )
                  }
                >
                  <Stack spacing={1.5}>
                    {requestError && (
                      <StudentFeedback
                        notificationKey="STU-0408"
                        presentation="inline"
                        severity="error"
                        action={
                          <Button
                            size="small"
                            color="inherit"
                            onClick={reload}
                            disabled={saving || fetching}
                          >
                            Reload
                          </Button>
                        }
                      >
                        {requestError}
                      </StudentFeedback>
                    )}
                    <ShakingTextField error={noteError}>
                      <TextField
                        required
                        fullWidth
                        multiline
                        minRows={2}
                        maxRows={4}
                        size="small"
                        label="Notes"
                        name="note"
                        disabled={locked}
                        value={formik.values.note}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={noteError}
                        helperText={
                          <Box
                            component="span"
                            sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
                          >
                            <span>{noteError ? formik.errors.note : ''}</span>
                            <span>
                              {formik.values.note.length}/{INQUIRY_FOLLOW_UP_NOTE_LIMIT}
                            </span>
                          </Box>
                        }
                        slotProps={{ htmlInput: { maxLength: INQUIRY_FOLLOW_UP_NOTE_LIMIT } }}
                      />
                    </ShakingTextField>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) minmax(0, 1fr)' },
                        gap: 1.5,
                      }}
                    >
                      <ShakingTextField error={dateError}>
                        <DatePicker
                          label="Next reminder date"
                          format={ADMISSION_DATE_FORMAT}
                          value={formik.values.reminderDate}
                          minDate={dayjs().add(1, 'day').startOf('day')}
                          disabled={locked || formik.values.status === 6}
                          onChange={(value) => formik.setFieldValue('reminderDate', value)}
                          slotProps={{
                            textField: {
                              name: 'reminderDate',
                              size: 'small',
                              fullWidth: true,
                              required: formik.values.status !== 6,
                              onBlur: () => formik.setFieldTouched('reminderDate', true),
                              error: dateError,
                              helperText: dateError
                                ? String(formik.errors.reminderDate)
                                : undefined,
                            },
                          }}
                        />
                      </ShakingTextField>
                      <CustomSelect
                        required
                        fullWidth
                        size="small"
                        label="Status"
                        name="status"
                        value={formik.values.status}
                        options={INQUIRY_STATUS_OPTIONS}
                        disabled={locked}
                        onChange={(value) => {
                          const status = Number(value) as InquiryFollowUpValues['status'];
                          formik.setValues((values) => ({
                            ...values,
                            status,
                            reminderDate: status === 6 ? null : values.reminderDate,
                          }));
                        }}
                        onBlur={formik.handleBlur}
                        error={Boolean(formik.touched.status && formik.errors.status)}
                        helperText={formik.touched.status ? formik.errors.status : undefined}
                      />
                    </Box>
                  </Stack>
                </FormSectionCard>
              </Stack>
            </DialogScrollContent>
            <DialogActions sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={busy}
                onClick={close}
                startIcon={<Iconify icon={GlobalIcons.cancel} />}
              >
                Cancel
              </Button>
              <Button
                size="small"
                variant="contained"
                type="submit"
                disabled={locked}
                startIcon={<Iconify icon={GlobalIcons.submit} />}
              >
                Submit
              </Button>
            </DialogActions>
          </FormBusyRegion>
        </Box>
      </CustomDialog>
      {guard.confirmation}
    </>
  );
}

function FollowUpNoteCard({ note }: { note: InquiryFollowUpNote }) {
  const name = note.authorName?.trim() || 'Author not recorded';
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  const statusColor = note.status === null ? 'default' : inquiryStatusColor(note.status);
  return (
    <Stack
      component="article"
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.25}
      alignItems="flex-start"
    >
      <Stack
        direction={{ xs: 'row', sm: 'column' }}
        spacing={{ xs: 0.75, sm: 0.25 }}
        sx={{ flexShrink: 0, width: { sm: 88 }, pt: { sm: 1 } }}
      >
        <Typography variant="caption" color="text.secondary">
          {fDate(note.occurredAt, ADMISSION_DATE_FORMAT)}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {fTime(note.occurredAt)}
        </Typography>
      </Stack>
      <Box
        aria-hidden
        sx={{
          display: { xs: 'none', sm: 'block' },
          width: 10,
          height: 10,
          mt: 1.5,
          flexShrink: 0,
          borderRadius: '50%',
          bgcolor: statusColor === 'default' ? 'text.disabled' : `${statusColor}.main`,
        }}
      />
      <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, flex: 1, minWidth: 0, width: 1 }}>
        <Stack spacing={1.25}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Label color={statusColor}>
              {note.status === null ? 'Note' : inquiryStatusLabel(note.status)}
            </Label>
          </Stack>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {note.note}
          </Typography>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
            spacing={1}
          >
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Avatar
                sx={{
                  width: 26,
                  height: 26,
                  fontSize: 11,
                  bgcolor: 'action.selected',
                  color: 'text.secondary',
                }}
              >
                {initials}
              </Avatar>
              <Typography variant="caption" color="text.secondary">
                {name}
              </Typography>
            </Stack>
            {note.reminderAt && (
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Iconify icon={GlobalIcons.calendar} width={14} color="text.secondary" />
                <Typography variant="caption" color="text.secondary">
                  Remind Date: {fDate(note.reminderAt, ADMISSION_DATE_FORMAT)}
                </Typography>
              </Stack>
            )}
          </Stack>
        </Stack>
      </Paper>
    </Stack>
  );
}
