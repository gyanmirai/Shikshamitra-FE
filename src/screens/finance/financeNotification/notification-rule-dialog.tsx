import type { FinanceNotificationIdentity } from 'src/redux/finance/notifications/api';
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
import { useFinanceNotificationOptionsQuery, useSaveFinanceNotificationRuleMutation } from 'src/redux/finance/notifications/api';

import { FinanceNotificationStaffField } from './notification-staff-field';
import { financeNotificationEventLabel, financeNotificationTemplateName } from './notification-workspace';

export function FinanceNotificationRuleDialog({ identity, rule, scopeLabel, staffEvent, onClose }: {
  identity: FinanceNotificationIdentity;
  rule: AcademicNotificationRuleListItem;
  scopeLabel: string;
  staffEvent: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { eventKey, effectiveRule, requestedScope, isInherited } = rule;
  const [save] = useSaveFinanceNotificationRuleMutation();
  const options = useFinanceNotificationOptionsQuery({ ...identity, eventKey, academicMediumId: requestedScope.mediumId ?? undefined }, {
    refetchOnMountOrArgChange: true,
  });
  const templates = (options.currentData?.items ?? []).filter(({ languageCode }) => languageCode === 'en');
  const form = useFormik({
    initialValues: { enabled: effectiveRule?.enabled ?? false, templateId: effectiveRule?.configuration?.templateIds[0] ?? '',
      staffUserIds: effectiveRule?.configuration?.financeStaffUserIds ?? [] },
    validate: ({ enabled, templateId, staffUserIds }) => ({
      ...(enabled && !templates.some((template) => template.templateId === templateId) && { templateId: 'Select a published English template.' }),
      ...(enabled && staffEvent && !staffUserIds.length && { staffUserIds: 'Select at least one staff recipient.' }),
    }),
    onSubmit: async ({ enabled, templateId, staffUserIds }, { setStatus }) => {
      setStatus(undefined);
      try {
        await save({ ...identity, eventKey, command: {
          scope: requestedScope, enabled, templateId: templates.some((template) => template.templateId === templateId) ? templateId : null,
          concurrencyStamp: isInherited ? null : effectiveRule?.concurrencyStamp ?? null,
          staffUserIds: staffEvent ? staffUserIds : undefined,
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
        titleInfo="Choose who receives this notification and which published template it uses."
        disableClose={form.isSubmitting} guardUnsavedChanges={false} formProps={{ noValidate: true, onSubmit: (event) => {
          event.preventDefault();
          if (!form.isSubmitting) form.submitForm();
        } }}>
        <DialogScrollContent>
          <FormBusyRegion busy={form.isSubmitting} label="Saving rule…">
            <FormSectionCard title="Rule Details" icon={GlobalIcons.academicFieldSettings}
              descriptionTooltip={staffEvent ? 'Notices appear in the selected staff members’ inboxes if they can view the record.'
                : 'Notices appear in the verified primary guardian’s notification inbox.'}>
              <Stack spacing={0.5}>
                <Typography variant="subtitle2">{financeNotificationEventLabel(eventKey)} · {scopeLabel}</Typography>
                {eventKey === 'Finance.Fee.DueSoon' && (
                  <Typography variant="body2">Starts at 9 a.m. school time, three calendar days before the due date.</Typography>
                )}
                {eventKey === 'Finance.Fee.Overdue' && (
                  <Typography variant="body2">Starts at 9 a.m. school time on the day after the due date.</Typography>
                )}
              </Stack>
              {isInherited && <Alert severity="info">Saving creates a rule for this scope.</Alert>}
              {form.status && <Alert severity="error">{form.status}</Alert>}
              {options.isError && <Alert severity="error" action={<Button size="small" onClick={options.refetch}>Retry</Button>}>
                Published templates could not be loaded.
              </Alert>}
              <FormControlLabel label="Enable rule" control={<Switch checked={form.values.enabled}
                onChange={(_, enabled) => form.setFieldValue('enabled', enabled)} />} />
              {staffEvent && <FinanceNotificationStaffField identity={identity} eventKey={eventKey} required={form.values.enabled}
                selected={form.values.staffUserIds} onChange={(ids) => form.setFieldValue('staffUserIds', ids)}
                error={form.submitCount > 0 && typeof form.errors.staffUserIds === 'string' ? form.errors.staffUserIds : undefined} />}
              <ShakingTextField error={Boolean(templateError)}>
                <CustomSelect label="Published template" name="templateId" size="small" fullWidth required={form.values.enabled}
                  value={form.values.templateId} error={Boolean(templateError)}
                  helperText={templateError || (options.isSuccess && !templates.length ? 'Publish an English template for this event on the Templates tab.' : undefined)}
                  isLoading={options.isFetching} disabled={options.isFetching || options.isError}
                  onChange={(value) => form.setFieldValue('templateId', String(value))}
                  options={[{ value: '', label: 'Select a template' },
                    ...templates.map(({ templateId, templateName }) => ({
                      value: templateId, label: financeNotificationTemplateName(templateName, eventKey),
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
