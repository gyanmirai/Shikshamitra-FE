'use client';

import type { FormEvent } from 'react';

import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useRef, useState, useEffect, useCallback } from 'react';
import ShakingTextField from 'src/components/shaking-text-field';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Avatar, Button, Typography, DialogActions } from '@mui/material';
import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';
import { useGetVehicleOptionsQuery } from 'src/redux/transport/vehicle-management/vehicle-management-api';
import { useAssignVehicleToRouteMutation } from 'src/redux/transport/vehicle-management/route-management-api';
import {
  useGetStaffOptionsQuery,
  useGetAvailableRoutesQuery,
  useGetTransportStaffEmployeeDocumentsQuery,
} from 'src/redux/transport/vehicle-management/driver-conductor-api';

import { assignRouteValidationSchema } from './DriverManagementValidation';
import { getAssignRouteInitialValues } from './DriverManagementInitialValues';

import type { IDriverConductor, IAssignRouteFormProps } from './type';

function useAssignmentWarning(
  academicMediumId: string,
  staffId: string,
  name: string,
  staff?: IDriverConductor
) {
  const query = useGetTransportStaffEmployeeDocumentsQuery(
    { academicMediumId, staffId },
    { skip: !staffId }
  );
  const announced = useRef(new Set<string>());
  const { currentData, isError } = query;
  const notify = useCallback(
    (submitting: boolean) => {
      if (!staffId || announced.current.has(staffId)) return;

      const missing =
        currentData?.documents.filter(
          (document) => document.isRequired && document.status === 'Missing'
        ) ?? [];
      const expired = (currentData?.licenceStatus ?? staff?.licenceStatus) === 'Expired';
      const pending = !currentData && staff?.documentStatus === 'Pending';
      const unavailable = !currentData && (isError || submitting);
      if (!missing.length && !expired && !pending && !unavailable) return;
      if (!currentData && !isError && !submitting) return;

      const reasons = [
        expired ? 'The driving licence has expired.' : '',
        missing.length === 1 ? `Missing document: ${missing[0].name}.` : '',
        missing.length > 1 ? `${missing.length} required documents are missing.` : '',
        pending ? 'Required documents are pending.' : '',
        unavailable && !pending ? 'Document status could not be confirmed.' : '',
      ].filter(Boolean);

      announced.current.add(staffId);
      shikshaMitraToast.warning({
        message: `${name}. ${reasons.join(' ')} You can still assign this route.`,
      });
    },
    [currentData, isError, name, staff?.documentStatus, staff?.licenceStatus, staffId]
  );

  useEffect(() => notify(false), [notify]);
  return notify;
}

export default function AssignRouteForm({
  onClose,
  driverData,
  academicMediumId,
}: IAssignRouteFormProps) {
  const routes = useGetAvailableRoutesQuery({ academicMediumId });
  const vehicles = useGetVehicleOptionsQuery({ academicMediumId, onlyAssignable: true });
  const conductors = useGetStaffOptionsQuery({ academicMediumId, role: 1, onlyAssignable: true });
  const [assignVehicleToRoute, { isLoading }] = useAssignVehicleToRouteMutation();
  const closing = useRef(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const form = useFormik({
    initialValues: getAssignRouteInitialValues(driverData),
    validationSchema: assignRouteValidationSchema,
    onSubmit: async (values) => {
      if (closing.current) return;
      closing.current = true;
      try {
        warnDriver(true);
        warnConductor(true);
        await assignVehicleToRoute({
          routeId: values.selectedRoute,
          academicMediumId,
          body: {
            vehicleId: values.selectedVehicle,
            driverStaffId: driverData.id,
            conductorStaffId: values.selectedConductor || null,
          },
        }).unwrap();
        shikshaMitraToast.success({ message: `Route assigned to ${driverData.name}.` });
        onClose();
      } catch (error) {
        const { detail } = parseApiProblemDetail(error);
        shikshaMitraToast.error({
          message: isGenericApiProblemMessage(detail)
            ? 'Unable to assign the route. Try again.'
            : detail,
        });
      } finally {
        closing.current = false;
      }
    },
  });

  const selectedConductor = (conductors.currentData ?? []).find(
    (option: { value: string }) => option.value === form.values.selectedConductor
  );
  const warnDriver = useAssignmentWarning(
    academicMediumId,
    driverData.id,
    driverData.name,
    driverData
  );
  const warnConductor = useAssignmentWarning(
    academicMediumId,
    form.values.selectedConductor,
    selectedConductor?.name || selectedConductor?.label || 'Selected conductor'
  );
  const busy = form.isSubmitting || isLoading;

  const requestClose = useCallback(() => {
    if (busy) return;
    if (form.dirty) setConfirmDiscard(true);
    else onClose();
  }, [busy, form.dirty, onClose]);

  function renderSelect(
    field: 'selectedRoute' | 'selectedVehicle' | 'selectedConductor',
    label: string,
    options: { label: string; value: string }[],
    query: { isFetching: boolean; isError: boolean; refetch: () => unknown },
    required = true
  ) {
    const error = form.touched[field] ? form.errors[field] : undefined;
    const helper = error || (query.isFetching && !options.length ? 'Loading options…' : undefined);
    return (
      <Stack spacing={0.5}>
        <ShakingTextField error={Boolean(error)}>
          <CustomSelect
            name={field}
            size="small"
            label={label}
            value={form.values[field]}
            options={required ? options : [{ label: 'No conductor', value: '' }, ...options]}
            helperText={helper}
            formControlProps={{ fullWidth: true, required }}
            error={Boolean(error)}
            disabled={busy || (query.isFetching && !options.length)}
            onChange={(value) => form.setFieldValue(field, value)}
          />
        </ShakingTextField>
        {query.isError ? (
          <Button
            size="small"
            onClick={() => query.refetch()}
            disabled={busy}
            sx={{ alignSelf: 'flex-start' }}
          >
            Retry loading {label.toLowerCase()} options
          </Button>
        ) : (
          !query.isFetching &&
          !options.length && (
            <Typography variant="caption" color="text.secondary">
              No {label.toLowerCase()} options available.
            </Typography>
          )
        )}
      </Stack>
    );
  }

  return (
    <>
      <CustomDialog
        open
        title="Assign Route"
        titleInfo="Select a route, a vehicle and an optional conductor for this driver."
        maxWidth="xs"
        disableClose={busy}
        guardUnsavedChanges={false}
        handleClose={requestClose}
        formProps={{
          noValidate: true,
          onSubmit: (event: FormEvent) => {
            event.preventDefault();
            form.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <Stack spacing={2}>
            <Stack direction="row" alignItems="center" spacing={1.25}>
              <Avatar alt="" src={driverData.avatarUrl}>
                <Iconify icon={GlobalIcons.studentProfile} />
              </Avatar>
              <Stack>
                <Typography variant="subtitle2">{driverData.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {driverData.employeeCode ?? driverData.employeeId} · Driver
                </Typography>
                {driverData.assignedRoute && (
                  <Typography variant="caption" color="text.secondary">
                    Current route · {driverData.assignedRoute}
                  </Typography>
                )}
              </Stack>
            </Stack>
            {renderSelect('selectedRoute', 'Route', routes.currentData ?? [], routes)}
            {renderSelect('selectedVehicle', 'Vehicle', vehicles.currentData ?? [], vehicles)}
            {renderSelect(
              'selectedConductor',
              'Conductor',
              conductors.currentData ?? [],
              conductors,
              false
            )}
          </Stack>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            disabled={busy}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <SubmitButton
            buttonText="Assign route"
            loading={busy}
            startIcon={<Iconify icon={GlobalIcons.assignedRoute} />}
          />
        </DialogActions>
      </CustomDialog>
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard Unsaved Changes?"
        content="Your route assignment selections will be lost."
        onClose={() => setConfirmDiscard(false)}
        cancelText="Keep editing"
        action={
          <Button size="small" variant="contained" color="error" onClick={onClose}>
            Discard changes
          </Button>
        }
      />
    </>
  );
}
