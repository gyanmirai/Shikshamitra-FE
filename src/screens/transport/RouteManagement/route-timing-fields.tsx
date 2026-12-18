import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { getIn } from 'formik';
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { hasGrantedPermission } from 'src/utils/permissions';
import ShakingTextField from 'src/components/shaking-text-field';
import { transportPermissions } from 'src/constants/transport-menu';
import { useGetVehicleOptionsQuery } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { getPlanningError } from './route-planning-model';

import type { TripVehicleOption } from './route-planning-model';

export const operatingDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fieldError<T>(form: FormikProps<T>, name: string) {
  const error = getIn(form.errors, name);
  return getIn(form.touched, name) && typeof error === 'string' ? error : undefined;
}

export function TripTimeField<T>({
  form,
  name,
  label,
  required,
  disabled,
  ampm = false,
}: {
  form: FormikProps<T>;
  name: string;
  label: string;
  required?: boolean;
  disabled?: boolean;
  ampm?: boolean;
}) {
  const value = getIn(form.values, name) as string;
  const error = fieldError(form, name);
  return (
    <ShakingTextField error={Boolean(error)}>
      <TimePicker
        label={label}
        name={name}
        ampm={ampm}
        value={value ? dayjs(`2000-01-01T${value}`) : null}
        disabled={disabled}
        onChange={(date) => {
          if (date === null) form.setFieldValue(name, '');
          else form.setFieldValue(name, date.isValid() ? date.format('HH:mm') : 'invalid');
        }}
        slotProps={{
          field: { clearable: !required },
          textField: {
            required,
            fullWidth: true,
            size: 'small',
            error: Boolean(error),
            helperText: error,
            onBlur: () => form.setFieldTouched(name),
          },
        }}
      />
    </ShakingTextField>
  );
}

const emptyVehicleOptions: TripVehicleOption[] = [];

export function useTripVehicleOptions(academicMediumId: string, enabled = true) {
  const canView = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportPermissions.vehicleManagement)
  );
  const query = useGetVehicleOptionsQuery(
    { academicMediumId, onlyAssignable: false },
    { skip: !enabled || !academicMediumId || !canView }
  );
  useEffect(() => {
    if (enabled && canView && query.error) {
      shikshaMitraToast.error({
        message: getPlanningError(query.error, 'Unable to load vehicle options. Try again.'),
        dedupeKey: 'transport-schedule-vehicle-options',
      });
    }
  }, [canView, enabled, query.error]);
  const options: TripVehicleOption[] = query.currentData ?? emptyVehicleOptions;
  return { ...query, canView, options };
}
