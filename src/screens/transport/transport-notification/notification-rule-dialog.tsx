import type { TransportNotificationIdentity } from 'src/redux/transport/notifications-api';
import type { AcademicNotificationRuleListItem } from 'src/redux/academic-notifications/types';

import { useFormik } from 'formik';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Switch, Button, Typography, DialogActions, FormControlLabel } from '@mui/material';
import { useTransportNotificationOptionsQuery, useSaveTransportNotificationRuleMutation } from 'src/redux/transport/notifications-api';

import { transportNotificationRecipient, transportNotificationEventLabel, transportNotificationTemplateName } from './notification-workspace';

export function TransportNotificationRuleDialog({ identity, rule, scopeLabel, onClose }: {
  identity: TransportNotificationIdentity;
  rule: AcademicNotificationRuleListItem;
  scopeLabel: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const { eventKey, effectiveRule, requestedScope, isInherited } = rule;
  const [save] = useSaveTransportNotificationRuleMutation();
  const options = useTransportNotificationOptionsQuery({ ...identity, eventKey, academicMediumId: requestedScope.mediumId ?? undefined }, {
    refetchOnMountOrArgChange: true,
  });
  const templates = (options.currentData?.items ?? []).filter(({ languageCode, recipientKind }) => languageCode === 'en' && recipientKind === transportNotificationRecipient(eventKey));
  const form = useFormik({
    initialValues: { enabled: effectiveRule?.enabled ?? false, templateId: effectiveRule?.configuration?.templateIds[0] ?? '' },
    validate: ({ enabled, templateId }) => ({
      ...(enabled && !templates.some((template) => template.templateId === templateId) && { templateId: 'Select a published English template.' }),
    }),
    onSubmit: async ({ enabled, templateId }, { setStatus }) => {
      setStatus(undefined);
      try {
        await save({ ...identity, eventKey, command: {
          scope: requestedScope, enabled, templateId: templates.some((template) => template.templateId === templateId) ? templateId : null,
          concurrencyStamp: isInherited ? null : effectiveRule?.concurrencyStamp ?? null,
        } }).unwrap();
        shikshaMitraToast.success({ message: 'Notification rule saved.' });
        onClose();
      } catch (error) {
        setStatus(parseApiProblemDetail(error).detail);
      }
    },
  });
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: form.isSubmitting, guardContextChanges: true, onNavigationApproved: onClose, push: router.push,
  });
  const close = () => requestNavigation(() => {});
  const templateError = form.submitCount > 0 ? form.errors.templateId : undefined;

  return (
    <>
      <CustomDialog open title="Configure Rule" maxWidth="xs" handleClose={close}
        titleInfo="Choose whether to send this notification and which published template it uses."
        disableClose={form.isSubmitting} guardUnsavedChanges={false} formProps={{ noValidate: true, onSubmit: (event) => {
          event.preventDefault();
          if (!form.isSubmitting) form.submitForm();
        } }}>
        <DialogScrollContent>
          <FormBusyRegion busy={form.isSubmitting} label="Saving rule…">
            <FormSectionCard title="Rule Details" icon={GlobalIcons.academicFieldSettings}
              descriptionTooltip={transportNotificationRecipient(eventKey) === 'AssignedDriver'
                ? 'Notices appear in the active assigned driver’s notification inbox.'
                : 'Notices appear in the verified primary guardian’s notification inbox.'}>
              <Stack spacing={0.5}>
                <Typography variant="subtitle2">{transportNotificationEventLabel(eventKey)} · {scopeLabel}</Typography>
              </Stack>
              {isInherited && <Alert severity="info">Saving creates a rule for this scope.</Alert>}
              {form.status && <Alert severity="error">{form.status}</Alert>}
              {options.isError && <Alert severity="error" action={<Button size="small" onClick={options.refetch}>Retry</Button>}>
                Published templates could not be loaded.
              </Alert>}
              <FormControlLabel label="Enable rule" control={<Switch checked={form.values.enabled}
                onChange={(_, enabled) => form.setFieldValue('enabled', enabled)} />} />
              <ShakingTextField error={Boolean(templateError)}>
                <CustomSelect label="Published template" name="templateId" size="small" fullWidth required={form.values.enabled}
                  value={form.values.templateId} error={Boolean(templateError)}
                  helperText={templateError || (options.isSuccess && !templates.length ? 'Publish an English template for this event on the Templates tab.' : undefined)}
                  isLoading={options.isFetching} disabled={options.isFetching || options.isError}
                  onChange={(value) => form.setFieldValue('templateId', String(value))}
                  options={[{ value: '', label: 'Select a template' },
                    ...templates.map(({ templateId, templateName }) => ({
                      value: templateId, label: transportNotificationTemplateName(templateName, eventKey),
                    }))]} />
              </ShakingTextField>
            </FormSectionCard>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions>
          <Button size="small" color="inherit" variant="outlined" onClick={close} disabled={form.isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}>Cancel</Button>
          <Button size="small" color="inherit" type="submit" variant="contained" loading={form.isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            disabled={(!form.dirty && !isInherited) || (form.values.enabled && (options.isFetching || options.isError))}>Submit</Button>
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
