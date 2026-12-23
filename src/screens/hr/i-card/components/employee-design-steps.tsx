import type { IdentityCardDesignerProps } from 'src/components/identity-card-designer';
import type { AcademicOrganizationSelectOption } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { IdentityCardDesigner } from 'src/components/identity-card-designer';
import { Stack, Alert, Button, MenuItem, TextField, Typography } from '@mui/material';
import { useLazyGetEmployeeICardPhotoQuery } from 'src/redux/hr/employee-icard-template-api';

import {
  employeeCardFields,
  getEmployeeCardPhotoUrl,
  getEmployeeCardPreviewValues,
} from '../employee-card-values';

import type { BuilderState } from '../employee-builder-state';
import type { EmployeeICardRow } from '../i-card-staff-columns';
import type { useEmployeeCardLogo } from '../hooks/use-employee-card-logo';

type DraftProps = {
  state: BuilderState;
  patchState: (patch: Partial<BuilderState>) => void;
  disabled: boolean;
};

export function EmployeeCardTemplateStep({
  state,
  patchState,
  disabled,
  attempted,
  organizations,
  onOrganizationChange,
}: DraftProps & {
  attempted: boolean;
  organizations: AcademicOrganizationSelectOption[];
  onOrganizationChange: (id: string) => void;
}) {
  const missingName = attempted && !state.name.trim();
  return (
    <Stack spacing={2}>
      <FormSectionCard
        title="Staff Professional"
        icon={GlobalIcons.documentIcon}
        descriptionTooltip="Start from the approved staff card, then configure its front, back, and print settings in Designer."
      >
        <Typography variant="body2" color="text.secondary">
          Use the designer to adjust the saved design. Existing templates keep their current layout.
        </Typography>
      </FormSectionCard>
      <ShakingTextField error={missingName}>
        <TextField
          fullWidth
          required
          error={missingName}
          helperText={missingName ? 'Template name is required' : undefined}
          label="Template name"
          value={state.name}
          onChange={(event) => patchState({ name: event.target.value })}
          size="small"
        />
      </ShakingTextField>
      <CustomSelect
        disabled={disabled}
        options={[{ name: 'All organizations', id: 'all' }, ...organizations]}
        label="Organization"
        value={state.organization}
        onChange={(val) => onOrganizationChange(String(Array.isArray(val) ? val[0] : val))}
        labelKey="name"
        valueKey="id"
        formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
      />
    </Stack>
  );
}

type DesignerProps = DraftProps &
  Pick<IdentityCardDesignerProps, 'photoEdits' | 'onPhotoEdit'> & {
    academicYearName?: string;
    logo: ReturnType<typeof useEmployeeCardLogo>;
    handleLogoUpload: React.ChangeEventHandler<HTMLInputElement>;
    previewEmployee?: EmployeeICardRow;
    employees: EmployeeICardRow[];
  };

export function EmployeeCardDesignerStep({
  state,
  patchState,
  disabled,
  logo,
  handleLogoUpload,
  academicYearName,
  employees,
  previewEmployee,
  photoEdits,
  onPhotoEdit,
}: DesignerProps) {
  const [loadRecordPhoto] = useLazyGetEmployeeICardPhotoQuery();
  const photoRecords = employees
    .filter((employee) => employee.thumbnailPicture)
    .map((employee) => ({
      id: employee.id,
      name: employee.fullName || 'Staff',
      values: getEmployeeCardPreviewValues(state, employee, academicYearName),
      load: () => loadRecordPhoto(employee.id).unwrap(),
    }));

  return (
    <IdentityCardDesigner
      photoRecords={photoRecords}
      photoEdits={photoEdits}
      onPhotoEdit={onPhotoEdit}
      brandingContent={
        <FormSectionCard
          title="School Identity"
          icon={GlobalIcons.building}
          descriptionTooltip="Use the organization’s School Identity logo, a custom uploaded logo, or hide the logo. The saved choice applies to both sides."
        >
          {logo.isError && (
            <Alert severity="error" action={<Button onClick={() => logo.retry()}>Retry</Button>}>
              School logo could not be loaded.
            </Alert>
          )}
          <TextField
            select
            disabled={disabled}
            label="School logo setting"
            value={state.logoMode}
            size="small"
            onChange={(event) => patchState({ logoMode: Number(event.target.value) as 0 | 1 | 2 })}
          >
            <MenuItem value={0}>Use School Identity</MenuItem>
            <MenuItem value={1}>Use custom asset</MenuItem>
            <MenuItem value={2}>Do not display</MenuItem>
          </TextField>
          <Button
            size="small"
            component="label"
            variant="outlined"
            disabled={disabled || state.logoMode !== 1}
            startIcon={<Iconify icon="solar:upload-linear" />}
          >
            Upload School Logo
            <input hidden type="file" accept="image/png,image/jpeg" onChange={handleLogoUpload} />
          </Button>
          <TextField
            label="School Name"
            value={state.schoolName}
            onChange={(event) => patchState({ schoolName: event.target.value })}
            size="small"
          />
          <TextField
            label="School Address"
            value={state.schoolAddress}
            onChange={(event) => patchState({ schoolAddress: event.target.value })}
            size="small"
            multiline
            minRows={2}
          />
        </FormSectionCard>
      }
      layout={state.layout}
      onLayoutChange={(layout) =>
        patchState({
          layout,
          width: layout.width,
          height: layout.height,
          orientation: layout.orientation,
          themeColor: layout.themeColor,
          backgroundColor: layout.backgroundColor,
        })
      }
      printSettings={state.printSettings}
      onPrintSettingsChange={(printSettings) => patchState({ printSettings })}
      fields={employeeCardFields}
      values={getEmployeeCardPreviewValues(state, previewEmployee, academicYearName)}
      logoUrl={logo.url}
      photoUrl={getEmployeeCardPhotoUrl(previewEmployee)}
      logoHidden={state.logoMode === 2}
      disabled={disabled}
      backSideEnabled={state.backSideEnabled}
      onBackSideEnabledChange={(backSideEnabled) => patchState({ backSideEnabled })}
      qrCodeEnabled={state.qrCodeEnabled}
      onQrCodeEnabledChange={(qrCodeEnabled) => patchState({ qrCodeEnabled })}
      barcodeEnabled={state.barcodeEnabled}
      onBarcodeEnabledChange={(barcodeEnabled) => patchState({ barcodeEnabled })}
    />
  );
}
