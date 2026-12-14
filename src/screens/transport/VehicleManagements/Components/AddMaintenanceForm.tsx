'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { DialogScrollContent } from 'src/components/customDialog';
import CustomUpload from 'src/components/custom-upload/custom-upload';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { Grid, Alert, Button, TextField, DialogActions } from '@mui/material';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { useGetServiceTypeOptionsQuery } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';
import { useAddMaintenanceRecordMutation } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { suggestNextServiceDate } from './maintenance-service-date';
import { maintenanceValidationSchema } from './MaintenanceValidationSchema';

interface AddMaintenanceFormProps {
  open: boolean;
  onClose: (e: any, isSubmit: boolean) => void;
  vehicleId: string;
}

interface MaintenanceFormValues {
  serviceType: string[];
  serviceDate: Dayjs | null;
  serviceNotes: string;
  serviceCost: string;
  serviceProvider: string;
  nextServiceDate: Dayjs | null | undefined;
  documents: File[];
}

const initialValues: MaintenanceFormValues = {
  serviceType: [],
  serviceDate: null,
  serviceNotes: '',
  serviceCost: '',
  serviceProvider: '',
  nextServiceDate: undefined,
  documents: [],
};

const AddMaintenanceForm: React.FC<AddMaintenanceFormProps> = ({ open, onClose, vehicleId }) => {
  const { currentMedium } = useSelector((state: RootState) => state.globalState);
  const academicMediumId = currentMedium?.id;
  const [saveFailed, setSaveFailed] = useState(false);
  const [addMaintenanceRecord, { isLoading }] = useAddMaintenanceRecordMutation();
  const {
    currentData: serviceTypes,
    isError: serviceTypesFailed,
    refetch: retryServiceTypes,
  } = useGetServiceTypeOptionsQuery({ academicMediumId }, { skip: !open || !academicMediumId });

  // Undefined follows the suggestion. Null is an explicit choice to leave the date blank.
  const getNextServiceDate = (values: MaintenanceFormValues) =>
    values.nextServiceDate === undefined
      ? suggestNextServiceDate(values.serviceDate, values.serviceType, serviceTypes ?? [])
      : values.nextServiceDate;

  const formik = useFormik({
    initialValues,
    validationSchema: maintenanceValidationSchema,
    validate: (values) => {
      const errors: { serviceType?: string; nextServiceDate?: string } = {};
      if (serviceTypes && values.serviceType.some((name) => !serviceTypes.some((row) => row.name === name))) {
        errors.serviceType = 'Select an active service type.';
      }
      if (
        values.nextServiceDate === undefined &&
        getNextServiceDate(values)?.isBefore(dayjs(), 'day')
      ) {
        errors.nextServiceDate = 'The suggested date has passed. Choose a new date or clear it.';
      }
      return errors;
    },
    onSubmit: async (values) => {
      if (!academicMediumId || !vehicleId || !serviceTypes || serviceTypesFailed) return;

      setSaveFailed(false);
      try {
        // Create FormData to match API specification
        const formData = new FormData();

        // Required fields
        formData.append('serviceType', values.serviceType.join(', ')); // Convert array to comma-separated string
        formData.append('serviceDate', values.serviceDate?.format('YYYY-MM-DD') || '');

        // Optional fields
        const nextServiceDate = getNextServiceDate(values);
        if (nextServiceDate) {
          formData.append('nextServiceDate', nextServiceDate.format('YYYY-MM-DD'));
        }
        if (values.serviceCost) {
          formData.append('cost', values.serviceCost);
        }
        if (values.serviceProvider) {
          formData.append('provider', values.serviceProvider);
        }
        if (values.serviceNotes) {
          formData.append('notes', values.serviceNotes);
        }

        // Append photos array
        if (values.documents && values.documents.length > 0) {
          values.documents.forEach((file: File) => {
            formData.append('photos', file);
          });
        }

        await addMaintenanceRecord({
          vehicleId,
          academicMediumId,
          body: formData,
        }).unwrap();

        shikshaMitraToast.success({
          message: 'Maintenance record added successfully',
        });
        onClose(values, true);
      } catch {
        setSaveFailed(true);
      }
    },
  });

  const nextServiceDate = getNextServiceDate(formik.values);

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <DialogScrollContent>
        <Grid container spacing={3}>
          {(!academicMediumId || saveFailed) && (
            <Grid size={{ xs: 12 }}>
              <Alert severity={!academicMediumId ? 'info' : 'error'} variant="outlined">
                {!academicMediumId
                  ? 'Select an academic medium before adding maintenance.'
                  : 'Could not save the maintenance record. Try submitting again.'}
              </Alert>
            </Grid>
          )}

          <Grid size={{ xs: 12 }}>
            {serviceTypesFailed && (
              <Alert
                severity="error"
                variant="outlined"
                sx={{ mb: 1 }}
                action={<Button onClick={() => retryServiceTypes()}>Retry</Button>}
              >
                Could not load service types.
              </Alert>
            )}
            <ShakingTextField error={!!(formik.touched.serviceType && formik.errors.serviceType)}>
              <CustomSelect
                label="Service Type *"
                multiple
                disabled={!serviceTypes || serviceTypesFailed}
                options={(serviceTypes ?? []).map((row) => ({
                  value: row.name,
                  label: row.name,
                }))}
                name="serviceType"
                value={formik.values.serviceType}
                onChange={(val) => formik.setFieldValue('serviceType', val)}
                formControlProps={{ sx: { minWidth: 275, width: '100%' } }}
                error={!!(formik.touched.serviceType && formik.errors.serviceType)}
                helperText={
                  ((formik.touched.serviceType && formik.errors.serviceType) as string) ||
                  (academicMediumId && !serviceTypes && !serviceTypesFailed
                    ? 'Loading service types…'
                    : '')
                }
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <ShakingTextField error={!!(formik.touched.serviceDate && formik.errors.serviceDate)}>
              <DatePicker
                value={formik.values.serviceDate}
                label="Service Date *"
                onChange={(date) => formik.setFieldValue('serviceDate', date)}
                format="DD-MM-YYYY"
                slotProps={{
                  textField: {
                    fullWidth: true,
                    size: 'small',
                    error: !!(formik.touched.serviceDate && formik.errors.serviceDate),
                    helperText: (formik.touched.serviceDate && formik.errors.serviceDate) as string,
                  },
                }}
              />
            </ShakingTextField>
          </Grid>

          {/* Next Service Due Date */}
          <Grid size={{ xs: 12, md: 6 }}>
            <ShakingTextField
              error={!!(formik.touched.nextServiceDate && formik.errors.nextServiceDate)}
            >
              <DatePicker
                label="Next Service Date"
                value={nextServiceDate}
                onChange={(date) => formik.setFieldValue('nextServiceDate', date)}
                format="DD-MM-YYYY"
                slotProps={{
                  field: { clearable: true },
                  textField: {
                    fullWidth: true,
                    size: 'small',
                    error: !!(formik.touched.nextServiceDate && formik.errors.nextServiceDate),
                    helperText:
                      (formik.touched.nextServiceDate && formik.errors.nextServiceDate) ||
                      (formik.values.nextServiceDate === undefined && nextServiceDate
                        ? 'Suggested from the shortest service interval. You can change this date.'
                        : undefined),
                  },
                }}
              />
            </ShakingTextField>
          </Grid>

          {/* Service Cost & Provider */}
          <Grid size={{ xs: 12, md: 6 }}>
            <ShakingTextField error={!!(formik.touched.serviceCost && formik.errors.serviceCost)}>
              <NumericFormatCustom
                size="small"
                label="Service Cost"
                name="serviceCost"
                value={formik.values.serviceCost}
                onChange={formik.handleChange}
                fullWidth
                error={!!(formik.touched.serviceCost && formik.errors.serviceCost)}
                helperText={(formik.touched.serviceCost && formik.errors.serviceCost) as string}
              />
            </ShakingTextField>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <ShakingTextField
              error={!!(formik.touched.serviceProvider && formik.errors.serviceProvider)}
            >
              <TextField
                name="serviceProvider"
                value={formik.values.serviceProvider}
                onChange={formik.handleChange}
                fullWidth
                label="Service Provider"
                size="small"
                error={!!(formik.touched.serviceProvider && formik.errors.serviceProvider)}
                helperText={
                  (formik.touched.serviceProvider && formik.errors.serviceProvider) as string
                }
              />
            </ShakingTextField>
          </Grid>

          {/* Service Notes */}
          <Grid size={{ xs: 12 }}>
            <ShakingTextField error={!!(formik.touched.serviceNotes && formik.errors.serviceNotes)}>
              <TextField
                name="serviceNotes"
                label="Service Notes"
                value={formik.values.serviceNotes}
                onChange={formik.handleChange}
                fullWidth
                multiline
                rows={3}
                size="small"
                error={!!(formik.touched.serviceNotes && formik.errors.serviceNotes)}
                helperText={(formik.touched.serviceNotes && formik.errors.serviceNotes) as string}
              />
            </ShakingTextField>
          </Grid>

          {/* Upload Photos */}
          <Grid size={{ xs: 12 }}>
            <CustomUpload
              multiple
              previewCount={6}
              onChange={(files) => {
                formik.setFieldValue('documents', files);
              }}
              value={formik.values.documents}
              label="Upload photos of maintenance"
              outputFormat="file"
            />
          </Grid>
        </Grid>
      </DialogScrollContent>

      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          variant="outlined"
          size="small"
          onClick={() => onClose(null, false)}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <Button
          startIcon={<Iconify icon="mdi:content-save" width={16} height={16} />}
          type="submit"
          size="small"
          variant="contained"
          disabled={formik.isSubmitting || isLoading || !vehicleId || !academicMediumId || !serviceTypes || serviceTypesFailed}
          onClick={(e: any) => {
            formik.handleSubmit(e);
          }}
        >
          {isLoading ? 'Submitting...' : 'Submit'}
        </Button>
      </DialogActions>
    </BackPopUpChecked>
  );
};

export default AddMaintenanceForm;
