import type { RootState } from 'src/redux/store';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';
import type { StudentRecordDetails } from 'src/redux/student/records/student-record-details-api';

import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Paper, Stack, Button } from '@mui/material';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useGetStudentRecordFormSnapshotQuery } from 'src/redux/student/records/student-record-details-api';

import { CustomRecordChangeForm } from './custom-record-change-form';
import { pendingRegistrationFields } from './student-record-profile-model';
import { isFamilyRegistrationSection } from './student-family-email-correction';
import { StudentRegistrationFormFields } from './student-registration-form-fields';
import { FamilyEmailFallback, StudentFamilyEmailSection } from './student-family-email-section';

export function StudentRegistrationFormPanel({
  details,
  student,
  focusPending = false,
  onSaved,
  onEditingChange,
  onNavigationGuardChange,
}: {
  details: StudentRecordDetails;
  student: StudentRecordProfile;
  focusPending?: boolean;
  onSaved: () => void;
  onEditingChange?: (editing: boolean) => void;
  onNavigationGuardChange?: (requestNavigation: ((proceed: () => void) => void) | null) => void;
}) {
  const router = useRouter();
  const permissions = useSelector((root: RootState) => root.auth.permissions);
  const sources = details.formSources;
  const familySource =
    sources?.find((source) => source.definition?.sections.some(isFamilyRegistrationSection)) ??
    sources?.find((source) => source.definition);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [draftVersion, setDraftVersion] = useState(0);
  const pendingSourceId =
    focusPending && draftVersion === 0
      ? sources?.find((source) => pendingRegistrationFields(source).length > 0)?.formInstanceId
      : undefined;
  const currentSections = useRef<Record<string, string>>({});
  const rememberStep = useCallback((instanceId: string, sectionId: string) => {
    currentSections.current[instanceId] = sectionId;
  }, []);
  const markReady = useCallback(() => setReady(true), []);

  const registrationSources = useMemo(
    () =>
      (sources ?? []).map((source) => {
        const fields = source.definition?.sections.flatMap((section) => section.fields) ?? [];
        const editableFieldCodes = fields
          .filter(
            (field) =>
              !field.readOnly &&
              source.formEditableFieldCodes?.includes(field.code) &&
              !source.formMaskedFieldCodes?.includes(field.code)
          )
          .map((field) => field.code);
        return {
          ...source,
          editableFieldCodes,
          formEditableFieldCodes: editableFieldCodes,
          capturedFieldCodes: fields.map((field) => field.code),
        };
      }),
    [sources]
  );
  const accessKey = JSON.stringify(
    registrationSources.map((source) => [
      source.submissionId,
      source.formEditableFieldCodes,
      source.formMaskedFieldCodes,
    ])
  );
  const canEdit =
    details.recordsAccess === 'Full' &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.View') &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.Add') &&
    registrationSources.some((source) => source.editableFieldCodes.length > 0);
  const snapshot = useGetStudentRecordFormSnapshotQuery(details.studentId, {
    skip: !canEdit,
    refetchOnMountOrArgChange: true,
  });
  const status =
    snapshot.error && typeof snapshot.error === 'object' && 'status' in snapshot.error
      ? snapshot.error.status
      : undefined;
  const denied = status === 401 || status === 403;
  const preparing = canEdit && (refreshing || (!ready && snapshot.isFetching));
  const bounded = sources?.length === 1 && sources[0].definition?.layoutType === 1;
  const ReadOnlyContent = bounded ? Stack : Scrollbar;
  const guard = useUnsavedNavigation(canEdit && dirty, {
    push: router.push,
    blockNavigation: busy || refreshing,
    description: 'Your unsaved student form changes will be discarded.',
  });
  useEffect(() => {
    onNavigationGuardChange?.(guard.requestNavigation);
    return () => onNavigationGuardChange?.(null);
  }, [guard.requestNavigation, onNavigationGuardChange]);
  useEffect(() => {
    onEditingChange?.(canEdit && (dirty || busy || refreshing));
  }, [canEdit, dirty, busy, refreshing, onEditingChange]);
  useEffect(() => () => onEditingChange?.(false), [onEditingChange]);

  const refreshDraft = async () => {
    setRefreshing(true);
    setReady(false);
    setDirty(false);
    try {
      await snapshot.refetch();
    } finally {
      setDraftVersion((version) => version + 1);
      setRefreshing(false);
    }
  };

  const readOnlyForms = sources?.length ? (
    sources.map((source) =>
      source.definition ? (
        <StudentRegistrationFormFields
          key={source.formInstanceId}
          studentId={details.studentId}
          source={source}
          values={source.currentValues}
          bounded={bounded}
          initialSectionId={currentSections.current[source.formInstanceId]}
        />
      ) : (
        <StudentFeedback
          key={source.formInstanceId}
          notificationKey="STU-0780"
          presentation="inline"
          severity="info"
        >
          This form is restricted by school policy.
        </StudentFeedback>
      )
    )
  ) : (
    <EmptyContent
      title="No Registration form available"
      description="No retained offering form is available with your current access."
    />
  );

  return (
    <StudentFamilyEmailSection
      student={student}
      family={details.structuredSections.find((section) => section.section === 'family')}
      formInstanceId={familySource?.formInstanceId}
      onSaved={onSaved}
      navigate={(href) => guard.requestNavigation(() => router.push(href))}
    >
      <Paper
        variant="outlined"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          borderRadius: 1,
        }}
      >
        <Stack spacing={2} sx={{ flex: 1, minHeight: 0 }}>
          {canEdit && snapshot.isError && !denied && !ready && (
            <StudentFeedback
              notificationKey="STU-0779"
              presentation="toast"
              severity="error"
              toastAction={
                <Button size="small" onClick={() => snapshot.refetch()}>
                  Retry
                </Button>
              }
            >
              The current student form could not be loaded. Your profile has been kept.
            </StudentFeedback>
          )}
          {canEdit &&
          !denied &&
          !preparing &&
          snapshot.currentData &&
          (ready || !snapshot.isError) ? (
            <CustomRecordChangeForm
              key={`${accessKey}:${draftVersion}`}
              studentId={details.studentId}
              snapshot={snapshot.currentData}
              details={{ ...details, registrationSources }}
              direct
              onReady={markReady}
              onDirtyChange={setDirty}
              onBusyChange={setBusy}
              initialSections={currentSections.current}
              pendingSourceId={pendingSourceId}
              onStepChange={rememberStep}
              onDiscard={() => guard.requestNavigation(refreshDraft)}
              onSubmitted={async () => {
                onSaved();
                await refreshDraft();
              }}
            />
          ) : (
            <ReadOnlyContent
              {...(!bounded && { fillContent: true })}
              role={preparing ? 'group' : undefined}
              aria-busy={preparing || undefined}
              aria-label={preparing ? 'Loading editable student form' : undefined}
              sx={bounded ? { flex: 1, minHeight: 0 } : undefined}
            >
              <Stack
                spacing={2}
                sx={{ p: { xs: 1.5, sm: 2 }, flex: bounded ? 1 : '1 0 auto', minHeight: 0 }}
              >
                {canEdit && denied && (
                  <StudentFeedback notificationKey="STU-0778" presentation="inline" severity="info">
                    These details are no longer editable with your current access.
                  </StudentFeedback>
                )}
                {readOnlyForms}
                {!familySource && <FamilyEmailFallback />}
              </Stack>
            </ReadOnlyContent>
          )}
        </Stack>
      </Paper>
      {guard.confirmation}
    </StudentFamilyEmailSection>
  );
}
