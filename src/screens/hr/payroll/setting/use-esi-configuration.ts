import type { RootState } from 'src/redux/store';
import type {
  EsiConfigurationDraft,
  EsiConfigurationSettings,
} from 'src/redux/hr/esi-configuration-api';

import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { useRef, useState, useEffect } from 'react';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useSaveEsiConfigurationMutation } from 'src/redux/hr/esi-configuration-api';
import {
  useGetEsiRuleQuery,
  useGetEsiAttentionQuery,
  usePreviewEsiImpactQuery,
} from 'src/redux/hr/statutory-scheme-api';

import { toApiMonth } from './esi-statutory-utils';
import { esiRequestError } from './esi-request-error';
import { useEsiUnsavedNavigation } from './esi-unsaved-navigation';
import {
  configurationValues,
  configurationPayload,
  configurationForMonth,
  validateConfiguration,
} from './esi-configuration-form';

export const isStalePreviewError = (error: unknown) =>
  parseApiProblemDetail(error).errorCode === 'ESI_PREVIEW_STALE';
export function useEsiConfiguration(settings: EsiConfigurationSettings) {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const actions = hrPermissions.payroll.settings.statutorySchemeActions;
  const canEdit =
    settings.hasSchoolWideScope &&
    hasGrantedPermission(permissions, actions.edit) &&
    hasGrantedPermission(permissions, actions.activate) &&
    hasGrantedPermission(permissions, actions.configureCalculation);
  const canManageEnrollment = hasGrantedPermission(permissions, actions.manageEnrollment);
  const canApproveOverride = hasGrantedPermission(permissions, actions.approveOverride);
  const [save, saveState] = useSaveEsiConfigurationMutation();
  const [error, setError] = useState('');
  const requestPending = useRef(false);
  const request = useRef<{ signature: string; key: string } | null>(null);
  const form = useFormik<EsiConfigurationDraft>({
    initialValues: configurationValues(settings),
    validate: validateConfiguration,
    onSubmit: async (values) => {
      if (!canEdit || requestPending.current) return;
      requestPending.current = true;
      setError('');
      const payload = configurationPayload(values);
      const signature = JSON.stringify(payload);
      if (request.current?.signature !== signature)
        request.current = { signature, key: crypto.randomUUID() };
      try {
        const result = await save({ ...payload, idempotencyKey: request.current.key }).unwrap();
        form.resetForm({ values: configurationValues(result) });
        request.current = null;
        shikshaMitraToast.success({ message: 'ESIC settings saved.' });
      } catch (failure) {
        setError(
          isStalePreviewError(failure)
            ? 'Settings changed. Cancel your edits to load the latest settings before saving.'
            : esiRequestError(
                failure,
                'ESIC settings could not be saved. Your changes are preserved. Try again.'
              )
        );
      } finally {
        requestPending.current = false;
      }
    },
  });
  const busy = saveState.isLoading;
  const navigation = useEsiUnsavedNavigation(form.dirty, router.push);
  useEffect(() => {
    if (!form.dirty && !busy) form.resetForm({ values: configurationValues(settings) });
    // Keep the original concurrency token while a user has unsaved changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);
  useEffect(() => {
    if (!form.dirty) return undefined;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [form.dirty]);
  const month = form.values.effectiveMonth || settings.suggestedEffectiveMonth;
  const monthYear = toApiMonth(month);
  const errors = validateConfiguration(form.values);
  const showCalculation = form.values.enabled && !errors.effectiveMonth;
  const rules = useGetEsiRuleQuery(`${month}-01`, { skip: !showCalculation });
  // Review Staff and its export use saved settings, independent of unsaved estimates.
  const showStaff = showCalculation && configurationForMonth(settings, month).enabled;
  const attention = useGetEsiAttentionQuery(monthYear, { skip: !showStaff });
  const canPreview =
    showCalculation && canEdit && form.dirty && !busy && Object.keys(errors).length === 0;
  const [debouncedValues, setDebouncedValues] = useState<EsiConfigurationDraft>();
  useEffect(() => {
    if (!canPreview) return undefined;
    const timer = setTimeout(() => setDebouncedValues(form.values), 500);
    return () => clearTimeout(timer);
  }, [form.values, canPreview]);
  // Drop the previous estimate immediately, including while a same-month edit debounces.
  const previewDraft =
    canPreview && debouncedValues === form.values ? configurationPayload(form.values) : undefined;
  const draft = usePreviewEsiImpactQuery(
    { monthYear, pageSize: 10, configurationDraft: previewDraft },
    { skip: !previewDraft }
  );
  const field = (name: 'registrationNumber' | 'coveredSince') => ({
    name,
    value: form.values[name] ?? '',
    onChange: form.handleChange,
    onBlur: form.handleBlur,
    error: Boolean(form.touched[name] && form.errors[name]),
    helperText: form.touched[name] ? form.errors[name] : undefined,
    disabled: !canEdit || busy,
    fullWidth: true,
    size: 'small' as const,
  });
  const resetSettings = () =>
    navigation.requestNavigation(() => {
      form.resetForm({ values: configurationValues(settings) });
      setError('');
      request.current = null;
    });
  return {
    canEdit,
    canManageEnrollment,
    canApproveOverride,
    error,
    form,
    busy,
    navigation,
    showCalculation,
    showStaff,
    canPreview,
    draft,
    month,
    rules,
    attention,
    field,
    resetSettings,
  };
}
