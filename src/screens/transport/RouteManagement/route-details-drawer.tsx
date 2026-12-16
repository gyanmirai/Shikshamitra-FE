import type { ReactNode } from 'react';
import type { FormikProps } from 'formik';

import { GlobalIcons } from 'src/utils/icons';
import { Grid, TextField } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';

import type { SetupDetails } from './route-setup-model';

const identityFields = [
  { name: 'routeName', label: 'Route name', required: true, size: 6 },
  { name: 'routeCode', label: 'Route code', required: true, size: 6 },
] as const;
const legacyEndpoints = [
  { name: 'startPoint', label: 'Start Point', required: true, size: 6 },
  { name: 'endPoint', label: 'End Point', required: true, size: 6 },
] as const;
const descriptionField = {
  name: 'description',
  label: 'Description',
  required: false,
  size: 12,
} as const;
type DetailsField =
  (typeof identityFields)[number] | (typeof legacyEndpoints)[number] | typeof descriptionField;

export function RouteDetailsFields<T extends SetupDetails>({
  form,
  serviceDirection,
  endpoints,
  legacyEndpointsReadOnly,
}: {
  form: FormikProps<T>;
  serviceDirection?: ReactNode;
  endpoints?: ReactNode;
  legacyEndpointsReadOnly?: boolean;
}) {
  function renderField({ name, label, required, size }: DetailsField) {
    const error =
      form.touched[name] && typeof form.errors[name] === 'string' ? form.errors[name] : undefined;
    return (
      <Grid key={name} size={{ xs: 12, sm: size }}>
        <ShakingTextField error={Boolean(error)}>
          <TextField
            {...form.getFieldProps(name)}
            label={label}
            size="small"
            fullWidth
            required={required}
            multiline={name === 'description'}
            minRows={name === 'description' ? 2 : undefined}
            error={Boolean(error)}
            helperText={error as string | undefined}
            slotProps={{
              input: {
                readOnly: legacyEndpointsReadOnly && (name === 'startPoint' || name === 'endPoint'),
              },
            }}
          />
        </ShakingTextField>
      </Grid>
    );
  }

  return (
    <FormSectionCard
      title="Route Details"
      icon={GlobalIcons.notebook}
      descriptionTooltip={
        endpoints
          ? 'Choose the start and end points for each service direction.'
          : 'Use the normal pickup direction when entering the start and end points.'
      }
    >
      <Grid container spacing={2}>
        {identityFields.map(renderField)}
        {serviceDirection && <Grid size={12}>{serviceDirection}</Grid>}
        {endpoints ? <Grid size={12}>{endpoints}</Grid> : legacyEndpoints.map(renderField)}
        {renderField(descriptionField)}
      </Grid>
    </FormSectionCard>
  );
}
