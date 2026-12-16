import type { ReactNode } from 'react';
import type { FormikProps } from 'formik';

import { Fragment } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Grid, TextField } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUpdateRouteDraftMutation } from 'src/redux/transport/vehicle-management/route-planning-api';

import { setupDetailsSchema } from './route-setup-model';
import { getPlanningError } from './route-planning-model';
import { RoutePlanningDrawer } from './route-planning-drawer';

import type { SetupDetails } from './route-setup-model';

const fields = [
  { name: 'routeName', label: 'Route name', required: true, size: 6 },
  { name: 'routeCode', label: 'Route code', required: true, size: 6 },
  { name: 'startPoint', label: 'Start Point', required: true, size: 6 },
  { name: 'endPoint', label: 'End Point', required: true, size: 6 },
  { name: 'description', label: 'Description', required: false, size: 12 },
] as const;

export function RouteDetailsFields<T extends SetupDetails>({
  form,
  serviceDirection,
}: {
  form: FormikProps<T>;
  serviceDirection?: ReactNode;
}) {
  return (
    <FormSectionCard
      title="Route Details"
      icon={GlobalIcons.notebook}
      descriptionTooltip="Use the normal pickup direction when entering the start and end points."
    >
      <Grid container spacing={2}>
        {fields.map(({ name, label, required, size }) => {
          const error =
            form.touched[name] && typeof form.errors[name] === 'string'
              ? form.errors[name]
              : undefined;
          return (
            <Fragment key={name}>
              {name === 'description' && serviceDirection && (
                <Grid size={12}>{serviceDirection}</Grid>
              )}
              <Grid size={{ xs: 12, sm: size }}>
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
                  />
                </ShakingTextField>
              </Grid>
            </Fragment>
          );
        })}
      </Grid>
    </FormSectionCard>
  );
}

export function RouteDetailsDrawer({
  routeId,
  academicMediumId,
  details,
  onSaved,
  onClose,
}: {
  routeId: string;
  academicMediumId: string;
  details: SetupDetails;
  onSaved: (id: string) => void;
  onClose: () => void;
}) {
  const [updateDetails] = useUpdateRouteDraftMutation();
  const form = useFormik({
    initialValues: details,
    validationSchema: setupDetailsSchema,
    onSubmit: async (values) => {
      try {
        const result = await updateDetails({
          routeId,
          academicMediumId,
          body: setupDetailsSchema.cast(values),
        }).unwrap();
        onSaved(result.id);
      } catch (error) {
        shikshaMitraToast.error({
          message: getPlanningError(error, 'Unable to save route details. Try again.'),
        });
      }
    },
  });

  return (
    <RoutePlanningDrawer
      title="Edit Route Details"
      description="Update the route name, code, start point and end point."
      dirty={form.dirty}
      busy={form.isSubmitting}
      submitLabel="Save changes"
      onClose={onClose}
      onSubmit={form.handleSubmit}
    >
      <RouteDetailsFields form={form} />
    </RoutePlanningDrawer>
  );
}
