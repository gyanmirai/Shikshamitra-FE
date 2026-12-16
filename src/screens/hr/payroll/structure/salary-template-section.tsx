import type { Ref, ReactNode } from 'react';
import type { SalaryTemplate } from 'src/redux/hr/salary-template-api';

import { useId } from 'react';
import { FormSectionCard } from 'src/components/form-section-card';
import { HrSetupLink, HrSetupRefresh } from 'src/screens/hr/recovery/hr-setup-controls';
import {
  Grid,
  Stack,
  Alert,
  Button,
  Select,
  MenuItem,
  Typography,
  InputLabel,
  FormControl,
} from '@mui/material';

type Props = {
  hidden: boolean;
  guidedSetup: boolean;
  selectedTemplate?: SalaryTemplate;
  templates: SalaryTemplate[];
  templateChangeRequired: boolean;
  templateLookupReady: boolean;
  canManage: boolean;
  busy: boolean;
  refreshSetup: () => Promise<void>;
  onAccept: () => void;
  chooseTemplate: (id: string) => void;
  salaryFields: Ref<HTMLDivElement>;
  children: ReactNode;
};

export function SalaryTemplateSection({
  hidden,
  guidedSetup,
  selectedTemplate,
  templates,
  templateChangeRequired,
  templateLookupReady,
  canManage,
  busy,
  refreshSetup,
  onAccept,
  chooseTemplate,
  salaryFields,
  children,
}: Props) {
  const selectedVersion = selectedTemplate?.editableVersion;
  const salaryTemplateLabelId = useId();
  return (
    <FormSectionCard
      icon="solar:wallet-money-bold"
      title="Salary Details"
      descriptionTooltip="Preview a full month before saving. Attendance and monthly adjustments are applied in Run Payroll."
      sx={{ display: hidden ? 'none' : undefined }}
      contentSpacing={3}
    >
      {!selectedVersion && (
        <Alert severity="warning">
          The selected salary template is no longer available. Choose an active template before
          previewing or saving.
        </Alert>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        {(!guidedSetup || !selectedVersion || templateChangeRequired) && (
          <HrSetupLink setup="templates" disabled={busy} />
        )}
        <HrSetupRefresh refresh={refreshSetup} disabled={busy} />
      </Stack>
      {templateChangeRequired && (
        <Alert
          severity="warning"
          action={
            <Button size="small" onClick={onAccept}>
              Use current template
            </Button>
          }
        >
          This salary was saved with an earlier template version. Using the current template may
          change its earnings breakdown.
        </Alert>
      )}
      <Grid
        ref={salaryFields}
        data-salary-details
        tabIndex={-1}
        aria-label="Salary details fields"
        container
        columnSpacing={2}
        rowSpacing={3}
      >
        <Grid size={{ xs: 12, sm: 6 }}>
          <FormControl fullWidth size="small" disabled={!canManage || busy || !templateLookupReady}>
            <InputLabel id={salaryTemplateLabelId}>Salary template</InputLabel>
            <Select
              labelId={salaryTemplateLabelId}
              label="Salary template"
              value={selectedTemplate?.id || ''}
              onChange={(event) => chooseTemplate(event.target.value)}
            >
              {templates.map((template) => (
                <MenuItem key={template.id} value={template.id}>
                  {template.name}
                  {template.isDefault ? ' (School default)' : ''}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {selectedTemplate?.description && (
            <Typography variant="caption" color="text.secondary">
              {selectedTemplate.description}
            </Typography>
          )}
          {selectedVersion?.versionNumber && (
            <Typography variant="caption" color="text.secondary" display="block">
              Template version {selectedVersion.versionNumber}. This staff salary keeps its own
              agreed amount and effective month.
            </Typography>
          )}
        </Grid>
        {children}
      </Grid>
    </FormSectionCard>
  );
}
