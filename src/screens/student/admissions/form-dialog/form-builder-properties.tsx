import type { FormikProps } from 'formik';
import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Stack from '@mui/material/Stack';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import Typography from '@mui/material/Typography';
import { useId, useState, useEffect } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import { FormSectionCard } from 'src/components/form-section-card';

import { FormFieldCoreFields } from './form-field-core-fields';
import { isLockedInquiryField } from './inquiry-default-fields';
import { FormFieldAdvancedFields } from './form-field-advanced-fields';
import { FormFieldLocationSettings } from './form-field-location-settings';
import { FieldPropertiesHeader } from './components/field-properties-header';
import { FieldGuidanceSettings } from './components/field-guidance-settings';

import type { BuilderNavigationRequest } from './types/builder-navigation';

type Props = {
  formik: FormikProps<CreateUpdateAdmissionForm>;
  selectedLocation: { sectionIndex: number; fieldIndex: number } | null;
  navigationRequest?: BuilderNavigationRequest;
  linkedFieldReason?: string;
  labelDraft?: string;
  onLabelDraftChange?: (value?: string) => void;
};

const SETTINGS_TABS = [
  { value: 'basic', label: 'Basic', icon: GlobalIcons.academicFieldSettings },
  { value: 'rules', label: 'Rules', icon: GlobalIcons.prerequisites },
] as const;

export function FormBuilderProperties({
  formik,
  selectedLocation,
  navigationRequest,
  linkedFieldReason,
  labelDraft,
  onLabelDraftChange,
}: Props) {
  const settingsId = useId();
  const [activeTab, setActiveTab] = useState<'basic' | 'rules'>('basic');
  const section = selectedLocation
    ? formik.values.sections[selectedLocation.sectionIndex]
    : undefined;
  const field = selectedLocation ? section?.fields[selectedLocation.fieldIndex] : undefined;
  const selectedFieldId = field?.id;
  const locked = Boolean(
    field &&
    isLockedInquiryField(formik.values.purpose, field, formik.values.coreFieldPolicyVersion)
  );
  const displayedTab = locked ? 'basic' : activeTab;
  const panelId = `${settingsId}-${displayedTab}-panel`;
  const property =
    navigationRequest?.target.kind === 'field'
      ? navigationRequest.target.settingPath?.split('.').at(-1)
      : undefined;
  const requestedTab =
    !locked &&
    property &&
    ['visibilityRuleJson', 'requiredRuleJson', 'validationJson'].includes(property)
      ? 'rules'
      : 'basic';
  useEffect(() => {
    if (navigationRequest?.target.kind === 'field') setActiveTab(requestedTab);
  }, [navigationRequest, requestedTab]);
  useEffect(() => {
    if (
      navigationRequest?.target.kind !== 'field' ||
      navigationRequest.target.fieldId !== selectedFieldId ||
      displayedTab !== requestedTab
    )
      return undefined;
    const frame = requestAnimationFrame(() => {
      const panel = document.getElementById(panelId);
      if (!panel) return;
      const labelNames =
        property === 'visibilityRuleJson'
          ? ['Compatibility rule', 'Show field when']
          : property === 'optionsJson'
            ? ['Compatibility value', 'Option 1']
            : property === 'fieldType'
              ? ['Field type']
              : property === 'validationJson'
                ? ['Country field', 'State field']
                : ['Field label'];
      const label = [...panel.querySelectorAll('label')].find((item) =>
        labelNames.some((name) => item.textContent?.replace(/\s*\*$/, '').trim() === name)
      );
      const labelledControl = label?.htmlFor ? document.getElementById(label.htmlFor) : undefined;
      const choiceAction =
        property === 'optionsJson'
          ? [...panel.querySelectorAll('button')].find(
              (button) => button.textContent?.trim() === 'Add choice'
            )
          : undefined;
      const repairAction =
        property === 'fieldType'
          ? [...panel.querySelectorAll('button')].find(
              (button) => !button.disabled && button.textContent?.trim().startsWith('Restore ')
            )
          : undefined;
      const control =
        repairAction ??
        labelledControl ??
        choiceAction ??
        panel.querySelector<HTMLElement>(
          'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), [role="combobox"]:not([aria-disabled="true"]), button:not(:disabled)'
        );
      control?.scrollIntoView?.({ block: 'nearest' });
      control?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [navigationRequest, panelId, property, requestedTab, displayedTab, selectedFieldId]);
  if (!selectedLocation || !field) {
    return (
      <Stack sx={{ height: 1, p: 2, bgcolor: 'background.paper' }}>
        <Typography variant="subtitle1">Field Settings</Typography>
        <Stack
          spacing={1}
          alignItems="center"
          justifyContent="center"
          sx={{ flex: 1, py: 4, textAlign: 'center' }}
        >
          <Box sx={{ display: 'flex', p: 2, bgcolor: 'action.hover', borderRadius: 2, mb: 0.5 }}>
            <Iconify
              icon="mdi:cursor-default-click-outline"
              width={32}
              sx={{ color: 'text.secondary' }}
            />
          </Box>
          <Typography variant="subtitle2">Choose a Field to Customize</Typography>
          <Typography variant="body2" color="text.secondary">
            Select any field in your form to change its label, make it required, or add
            instructions.
          </Typography>
          <Typography variant="caption" color="text.secondary">
            New fields are selected automatically.
          </Typography>
        </Stack>
      </Stack>
    );
  }
  const settingsProps = { formik, ...selectedLocation, linkedFieldReason };
  return (
    <Stack sx={{ height: 1, minHeight: 0, bgcolor: 'background.paper' }}>
      <FieldPropertiesHeader field={field} sectionName={section?.name} />
      {!locked && (
        <CustomTabs
          density="compact"
          guardUnsavedChanges={false}
          value={displayedTab}
          onChange={(_, value: 'basic' | 'rules') => setActiveTab(value)}
          variant="fullWidth"
          aria-label="Field Settings Categories"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          {SETTINGS_TABS.map(({ value, label, icon }) => (
            <Tab
              key={value}
              value={value}
              label={label}
              icon={<Iconify icon={icon} width={20} aria-hidden="true" />}
              iconPosition="start"
              id={`${settingsId}-${value}-tab`}
              aria-controls={`${settingsId}-${value}-panel`}
            />
          ))}
        </CustomTabs>
      )}
      <Scrollbar fillContent sx={{ flex: 1, minHeight: 0 }}>
        <Stack
          key={field.id}
          role={locked ? undefined : 'tabpanel'}
          id={panelId}
          aria-labelledby={locked ? undefined : `${settingsId}-${displayedTab}-tab`}
          spacing={1.5}
          sx={{ p: 1.5, bgcolor: 'background.neutral' }}
        >
          {displayedTab === 'basic' && (
            <>
              <FormFieldCoreFields
                {...settingsProps}
                labelDraft={labelDraft}
                onLabelDraftChange={onLabelDraftChange}
              />
              {!locked && (
                <FormSectionCard
                  title="More Options"
                  icon={GlobalIcons.admissionDetails}
                  descriptionTooltip="Set a hint, a default answer, or make the field read-only."
                  sx={{ minWidth: 0 }}
                >
                  <FieldGuidanceSettings {...settingsProps} />
                </FormSectionCard>
              )}
            </>
          )}
          {displayedTab === 'rules' && (
            <>
              <FormFieldLocationSettings {...settingsProps} />
              <FormFieldAdvancedFields {...settingsProps} />
            </>
          )}
        </Stack>
      </Scrollbar>
    </Stack>
  );
}
