import type { FormikErrors, FormikTouched } from 'formik';
import type { useGetServiceTypeOptionsQuery } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { DatePicker } from '@mui/x-date-pickers';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Grid, Alert, Stack, Button, TextField } from '@mui/material';
import CustomUpload from 'src/components/custom-upload/custom-upload';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import { getNextServiceDate } from './maintenance-record-form';

import type { MaintenanceFormValues } from './maintenance-record-form';

type Props = {
  values: MaintenanceFormValues;
  errors?: FormikErrors<MaintenanceFormValues>;
  touched?: FormikTouched<MaintenanceFormValues>;
  options: ReturnType<typeof useGetServiceTypeOptionsQuery>;
  onChange: <K extends keyof MaintenanceFormValues>(
    field: K,
    value: MaintenanceFormValues[K]
  ) => void;
  prefix?: string;
};

export default function MaintenanceRecordFields({
  values,
  errors,
  touched,
  options,
  onChange,
  prefix = '',
}: Props) {
  const serviceTypes = options.currentData;
  const nextServiceDate = getNextServiceDate(values, serviceTypes);
  const fieldSize = { xs: 12, sm: 6 } as const;

  const fieldProps = (field: keyof MaintenanceFormValues) => {
    const error = touched?.[field] ? errors?.[field] : undefined;
    return {
      name: `${prefix}${field}`,
      fullWidth: true,
      size: 'small' as const,
      error: Boolean(error),
      helperText: typeof error === 'string' ? error : undefined,
    };
  };

  return (
    <Stack spacing={2}>
      <FormSectionCard
        title="Service Details"
        icon="mdi:wrench-outline"
        descriptionTooltip="Record the work performed and the next service date if known."
      >
        <Grid container spacing={2}>
          {options.isError && (
            <Grid size={12}>
              <Alert
                severity="error"
                action={
                  <Button size="small" color="inherit" onClick={() => options.refetch()}>
                    Retry
                  </Button>
                }
              >
                Could not load service types.
              </Alert>
            </Grid>
          )}
          {!options.isError && serviceTypes?.length === 0 && (
            <Grid size={12}>
              <Alert severity="info">No active service types are configured.</Alert>
            </Grid>
          )}
          <Grid size={fieldSize}>
            <ShakingTextField error={fieldProps('serviceType').error}>
              <CustomSelect
                {...fieldProps('serviceType')}
                label="Service Type *"
                multiple
                disabled={!serviceTypes?.length || options.isError}
                options={(serviceTypes ?? []).map((row: { name: string }) => ({
                  value: row.name,
                  label: row.name,
                }))}
                value={values.serviceType}
                onChange={(value) => onChange('serviceType', value as string[])}
                helperText={
                  fieldProps('serviceType').helperText ||
                  (options.isFetching && !serviceTypes ? 'Loading service types…' : undefined)
                }
              />
            </ShakingTextField>
          </Grid>
          <Grid size={fieldSize}>
            <ShakingTextField error={fieldProps('serviceDate').error}>
              <DatePicker
                value={values.serviceDate}
                label="Service Date *"
                onChange={(date) => onChange('serviceDate', date)}
                format="DD-MM-YYYY"
                slotProps={{ textField: fieldProps('serviceDate') }}
              />
            </ShakingTextField>
          </Grid>
          <Grid size={fieldSize}>
            <ShakingTextField error={fieldProps('nextServiceDate').error}>
              <DatePicker
                label="Next Service Date"
                value={nextServiceDate}
                onChange={(date) => onChange('nextServiceDate', date)}
                format="DD-MM-YYYY"
                slotProps={{
                  field: { clearable: true },
                  textField: {
                    ...fieldProps('nextServiceDate'),
                    helperText:
                      fieldProps('nextServiceDate').helperText ||
                      (values.nextServiceDate === undefined && nextServiceDate
                        ? 'Suggested from the shortest service interval. You can change this date.'
                        : undefined),
                  },
                }}
              />
            </ShakingTextField>
          </Grid>
          <Grid size={fieldSize}>
            <TextField
              {...fieldProps('serviceProvider')}
              value={values.serviceProvider}
              onChange={(event) => onChange('serviceProvider', event.target.value)}
              label="Workshop / mechanic"
            />
          </Grid>
          <Grid size={fieldSize}>
            <ShakingTextField error={fieldProps('serviceCost').error}>
              <NumericFormatCustom
                {...fieldProps('serviceCost')}
                label="Service cost"
                value={values.serviceCost}
                valueIsNumericString
                roundToWholeRupees={false}
                decimalScale={2}
                onValueChange={({ value }, { source }) => {
                  if (source === 'event') onChange('serviceCost', value);
                }}
              />
            </ShakingTextField>
          </Grid>
          <Grid size={fieldSize}>
            <TextField
              {...fieldProps('serviceNotes')}
              label="Service notes"
              value={values.serviceNotes}
              onChange={(event) => onChange('serviceNotes', event.target.value)}
              multiline
              minRows={2}
            />
          </Grid>
        </Grid>
      </FormSectionCard>
      <FormSectionCard
        title="Photos"
        icon="mdi:image-outline"
        descriptionTooltip="Attach optional photos from this service."
      >
        <CustomUpload
          multiple
          previewCount={6}
          onChange={(files) =>
            onChange(
              'documents',
              files.filter((file): file is File => file instanceof File)
            )
          }
          value={values.documents}
          label="Upload photos"
          outputFormat="file"
          error={fieldProps('documents').error}
          helperText={fieldProps('documents').helperText}
        />
      </FormSectionCard>
    </Stack>
  );
}
