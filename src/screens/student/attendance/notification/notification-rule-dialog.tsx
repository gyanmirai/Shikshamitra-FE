import type { FormikErrors } from 'formik';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationRuleRow } from 'src/redux/academic-notifications/response-adapters';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRouter } from 'next/navigation';
import CustomSelect from 'src/components/custom-select';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { Alert, Stack, Button, Switch, TextField, Typography, DialogActions, FormControlLabel } from '@mui/material';
import { useSaveStudentNotificationRuleMutation, useStudentNotificationTemplateOptionsQuery } from 'src/redux/student/notifications/api';

import { studentNotificationHref, studentNotificationEvent } from './notification-events';

type Values = { enabled: boolean; templateIds: string[]; fallbackLanguage: string };

const schema = Yup.object({
  fallbackLanguage: Yup.string().trim().max(16, 'Use 16 characters or fewer.')
    .matches(/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i, 'Enter a language code such as en or hi.')
    .required('Enter a fallback language.'),
});

export function NotificationRuleDialog({ row, identity, scopeLabel, onClose }: {
  row: AcademicNotificationRuleRow;
  identity: StudentNotificationOwner;
  scopeLabel: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [save] = useSaveStudentNotificationRuleMutation();
  const { requestedScope, effectiveRule, isInherited } = row.item;
  const eventDetails = studentNotificationEvent(row.id);
  const recipientKind = eventDetails?.templateRecipientKind;
  const ruleTiming = eventDetails && 'fixedRuleTiming' in eventDetails
    ? eventDetails.fixedRuleTiming
    : { quietHours: { enabled: effectiveRule?.configuration?.timing?.quietHoursEnabled ?? true } };
  const query = useStudentNotificationTemplateOptionsQuery({
    ...identity, eventKey: row.id, academicMediumId: requestedScope.mediumId,
  }, { refetchOnMountOrArgChange: true });
  const templates = (query.currentData?.items ?? [])
    .filter((template) => template.channel === CommunicationChannelType.InApp && template.recipientKind === recipientKind);
  const form = useFormik<Values>({
    initialValues: {
      enabled: effectiveRule?.enabled ?? false,
      templateIds: effectiveRule?.configuration?.templateIds ?? [],
      fallbackLanguage: effectiveRule?.configuration?.fallbackLanguage ?? 'en',
    },
    validationSchema: schema,
    validate: ({ enabled, templateIds, fallbackLanguage }) => {
      const errors: FormikErrors<Values> = {};
      if (!enabled) return errors;
      const selected = templates.filter(({ templateId }) => templateIds.includes(templateId));
      const languages = selected.map(({ languageCode }) => languageCode.toLowerCase());
      if (!row.event.availability.isAvailable) errors.enabled = 'This event is currently unavailable.';
      if (query.isError || !query.currentData) errors.templateIds = 'Load the published templates before enabling the rule.';
      else if (selected.length !== templateIds.length) errors.templateIds = 'Remove unavailable templates.';
      else if (new Set(languages).size !== languages.length) errors.templateIds = 'Select one template per language.';
      else if (!languages.includes(fallbackLanguage.trim().toLowerCase())) errors.templateIds = 'Select a published template in the fallback language.';
      return errors;
    },
    onSubmit: async (values, { setStatus }) => {
      setStatus(undefined);
      try {
        await save({
          ...identity,
          command: {
            ...values, fallbackLanguage: values.fallbackLanguage.trim().toLowerCase(),
            eventKey: row.id, scope: requestedScope, channels: [CommunicationChannelType.InApp],
            staffAudienceSelectors: recipientKind && recipientKind !== 'Guardian' ? [recipientKind] : undefined,
            ...ruleTiming,
            concurrencyStamp: isInherited ? undefined : effectiveRule?.concurrencyStamp,
          },
        }).unwrap();
        shikshaMitraToast.success({ message: 'Notification rule saved.' });
        onClose();
      } catch (error) {
        setStatus(parseApiProblemDetail(error).detail);
      }
    },
  });

  const busy = form.isSubmitting;
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: busy, guardContextChanges: true, onNavigationApproved: onClose, push: router.push,
  });
  const requestClose = () => requestNavigation(() => {});
  const templateError = form.submitCount && typeof form.errors.templateIds === 'string' ? form.errors.templateIds : undefined;
  const languageError = (form.submitCount || form.touched.fallbackLanguage) ? form.errors.fallbackLanguage : undefined;
  const unavailable = form.values.templateIds.filter((id) => !templates.some(({ templateId }) => templateId === id));
  const options = [
    ...templates.map((template) => ({
      value: template.templateId,
      label: `${template.templateName} · ${template.languageCode} · ${template.academicMediumId ? 'Current medium' : 'Whole school'}`,
    })),
    ...unavailable.map((value, index) => ({ value, label: `Unavailable template ${index + 1}` })),
  ];

  return (
    <>
      <CustomDialog open title="Configure Rule" maxWidth="sm" headerContent={<Typography variant="body2">{row.name} · {scopeLabel}</Typography>}
        titleInfo="An enabled rule sends the published template in-app."
        handleClose={requestClose} guardUnsavedChanges={false} disableClose={busy}
        formProps={{ noValidate: true, onSubmit: (event) => {
          event.preventDefault();
          if (!busy && form.dirty) form.submitForm();
        } }}>
        <DialogScrollContent>
          <FormBusyRegion busy={busy} showOverlay={false}>
            <Stack gap={2}>
              {typeof form.status === 'string' && <Alert severity="error">{form.status}</Alert>}
              {isInherited && <Alert severity="info">Submitting creates a rule for this scope.</Alert>}
              {!row.event.availability.isAvailable && <Alert severity="warning">This event is currently unavailable.</Alert>}
              <Typography variant="body2">{eventDetails?.recipientDetails}</Typography>
              <FormControlLabel label="Enabled" control={(
                <Switch checked={form.values.enabled} disabled={busy || (!row.event.availability.isAvailable && !form.values.enabled)}
                  onChange={(_, value) => form.setFieldValue('enabled', value)} />
              )} />
              {row.id === 'Student.Attendance.AbsenceRecorded' && (
                <Typography variant="body2" color="text.secondary">Publish a template and enable the Absence updated rule first so guardians receive corrections.</Typography>
              )}
              {row.id === 'Student.Attendance.AbsenceUpdated' && (
                <Typography variant="body2" color="text.secondary">Disable Absence recorded first if you need to turn off corrections.</Typography>
              )}
              <ShakingTextField error={Boolean(languageError)}>
                <TextField {...form.getFieldProps('fallbackLanguage')} label="Fallback language" required size="small"
                  fullWidth disabled={busy} error={Boolean(languageError)} helperText={languageError} />
              </ShakingTextField>
              {query.isError && (
                <Alert severity="error" action={<Button size="small" onClick={query.refetch}>Retry</Button>}>
                  Published templates could not be loaded.
                </Alert>
              )}
              <ShakingTextField error={Boolean(templateError)}>
                <CustomSelect multiple isSearch isLoading={query.isFetching && !query.currentData}
                  label="Published templates" size="small" required={form.values.enabled}
                  disabled={busy || !query.currentData || query.isError}
                  options={options} value={form.values.templateIds} error={Boolean(templateError)} helperText={templateError}
                  onChange={(values) => form.setFieldValue('templateIds', values)} />
              </ShakingTextField>
              <Button size="small" sx={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() =>
                requestNavigation(() => router.push(studentNotificationHref('templates', {
                  templateEvent: row.id, templateScope: requestedScope.mediumId ?? 'school',
                }), { scroll: false }))
              }>Open templates</Button>
            </Stack>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions sx={{ p: 2, flexWrap: 'wrap' }}>
          <Button size="small" variant="outlined" color="inherit" disabled={busy} onClick={requestClose}>Cancel</Button>
          <SubmitButton disabled={!form.dirty || busy} loading={busy} />
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
