import type {
  AdmissionFormPurpose,
  AdmissionFormFieldType,
  AdmissionFormSystemFieldMetadata,
} from 'src/redux/student/admissions/admission-forms-api';

import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useId, useState } from 'react';
import Stack from '@mui/material/Stack';

import { CLASS_SELECTOR_PRESET } from './academic-class-selector';
import { CustomFieldPalette } from './components/custom-field-palette';
import { StudentFieldPalette } from './components/student-field-palette';

import type { AdmissionFieldPreset } from './form-field-presets';

type Props = {
  purpose?: AdmissionFormPurpose;
  systemFields: AdmissionFormSystemFieldMetadata[];
  usedBindings?: readonly string[];
  onViewExisting?: (binding: string) => void;
  targetLabel?: string;
  loading?: boolean;
  error?: boolean;
  onAddField: (
    fieldType: AdmissionFormFieldType,
    systemBinding?: string,
    preset?: AdmissionFieldPreset
  ) => void;
  onAddGroupSection?: (name: string, fields: AdmissionFormSystemFieldMetadata[]) => void;
  canRemoveGroupSection?: (fields: AdmissionFormSystemFieldMetadata[]) => boolean;
  onRemoveGroupSection?: (name: string, fields: AdmissionFormSystemFieldMetadata[]) => void;
};

export function FormBuilderPalette({
  purpose,
  systemFields,
  usedBindings,
  onViewExisting,
  targetLabel,
  loading,
  error,
  onAddField,
  onAddGroupSection,
  canRemoveGroupSection,
  onRemoveGroupSection,
}: Props) {
  const availableSystemFields = systemFields.filter(
    (field) => purpose === 0 || !field.key.toLowerCase().startsWith('inquiry.')
  );
  const tabId = useId();
  const [activeTab, setActiveTab] = useState<'system' | 'custom'>('system');
  return (
    <Stack sx={{ flex: 1, minHeight: 0, p: 1.5, bgcolor: 'background.paper' }}>
      <Tabs
        value={activeTab}
        variant="fullWidth"
        aria-label="Field Library"
        onChange={(_, value: 'system' | 'custom') => setActiveTab(value)}
        sx={{ minHeight: 44, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab
          value="system"
          label="Student Fields"
          id={`${tabId}-system`}
          aria-controls={`${tabId}-panel-system`}
          sx={{ minHeight: 44 }}
        />
        <Tab
          value="custom"
          label="Custom Fields"
          id={`${tabId}-custom`}
          aria-controls={`${tabId}-panel-custom`}
          sx={{ minHeight: 44 }}
        />
      </Tabs>
      {(['system', 'custom'] as const).map((tab) => (
        <Stack
          key={tab}
          role="tabpanel"
          id={`${tabId}-panel-${tab}`}
          aria-labelledby={`${tabId}-${tab}`}
          spacing={tab === 'system' ? 1 : 0.75}
          sx={{ display: activeTab === tab ? 'flex' : 'none', flex: 1, minHeight: 0, pt: 1 }}
        >
          {tab === 'system' ? (
            <StudentFieldPalette
              fields={availableSystemFields}
              usedBindings={usedBindings}
              loading={loading}
              error={error}
              onAdd={(field) => onAddField(field.fieldType, field.key)}
              onAddSection={onAddGroupSection}
              canRemoveSection={canRemoveGroupSection}
              onRemoveSection={onRemoveGroupSection}
              onAddClassSelector={() => onAddField(6, undefined, CLASS_SELECTOR_PRESET)}
            />
          ) : (
            <CustomFieldPalette
              onAddField={onAddField}
              onViewExisting={onViewExisting}
              systemFields={availableSystemFields}
              usedBindings={usedBindings}
            />
          )}
        </Stack>
      ))}
    </Stack>
  );
}
