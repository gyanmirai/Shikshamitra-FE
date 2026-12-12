'use client';

import type { FormikProps } from 'formik';
import type { CommunicationPriorityOption } from 'src/redux/communication/setting/catalogSettingsApi';

import { debounce } from 'lodash';
import { useMemo, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { importanceValue } from 'src/redux/communication/communicationMappers';
import { useGetCommunicationPriorityOptionsQuery } from 'src/redux/communication/setting/catalogSettingsApi';
import { useGetNotificationTemplatesQuery } from 'src/redux/communication/notification/notificationTemplateApi';

import type { INotificationSendSchema } from '../Components/type';

/**
 * Hook: useComposeMessageStep
 * Responsibilities:
 * - Managing notification templates and importance levels fetching
 * - Handling template selection and field synchronization
 * - Providing a debounced editor change handler
 */
export const useComposeMessageStep = (formik: FormikProps<INotificationSendSchema>) => {
  const { data: rawTemplateData, isLoading: isTemplatesLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetNotificationTemplatesQuery,
  });

  const priorities = useGetCommunicationPriorityOptionsQuery();
  const { setFieldValue, setFieldTouched, touched, values } = formik;
  const activePriorities = priorities.currentData;
  const { priorityId, importance_level: legacyLevel } = values.selectedTemplate;
  const priorityWasEdited = touched.selectedTemplate?.priorityId;

  const applyPriority = useCallback(
    (priority: CommunicationPriorityOption | null) => {
      setFieldValue('selectedTemplate.priorityId', priority?.id ?? null);
      if (!priority) setFieldTouched('selectedTemplate.priorityId', true, false);
      setFieldValue('selectedTemplate.priorityName', priority?.name ?? null, false);
      setFieldValue(
        'selectedTemplate.priorityBadgeColor',
        priority?.badgeColor ?? null,
        false
      );
    },
    [setFieldTouched, setFieldValue]
  );

  useEffect(() => {
    if (!activePriorities || priorityId || priorityWasEdited) return;
    const priorSelection =
      legacyLevel !== '' && legacyLevel != null
        ? activePriorities.find((item) => item.legacyLevel === importanceValue(legacyLevel))
        : undefined;
    const choice = priorSelection ?? activePriorities.find((item) => item.isDefault);
    if (choice) applyPriority(choice);
  }, [activePriorities, applyPriority, legacyLevel, priorityId, priorityWasEdited]);

  const templateData = useMemo(() => {
    if (Array.isArray(rawTemplateData)) return rawTemplateData;
    if (Array.isArray((rawTemplateData as any)?.items)) return (rawTemplateData as any).items;
    return [];
  }, [rawTemplateData]);

  /**
   * Memoization Justification:
   * Debounced handler for editor changes.
   * Wrapped in useMemo to ensure the debounced function is stable across renders
   * and properly reacts to changes in formik dependency.
   */
  const handleEditorChange = useMemo(
    () =>
      debounce((value: string) => {
        const trimmedValue = value.replace(/<p>(&nbsp;|\s)*<\/p>/g, '').trim();
        setFieldValue('selectedTemplate.message', trimmedValue);
      }, 300),
    [setFieldValue]
  );

  /**
   * Memoization Justification:
   * Logic for applying a selected template to form fields.
   * Memoizing prevents unnecessary re-renders of the template selector.
   */
  const handleTemplateChange = useCallback(
    (value: any) => {
      formik.setFieldValue('selectedTemplate.id', value?.id ?? '');
      formik.setFieldValue('selectedTemplate.templateName', value?.templateName ?? '');
      formik.setFieldValue('selectedTemplate.subject', value?.subject ?? '');
      formik.setFieldValue('selectedTemplate.message', value?.message ?? value?.body ?? '');
      const legacyPriority = value?.importance_level ?? value?.importanceLevel;
      const templatePriority = activePriorities?.find(
        (item) =>
          item.id === value?.priorityId ||
          (legacyPriority !== undefined &&
            legacyPriority !== null &&
            legacyPriority !== '' &&
            item.legacyLevel === importanceValue(legacyPriority))
      );
      if (templatePriority) applyPriority(templatePriority);
    },
    [activePriorities, applyPriority, formik]
  );

  return {
    templateData,
    isTemplatesLoading,
    activePriorities,
    loadingPriorities: priorities.isFetching,
    priorityLookupFailed: priorities.isError,
    applyPriority,
    handleEditorChange,
    handleTemplateChange,
  };
};
