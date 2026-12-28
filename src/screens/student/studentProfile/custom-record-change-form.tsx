import type { RootState } from 'src/redux/store';
import type { RecordSnapshot } from 'src/redux/student/records/student-record-changes-api';
import type {
  CustomRecordPayload,
  StudentRecordDetails,
} from 'src/redux/student/records/student-record-details-api';

import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Grid, Stack, Button, TextField, Typography } from '@mui/material';
import { useUpdateStudentRecordFormMutation } from 'src/redux/student/records/student-record-details-api';
import { useCreateStudentRecordChangeMutation } from 'src/redux/student/records/student-record-changes-api';
import { isRetainedRegistrationRuleVisible as isAdmissionRuleVisible } from 'src/screens/student/admissions/admission-visibility-rules';

import { StudentCustomRuntimeField } from './student-custom-runtime-field';
import { StudentRegistrationFormFields } from './student-registration-form-fields';
import { dependentAdmissionFieldValues } from '../admissions/admission-field-dependencies';
import {
  profileRuleValues,
  decodeProfileValue,
  serializeProfileField,
  typedRepeatableValues,
  profileSectionRowValues,
  updateTypedRepeatableValue,
  removeTypedRepeatableValue,
  visibleRegistrationSections,
  customProfileValidationErrors,
} from './student-record-profile-model';

const fieldKey = (instance: string, code: string) => `${instance}::${code}`;

export function CustomRecordChangeForm({
  studentId,
  snapshot: loadedSnapshot,
  details: loadedDetails,
  correctsChangeId,
  onSubmitted,
  onDirtyChange,
  onBusyChange,
  onReady,
  formId,
  hideSubmit = false,
  onCanSubmitChange,
  direct = false,
  initialSections,
  pendingSourceId,
  onStepChange,
  onDiscard,
}: {
  studentId: string;
  snapshot: RecordSnapshot;
  details: StudentRecordDetails;
  correctsChangeId?: string;
  onSubmitted: (id: string) => void | Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  onReady?: () => void;
  formId?: string;
  hideSubmit?: boolean;
  onCanSubmitChange?: (canSubmit: boolean) => void;
  direct?: boolean;
  initialSections?: Readonly<Record<string, string>>;
  pendingSourceId?: string;
  onStepChange?: (instanceId: string, sectionId: string) => void;
  onDiscard?: () => void;
}) {
  // Keep the values, source schema and concurrency token from the same read for this draft.
  const [snapshot] = useState(loadedSnapshot);
  const [details] = useState(loadedDetails);
  const [clientKey] = useState(() => crypto.randomUUID());
  const [failure, setFailure] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [confirmSave, setConfirmSave] = useState(false);
  const [reasonChecked, setReasonChecked] = useState(false);
  const reasonInput = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const closeSaveConfirmation = () => {
    setConfirmSave(false);
    setReason('');
    setReasonChecked(false);
  };
  const [submit, state] = useCreateStudentRecordChangeMutation();
  const [saveForm, saveState] = useUpdateStudentRecordFormMutation();
  const permissions = useSelector((root: RootState) => root.auth.permissions);
  const payload = snapshot.data as CustomRecordPayload;
  const canCreate =
    (direct
      ? details.registrationSources.some((source) => source.editableFieldCodes.length > 0)
      : loadedDetails.customDetailsEditable) &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.View') &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
  const sourceValues = (
    values: Record<string, string>,
    source: StudentRecordDetails['registrationSources'][number]
  ) => ({
    ...(direct
      ? (payload.sources.find((item) => item.formInstanceId === source.formInstanceId)?.values ??
        {})
      : source.currentValues),
    ...Object.fromEntries(
      source.editableFieldCodes.map((code) => [
        code,
        values[fieldKey(source.formInstanceId, code)] ?? '',
      ])
    ),
  });
  const initialValues = Object.fromEntries(
    payload.sources.flatMap((item) => {
      const source = details.registrationSources.find(
        (candidate) => candidate.formInstanceId === item.formInstanceId
      );
      return (source?.editableFieldCodes ?? []).map((code) => [
        fieldKey(item.formInstanceId, code),
        profileRuleValues({ value: item.values[code] }).value,
      ]);
    })
  );
  const form = useFormik<Record<string, string>>({
    initialValues,
    validate: (values) => {
      const errors: Record<string, string> = {};
      details.registrationSources.forEach((source) => {
        if (!source.definition) return;
        const sourceErrors = customProfileValidationErrors(
          source,
          sourceValues(initialValues, source),
          sourceValues(values, source)
        );
        Object.entries(sourceErrors).forEach(([code, message]) => {
          errors[fieldKey(source.formInstanceId, code)] = message;
        });
      });
      return errors;
    },
    onSubmit: async (values) => {
      if (!canCreate || state.isLoading || saveState.isLoading) return;
      if (direct && !confirmSave) {
        setFailure(null);
        setConfirmSave(true);
        return;
      }
      if (reason.trim().length < 3) return;
      setFailure(null);
      const nextPayload: CustomRecordPayload = {
        sources: payload.sources.map((item) => {
          const source = details.registrationSources.find(
            (candidate) => candidate.formInstanceId === item.formInstanceId
          );
          const next = { ...item.values };
          source?.editableFieldCodes.forEach((code) => {
            const key = fieldKey(item.formInstanceId, code);
            if (values[key] === initialValues[key]) return;
            const section = source.definition?.sections.find((candidate) =>
              candidate.fields.some((field) => field.code === code)
            );
            const field = section?.fields.find((candidate) => candidate.code === code);
            if (field)
              next[code] = section?.isRepeatable
                ? typedRepeatableValues(values[key])
                : serializeProfileField(field, values[key]);
          });
          return { ...item, values: next };
        }),
      };
      try {
        const input = {
          studentId,
          clientKey,
          reason: reason.trim(),
          expectedSnapshot: snapshot.snapshot,
          payload: nextPayload,
        };
        const change = direct
          ? await saveForm(input).unwrap()
          : await submit({
              ...input,
              section: 'custom-details',
              correctsChangeId,
            }).unwrap();
        shikshaMitraToast.success({
          message:
            change.status === 'Applied'
              ? 'Student details updated.'
              : 'Change request submitted for review.',
        });
        if (direct) closeSaveConfirmation();
        onDirtyChange?.(false);
        await onSubmitted(change.id);
      } catch {
        setFailure(
          direct
            ? 'The student form could not be saved. Your draft has been kept. Retry, or use Keep editing and then Cancel to reload the latest details.'
            : 'The change could not be submitted. Your draft has been kept. Check the field values; if the record changed, reopen the request with the latest details.'
        );
      }
    },
  });
  const busy = state.isLoading || saveState.isLoading || form.isSubmitting;
  const dirty = form.dirty || (!direct && Boolean(reason));
  const reloadCleanForm = direct && !dirty ? onDiscard : undefined;
  useEffect(() => {
    onCanSubmitChange?.(form.dirty && canCreate && !busy);
  }, [form.dirty, canCreate, busy, onCanSubmitChange]);
  useEffect(() => {
    onReady?.();
  }, [onReady]);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(
    () => () => {
      onBusyChange?.(false);
    },
    [onBusyChange]
  );
  const invalidReason = reason.trim().length < 3;
  const reasonError = (direct ? reasonChecked : form.submitCount > 0) && invalidReason;
  const reasonField = (
    <TextField
      size="small"
      fullWidth
      label="Reason for change"
      required
      multiline
      minRows={2}
      value={reason}
      inputRef={reasonInput}
      disabled={busy}
      onChange={(event) => setReason(event.target.value)}
      inputProps={{ maxLength: 2000 }}
      error={reasonError}
      helperText={
        reasonError ? 'Explain the requested change using at least 3 characters.' : undefined
      }
    />
  );
  const saveError = failure && (
    <StudentFeedback notificationKey="STU-0735" presentation="persistent" severity="error">
      {failure}
    </StudentFeedback>
  );
  if (!canCreate || (!direct && loadedDetails.customDetailsMasked))
    return (
      <StudentFeedback notificationKey="STU-0734" presentation="inline" severity="info">
        You do not have access to change these school details.
      </StudentFeedback>
    );
  const bounded =
    direct &&
    details.registrationSources.length === 1 &&
    details.registrationSources[0].definition?.layoutType === 1;
  const scrollWholeForm = direct && !bounded;
  const FormContent = scrollWholeForm ? Scrollbar : Box;
  return (
    <Box
      id={formId}
      component="form"
      onSubmit={(event) => {
        if (direct && (!form.dirty || busy || confirmSave)) {
          event.preventDefault();
          return;
        }
        form.handleSubmit(event);
      }}
      noValidate
      aria-busy={busy}
      sx={direct ? { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } : undefined}
    >
      <FormBusyRegion
        busy={busy}
        label={direct ? 'Saving student form…' : 'Submitting student details change…'}
        fillContent={direct}
        flattenFieldset={direct}
      >
        <FormContent
          {...(scrollWholeForm && { fillContent: true })}
          sx={
            bounded
              ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }
              : undefined
          }
        >
          <Stack
            spacing={2}
            sx={
              direct
                ? { p: { xs: 1.5, sm: 2 }, flex: bounded ? 1 : '1 0 auto', minHeight: 0 }
                : undefined
            }
          >
            {!confirmSave && saveError}
            {form.submitCount > 0 && Object.keys(form.errors).length > 0 && (
              <StudentFeedback notificationKey="STU-0736" presentation="inline" severity="error">
                Review the highlighted fields before submitting. {Object.values(form.errors)[0]}
              </StudentFeedback>
            )}
            {loadedSnapshot.snapshot !== snapshot.snapshot && (
              <StudentFeedback
                notificationKey="STU-0737"
                presentation="persistent"
                severity="warning"
                action={
                  reloadCleanForm && (
                    <Button size="small" disabled={busy} onClick={reloadCleanForm}>
                      Reload details
                    </Button>
                  )
                }
              >
                {reloadCleanForm
                  ? 'The student record changed. Reload the latest details before editing.'
                  : direct
                    ? 'The student record changed while this draft was open. Your draft is preserved. Use Cancel to reload the latest details.'
                    : 'The student record changed while this draft was open. Your draft is preserved; reopen the latest details before submitting.'}
              </StudentFeedback>
            )}
            {details.registrationSources
              .filter(
                (source) => source.definition && (direct || source.editableFieldCodes.length > 0)
              )
              .map((source) => {
                const values = sourceValues(form.values, source);
                if (direct)
                  return (
                    <Stack
                      key={source.formInstanceId}
                      sx={{ flex: bounded ? 1 : '1 0 auto', minHeight: 0, minWidth: 0 }}
                    >
                      {source.differences
                        .filter(
                          (difference) =>
                            difference.canReview &&
                            source.editableFieldCodes.includes(difference.fieldCode)
                        )
                        .map((difference) => (
                          <StudentFeedback
                            notificationKey="STU-0738"
                            presentation="inline"
                            key={difference.fieldCode}
                            severity="info"
                            sx={{ mb: 1.5 }}
                            action={
                              <Button
                                disabled={busy}
                                onClick={() =>
                                  form.setFieldValue(
                                    fieldKey(source.formInstanceId, difference.fieldCode),
                                    profileRuleValues({ value: difference.submittedValue }).value
                                  )
                                }
                              >
                                Use submitted value
                              </Button>
                            }
                          >
                            New admission answer available for {difference.label}.
                          </StudentFeedback>
                        ))}
                      <StudentRegistrationFormFields
                        studentId={studentId}
                        source={source}
                        values={values}
                        bounded={bounded}
                        editing
                        busy={busy}
                        initialSectionId={initialSections?.[source.formInstanceId]}
                        focusPending={source.formInstanceId === pendingSourceId}
                        onStepChange={(sectionId) =>
                          onStepChange?.(source.formInstanceId, sectionId)
                        }
                        validationAttempt={form.submitCount}
                        validationPending={form.isValidating}
                        onValidateStep={async (sectionIds) => {
                          const codes =
                            source.definition?.sections
                              .filter((section) => sectionIds.includes(section.id))
                              .flatMap((section) => [
                                section.code,
                                ...section.fields.map((field) => field.code),
                              ]) ?? [];
                          const errors = await form.validateForm();
                          const stepErrors = Object.keys(errors).filter((key) =>
                            codes.some(
                              (code) =>
                                key === fieldKey(source.formInstanceId, code) ||
                                key.startsWith(`${fieldKey(source.formInstanceId, code)}[`)
                            )
                          );
                          await form.setTouched(
                            {
                              ...form.touched,
                              ...Object.fromEntries(
                                stepErrors.map((key) => [key.split('[')[0], true])
                              ),
                            },
                            false
                          );
                          if (!stepErrors.length) return true;
                          return (
                            sectionIds.find((id) => {
                              const section = source.definition?.sections.find(
                                (item) => item.id === id
                              );
                              return (
                                section &&
                                [section.code, ...section.fields.map((field) => field.code)].some(
                                  (code) =>
                                    stepErrors.some(
                                      (key) =>
                                        key === fieldKey(source.formInstanceId, code) ||
                                        key.startsWith(`${fieldKey(source.formInstanceId, code)}[`)
                                    )
                                )
                              );
                            }) ?? false
                          );
                        }}
                        errors={Object.fromEntries(
                          Object.entries(form.errors)
                            .filter(
                              ([key]) =>
                                key.startsWith(`${source.formInstanceId}::`) &&
                                (form.touched[key.split('[')[0]] || form.submitCount > 0)
                            )
                            .map(([key, message]) => [
                              key.slice(source.formInstanceId.length + 2),
                              message,
                            ])
                        )}
                        onChange={(code, value) =>
                          form.setFieldValue(fieldKey(source.formInstanceId, code), value)
                        }
                        onBlur={(code) =>
                          form.setFieldTouched(fieldKey(source.formInstanceId, code), true)
                        }
                      />
                    </Stack>
                  );
                const display = { ...source, currentValues: values };
                const sections = visibleRegistrationSections(display, false, true, true);
                return (
                  <FormSectionCard
                    key={source.formInstanceId}
                    icon="mdi:form-select"
                    title={`${source.formName} · Version ${source.formVersion}`}
                  >
                    {source.differences
                      .filter(
                        (difference) =>
                          difference.canReview &&
                          source.editableFieldCodes.includes(difference.fieldCode)
                      )
                      .map((difference) => (
                        <StudentFeedback
                          notificationKey="STU-0739"
                          presentation="inline"
                          key={difference.fieldCode}
                          severity="info"
                          action={
                            <Button
                              disabled={busy}
                              onClick={() =>
                                form.setFieldValue(
                                  fieldKey(source.formInstanceId, difference.fieldCode),
                                  profileRuleValues({ value: difference.submittedValue }).value
                                )
                              }
                            >
                              Use submitted value
                            </Button>
                          }
                        >
                          New admission answer available for {difference.label}.
                        </StudentFeedback>
                      ))}
                    {sections.map(({ section, entryIndex }) => {
                      const row = profileSectionRowValues(section, values, entryIndex);
                      return (
                        <Stack key={`${section.id}-${entryIndex ?? 'single'}`} spacing={1}>
                          <Typography variant="subtitle2">
                            {section.name}
                            {entryIndex != null ? ` ${entryIndex + 1}` : ''}
                          </Typography>
                          <Grid container spacing={1.5}>
                            {section.fields
                              .filter(
                                (field) =>
                                  source.editableFieldCodes.includes(field.code) &&
                                  isAdmissionRuleVisible(
                                    field.visibilityRuleJson,
                                    profileRuleValues(row)
                                  )
                              )
                              .map((field) => {
                                const key = fieldKey(source.formInstanceId, field.code);
                                const errorKey = entryIndex != null ? `${key}[${entryIndex}]` : key;
                                return (
                                  <Grid
                                    key={field.code}
                                    size={{ xs: 12, sm: field.fieldType === 11 ? 12 : 6 }}
                                  >
                                    <StudentCustomRuntimeField
                                      studentId={studentId}
                                      source={source}
                                      entryIndex={entryIndex}
                                      field={field}
                                      value={profileRuleValues({ value: row[field.code] }).value}
                                      formValues={profileRuleValues(row)}
                                      disabled={busy || field.readOnly}
                                      error={
                                        form.touched[key] || form.submitCount > 0
                                          ? (form.errors[errorKey] ?? form.errors[key])
                                          : undefined
                                      }
                                      onBlur={() => form.setFieldTouched(key, true)}
                                      onChange={(value) => {
                                        form.setFieldValue(
                                          key,
                                          entryIndex != null
                                            ? updateTypedRepeatableValue(
                                                form.values[key],
                                                entryIndex,
                                                serializeProfileField(field, value)
                                              )
                                            : value
                                        );
                                        Object.entries(
                                          dependentAdmissionFieldValues(
                                            source.definition?.sections.flatMap(
                                              (item) => item.fields
                                            ) ?? [],
                                            field.code,
                                            profileRuleValues(values),
                                            entryIndex,
                                            section.fields.map((item) => item.code)
                                          )
                                        )
                                          .filter(([code]) =>
                                            source.editableFieldCodes.includes(code)
                                          )
                                          .forEach(([code, nextValue]) =>
                                            form.setFieldValue(
                                              fieldKey(source.formInstanceId, code),
                                              nextValue
                                            )
                                          );
                                      }}
                                    />
                                  </Grid>
                                );
                              })}
                          </Grid>
                          {section.isRepeatable &&
                            section.fields.every(
                              (field) =>
                                field.fieldType === 12 ||
                                source.editableFieldCodes.includes(field.code)
                            ) &&
                            entryIndex != null &&
                            entryIndex ===
                              Math.max(
                                0,
                                ...section.fields.map(
                                  (field) => typedRepeatableValues(values[field.code]).length
                                )
                              ) -
                                1 &&
                            entryIndex >= (section.minEntries ?? 0) && (
                              <Button
                                disabled={busy}
                                onClick={() =>
                                  section.fields
                                    .filter((field) =>
                                      source.editableFieldCodes.includes(field.code)
                                    )
                                    .forEach((field) => {
                                      const key = fieldKey(source.formInstanceId, field.code);
                                      form.setFieldValue(
                                        key,
                                        removeTypedRepeatableValue(form.values[key], entryIndex)
                                      );
                                    })
                                }
                              >
                                Remove entry
                              </Button>
                            )}
                        </Stack>
                      );
                    })}
                    {source.definition?.sections
                      .filter(
                        (section) =>
                          section.isRepeatable &&
                          section.fields.every(
                            (field) =>
                              field.fieldType === 12 ||
                              source.editableFieldCodes.includes(field.code)
                          ) &&
                          isAdmissionRuleVisible(
                            section.stepVisibilityRuleJson,
                            profileRuleValues(values)
                          ) &&
                          isAdmissionRuleVisible(
                            section.visibilityRuleJson,
                            profileRuleValues(values)
                          )
                      )
                      .map((section) => {
                        const fields = section.fields.filter((field) =>
                          source.editableFieldCodes.includes(field.code)
                        );
                        const count = Math.max(
                          0,
                          ...fields.map((field) => {
                            const value = decodeProfileValue(values[field.code]);
                            return Array.isArray(value) ? value.length : 0;
                          })
                        );
                        return fields.length > 0 && count < (section.maxEntries ?? 1) ? (
                          <Button
                            key={section.id}
                            disabled={busy}
                            onClick={() =>
                              fields.forEach((field) => {
                                const key = fieldKey(source.formInstanceId, field.code);
                                form.setFieldValue(
                                  key,
                                  updateTypedRepeatableValue(
                                    form.values[key],
                                    count,
                                    field.fieldType === 11 ? {} : field.fieldType === 7 ? [] : ''
                                  )
                                );
                              })
                            }
                          >
                            Add {section.entryLabel || 'entry'}
                          </Button>
                        ) : null;
                      })}
                  </FormSectionCard>
                );
              })}
          </Stack>
        </FormContent>
        {(!direct || (dirty && !hideSubmit)) && (
          <Stack
            spacing={2}
            sx={
              direct
                ? { flexShrink: 0, p: { xs: 1.5, sm: 2 }, borderTop: 1, borderColor: 'divider' }
                : { mt: 2 }
            }
          >
            {!direct && reasonField}
            {!hideSubmit && (
              <Stack direction={direct ? 'row' : 'column'} spacing={1} justifyContent="flex-end">
                {onDiscard && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    startIcon={<Iconify icon={GlobalIcons.cancel} aria-hidden />}
                    disabled={
                      busy ||
                      (!form.dirty && !reason && loadedSnapshot.snapshot === snapshot.snapshot)
                    }
                    onClick={onDiscard}
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  size={direct ? 'small' : undefined}
                  type="submit"
                  variant="contained"
                  startIcon={direct ? <Iconify icon={GlobalIcons.submit} aria-hidden /> : undefined}
                  disabled={busy || !form.dirty}
                >
                  {busy ? (direct ? 'Saving…' : 'Submitting…') : direct ? 'Save' : 'Submit'}
                </Button>
              </Stack>
            )}
          </Stack>
        )}
      </FormBusyRegion>
      {direct && (
        <ConfirmDialog
          open={confirmSave}
          title="Save Student Details?"
          icon="warning"
          cancelText="Keep editing"
          disableCancel={busy}
          onClose={closeSaveConfirmation}
          content={
            <Stack spacing={1.5}>
              {reasonField}
              {saveError}
            </Stack>
          }
          action={
            <Button
              type="button"
              variant="contained"
              startIcon={<Iconify icon={GlobalIcons.submit} aria-hidden />}
              loading={busy}
              disabled={busy || !form.dirty}
              onClick={async () => {
                setReasonChecked(true);
                if (invalidReason) reasonInput.current?.focus();
                else await form.submitForm();
              }}
            >
              Save
            </Button>
          }
        />
      )}
    </Box>
  );
}
