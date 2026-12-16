'use client';

import type { RootState } from 'src/redux/store';

import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, DialogActions } from '@mui/material';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { useGetServiceTypeOptionsQuery } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';
import { useAddMaintenanceRecordMutation } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import MaintenanceRecordFields from './MaintenanceRecordFields';
import { maintenanceValidationSchema } from './MaintenanceValidationSchema';
import {
  buildMaintenanceRecord,
  maintenanceInitialValues,
  validateMaintenanceSelection,
} from './maintenance-record-form';

type Props = {
  open: boolean;
  onClose: (e: unknown, isSubmit: boolean) => void;
  vehicleId: string;
};

export default function AddMaintenanceForm({ open, onClose, vehicleId }: Props) {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const [addMaintenanceRecord, { isLoading }] = useAddMaintenanceRecordMutation();
  const options = useGetServiceTypeOptionsQuery(
    { academicMediumId },
    { skip: !open || !academicMediumId }
  );
  const serviceTypes = options.currentData;
  const formik = useFormik({
    initialValues: maintenanceInitialValues,
    validationSchema: maintenanceValidationSchema,
    validate: (values) => validateMaintenanceSelection(values, serviceTypes),
    onSubmit: async (values) => {
      if (!academicMediumId || !vehicleId || !serviceTypes || options.isError) return;
      try {
        await addMaintenanceRecord({
          vehicleId,
          academicMediumId,
          body: buildMaintenanceRecord(values, serviceTypes),
        }).unwrap();
        shikshaMitraToast.success({ message: 'Maintenance record added successfully' });
        onClose(values, true);
      } catch {
        shikshaMitraToast.error({ message: 'Could not save the maintenance record. Try again.' });
      }
    },
  });
  const busy = formik.isSubmitting || isLoading;

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <DialogScrollContent>
        <Stack spacing={2}>
          {!academicMediumId && (
            <Alert severity="info">Select an academic medium before adding maintenance.</Alert>
          )}
          <MaintenanceRecordFields
            values={formik.values}
            errors={formik.errors}
            touched={formik.touched}
            options={options}
            onChange={formik.setFieldValue}
          />
        </Stack>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          variant="outlined"
          size="small"
          disabled={busy}
          onClick={() => onClose(null, false)}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <Button
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          type="submit"
          size="small"
          variant="contained"
          loading={busy}
          disabled={!vehicleId || !academicMediumId || !serviceTypes || options.isError}
          onClick={() => formik.handleSubmit()}
        >
          Submit
        </Button>
      </DialogActions>
    </BackPopUpChecked>
  );
}
