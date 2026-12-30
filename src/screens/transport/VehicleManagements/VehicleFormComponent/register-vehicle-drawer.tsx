import type { FormikErrors } from 'formik';

import * as yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { Box, Alert } from '@mui/material';
import { useRouter } from 'next/navigation';
import { shikshaMitraToast } from 'src/components/toast';
import { FormSectionCard } from 'src/components/form-section-card';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';
import {
  useGetfuelTypeOptionsQuery,
  useGetvehicleTypeOptionsQuery,
} from 'src/redux/transport/vehicle-management/vehicleDocumentDataApi';
import {
  useAddVehicleMutation,
  useUpdateVehicleMutation,
  useGetVehicleDocumentsQuery,
  useUpdateVehicleMaintenanceMutation,
} from 'src/redux/transport/vehicle-management/vehicle-management-api';

import VehicleMaintenanceStep from './VehicleMaintenanceStep';
import { buildVehicleCompliance } from './vehicle-compliance';
import VehicleRegistrationFields from './VehicleRegistrationFields';
import { vehicleValidationSchema } from './vehicleValidationSchema';
import { TransportDrawer } from '../../components/transport-form-drawer';
import { getInitialVehicleComplianceData } from './getInitialVehicleData';
import VehicleDocumentsPanel from '../VehicleViewDetails/vehicle-documents-panel';
import {
  registrationSchema,
  savedSeatLayoutDraft,
  buildVehicleRegistration,
  registrationInitialValues,
  getVehicleRegistrationError,
} from './register-vehicle-form';

import type { IVehicleData, IVehiclePayload, VehicleCompliance } from '../Components/type';
import type {
  VehicleRegistrationValues,
  VehicleSeatLayoutCreationState,
} from './register-vehicle-form';

const steps = ['Vehicle Details', 'Documents', 'Compliance'];

function stepError(error: unknown, fallback: string) {
  const { detail } = parseApiProblemDetail(error);
  return isGenericApiProblemMessage(detail) || isApiProblemCodeMessage(detail) ? fallback : detail;
}

const savedDetailsSchema = registrationSchema.shape({
  registrationNo: yup.string().trim().required('Registration No. is required.').max(30),
  vehicleNo: yup.string().trim().required('Vehicle No. is required.').max(30),
  seatingCapacity: yup.number().required('Seating capacity is required.').integer().min(1),
  schoolAssignedNo: yup.string().trim().max(50),
  vehicleCompany: yup.string().trim().max(100),
  model: yup.string().trim().max(100),
  vehicleColor: yup.string().trim().max(50),
  yearOfManufacture: yup.string().trim().max(4),
  ownershipType: yup.string(),
  transportProviderName: yup.string(),
});

type WizardValues = VehicleRegistrationValues & Pick<IVehiclePayload, keyof VehicleCompliance>;

function initialWizard(vehicle?: IVehicleData): WizardValues {
  return {
    ...registrationInitialValues,
    ...getInitialVehicleComplianceData(vehicle),
    ...(vehicle && {
      registrationNo: vehicle.registrationNo ?? '',
      vehicleNo: vehicle.vehicleNo ?? '',
      vehicleTypeId: vehicle.vehicleTypeId ?? '',
      fuelTypeId: vehicle.fuelTypeId ?? '',
      seatingCapacity: String(vehicle.seatingCapacity ?? ''),
      seatLayout: vehicle.seatLayout ? savedSeatLayoutDraft(vehicle.seatLayout) : undefined,
      ownershipType: vehicle.ownershipType ?? '',
      transportProviderName: vehicle.transportProviderName ?? '',
      schoolAssignedNo: vehicle.schoolAssignedNo ?? vehicle.schoolAssignedNumber ?? '',
      vehicleCompany: vehicle.vehicleCompany ?? '',
      model: vehicle.model ?? '',
      yearOfManufacture: vehicle.yearOfManufacture ?? '',
      vehicleColor: vehicle.vehicleColor ?? '',
      airConditioning: vehicle.isAc ? 'AC' : 'Non-AC',
      registeredOwnerName:
        vehicle.registeredOwnerName ?? (vehicle.ownershipType ? '' : (vehicle.owner ?? '')),
      description: vehicle.description ?? '',
    }),
  };
}

type Props = {
  academicYearId: string;
  schoolName?: string;
  editVehicle?: IVehicleData;
  canCreateSeatLayout?: boolean;
  initialStep?: 0 | 1 | 2;
  onClose: () => void;
  onFinish?: () => void;
};

export function RegisterVehicleDrawer({
  academicYearId,
  schoolName,
  editVehicle,
  canCreateSeatLayout = false,
  initialStep = 0,
  onClose,
  onFinish = onClose,
}: Props) {
  const router = useRouter();
  const [step, setStep] = useState<number>(editVehicle ? initialStep : 0);
  const [vehicle, setVehicle] = useState(editVehicle);
  const [completed, setCompleted] = useState<number[]>(editVehicle ? [0] : []);
  const [busy, setBusy] = useState(false);
  const [layoutCreation, setLayoutCreation] = useState<VehicleSeatLayoutCreationState>('closed');
  const [creationUnconfirmed, setCreationUnconfirmed] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [detailsErrors, setDetailsErrors] = useState<FormikErrors<VehicleRegistrationValues>>({});
  const [initialValues] = useState(() => initialWizard(editVehicle));
  const saving = useRef(false);
  const activeStep = useRef<number>(editVehicle ? initialStep : 0);
  const savedDetails = useRef(
    editVehicle ? JSON.stringify(buildVehicleRegistration(initialValues)) : undefined
  );
  const savedCompliance = useRef(JSON.stringify(buildVehicleCompliance(initialValues)));

  const scope = { academicYearId };
  const vehicleTypes = useGetvehicleTypeOptionsQuery(scope, { skip: step !== 0 });
  const fuelTypes = useGetfuelTypeOptionsQuery(scope, { skip: step !== 0 });
  const [createVehicle] = useAddVehicleMutation();
  const [updateVehicle] = useUpdateVehicleMutation();
  const documents = useGetVehicleDocumentsQuery(
    { vehicleId: vehicle?.id, academicYearId },
    { skip: step !== 1 || !vehicle?.id }
  );
  const [saveCompliance] = useUpdateVehicleMaintenanceMutation();

  const schema = [
    vehicle ? savedDetailsSchema : registrationSchema,
    vehicleValidationSchema[1],
    vehicleValidationSchema[2],
  ][step];
  const form = useFormik<WizardValues>({
    initialValues,
    validationSchema: schema,
    onSubmit: () => {},
  });
  const changedDetails =
    JSON.stringify(buildVehicleRegistration(form.values)) !==
    (savedDetails.current ?? JSON.stringify(buildVehicleRegistration(initialValues)));
  const changedCompliance =
    JSON.stringify(buildVehicleCompliance(form.values)) !== savedCompliance.current;
  const creatingLayout = layoutCreation !== 'closed';
  const savingLayout = layoutCreation === 'saving';
  const dirty = changedDetails || changedCompliance || creatingLayout;
  const { requestNavigation, confirmation } = useUnsavedNavigation(dirty, {
    blockNavigation: busy || savingLayout,
    guardContextChanges: true,
    onNavigationApproved: onClose,
    push: router.push,
  });

  const readyForDetails =
    (vehicle && !changedDetails) ||
    (!vehicleTypes.isError &&
      !fuelTypes.isError &&
      (vehicleTypes.currentData?.length || form.values.vehicleTypeId === vehicle?.vehicleTypeId) &&
      (fuelTypes.currentData?.length || form.values.fuelTypeId === vehicle?.fuelTypeId));
  const title = editVehicle ? 'Edit Vehicle' : 'Register Vehicle';

  function goTo(next: number) {
    activeStep.current = next;
    setSubmitError('');
    setStep(next);
  }

  function closeDrawer() {
    if (!saving.current && !savingLayout) requestNavigation(() => {});
  }

  function markComplete(index: number) {
    setCompleted((previous) => (previous.includes(index) ? previous : [...previous, index]));
  }

  function showDetailsErrors(errors: FormikErrors<VehicleRegistrationValues>) {
    setDetailsErrors(errors);
    form.setTouched(
      {
        ...form.touched,
        ...Object.fromEntries(Object.keys(errors).map((field) => [field, true])),
      },
      false
    );
    focusFirstFormikError(errors);
  }

  async function saveVehicleDetails() {
    const body = buildVehicleRegistration(form.values);
    const snapshot = JSON.stringify(body);
    if (savedDetails.current === snapshot && vehicle) return true;
    const errors: FormikErrors<VehicleRegistrationValues> = {};
    if (
      body.vehicleTypeId !== vehicle?.vehicleTypeId &&
      !vehicleTypes.currentData?.some(
        (option: { value: string }) => option.value === body.vehicleTypeId
      )
    ) {
      errors.vehicleTypeId = 'This vehicle type is unavailable. Choose another type.';
    }
    if (
      body.fuelTypeId !== vehicle?.fuelTypeId &&
      !fuelTypes.currentData?.some((option: { value: string }) => option.value === body.fuelTypeId)
    ) {
      errors.fuelTypeId = 'This fuel type is unavailable. Choose another type.';
    }
    if (Object.keys(errors).length) {
      showDetailsErrors(errors);
      return false;
    }
    const saved = vehicle
      ? await updateVehicle({
          vehicleId: vehicle.id,
          academicYearId,
          body: {
            registrationNo: body.registrationNo,
            vehicleNo: body.vehicleNo,
            vehicleTypeId: body.vehicleTypeId,
            fuelTypeId: body.fuelTypeId,
            seatingCapacity: body.seatingCapacity,
            ...(body.seatLayout && { seatLayout: body.seatLayout }),
            vehicleName: vehicle.vehicleName,
            schoolAssignedNo: body.schoolAssignedNo,
            vehicleCompany: body.vehicleCompany,
            model: body.model,
            yearOfManufacture: body.yearOfManufacture,
            vehicleColor: body.vehicleColor,
            owner: vehicle.ownershipType ? undefined : (body.registeredOwnerName ?? ''),
            description: body.description,
            isAc: body.isAc,
          },
        }).unwrap()
      : await createVehicle({ academicYearId, body }).unwrap();
    if (!vehicle && !saved?.id) {
      setCreationUnconfirmed(true);
      setSubmitError(
        'Could not confirm the new vehicle. Close this drawer and check the Vehicle Management list.'
      );
      return false;
    }
    setVehicle({ ...vehicle, ...saved });
    if (saved?.seatLayout) {
      const seatLayout = savedSeatLayoutDraft(saved.seatLayout);
      await form.setFieldValue('seatLayout', seatLayout, false);
      savedDetails.current = JSON.stringify(
        buildVehicleRegistration({ ...form.values, seatLayout })
      );
    } else {
      savedDetails.current = snapshot;
    }
    markComplete(0);
    if (!vehicle) shikshaMitraToast.success({ message: 'Vehicle registered.' });
    return true;
  }

  async function saveStep(next = step + 1) {
    if (saving.current || activeStep.current !== step || creatingLayout) return;
    saving.current = true;
    setBusy(true);
    setSubmitError('');
    try {
      if (step === 0) {
        if (!(await saveVehicleDetails())) return;
      } else if (!vehicle) {
        setSubmitError('Save Vehicle Details before continuing.');
        return;
      } else if (step === 2) {
        const body = buildVehicleCompliance(form.values);
        if (changedCompliance) {
          await saveCompliance({ vehicleId: vehicle.id, academicYearId, body }).unwrap();
          savedCompliance.current = JSON.stringify(body);
          markComplete(2);
        }
      }

      if (next === steps.length) onFinish();
      else goTo(next);
    } catch (error) {
      if (step === 0) {
        const { fields, general } = getVehicleRegistrationError(error);
        if (Object.keys(fields).length) {
          showDetailsErrors(fields);
          if (fields.vehicleTypeId) vehicleTypes.refetch();
          if (fields.fuelTypeId) fuelTypes.refetch();
        } else {
          shikshaMitraToast.error({ message: general });
        }
      } else {
        shikshaMitraToast.error({
          message: stepError(error, 'Could not save this step. Try again.'),
        });
      }
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <TransportDrawer
        wide
        title={title}
        description="Enter vehicle details, attach documents, and record compliance."
        busy={busy || savingLayout}
        onClose={() => closeDrawer()}
      >
        <CustomStepperWithFormik
          steps={steps}
          activeStep={step}
          initialValues={initialValues}
          formikInstance={form}
          validationSchema={schema}
          completedSteps={completed}
          isStepClickable={(index) =>
            !creatingLayout &&
            (index < step ||
              (Boolean(editVehicle) &&
                index > step &&
                (step !== 0 || !changedDetails || Boolean(readyForDetails))))
          }
          validateForwardStepClick={step === 0 && changedDetails}
          onStepClick={async (index) => {
            if (saving.current || creatingLayout) return;
            if (index > step && step === 0 && changedDetails) {
              await saveStep(index);
              return;
            }
            goTo(index);
          }}
          progressDensity="standard"
          showSaveButton={false}
          nextButtonLabel={step === 1 ? 'Next' : 'Save & next'}
          finalButtonLabel="Finish"
          onCancel={() => closeDrawer()}
          handleBack={() => goTo(step - 1)}
          handleNext={() => saveStep()}
          saveAndNextButtonProps={{
            loading: busy,
            disabled: step === 0 && (creationUnconfirmed || !readyForDetails || creatingLayout),
          }}
          backButtonProps={{ disabled: savingLayout }}
          renderItem={() => (
            <Box sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
              {submitError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {submitError}
                </Alert>
              )}
              {step === 0 && (
                <VehicleRegistrationFields
                  academicYearId={academicYearId}
                  schoolName={schoolName}
                  savedVehicle={vehicle}
                  form={form}
                  vehicleTypes={vehicleTypes}
                  fuelTypes={fuelTypes}
                  canCreateSeatLayout={canCreateSeatLayout}
                  layoutCreation={layoutCreation}
                  onLayoutCreationChange={setLayoutCreation}
                  serverErrors={detailsErrors}
                  clearServerError={(field) =>
                    setDetailsErrors((previous) => {
                      if (!previous[field]) return previous;
                      const next = { ...previous };
                      delete next[field];
                      return next;
                    })
                  }
                />
              )}
              {step === 1 && vehicle && (
                <FormSectionCard
                  icon="mdi:file-document-multiple-outline"
                  title="Vehicle Documents"
                  descriptionTooltip="Apply uploads the selected file."
                >
                  <VehicleDocumentsPanel
                    academicYearId={academicYearId}
                    vehicleId={vehicle.id}
                    documents={documents}
                    canUpdateVehicle
                    inRegistration
                    onDocumentSaved={() => markComplete(1)}
                  />
                </FormSectionCard>
              )}
              {step === 2 && <VehicleMaintenanceStep formik={form} />}
            </Box>
          )}
        />
      </TransportDrawer>
      {confirmation}
    </>
  );
}
