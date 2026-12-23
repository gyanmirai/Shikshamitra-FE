import type { FormikProps, FormikErrors } from 'formik';
import type { TextFieldProps } from '@mui/material/TextField';
import type { VehicleTransportProviderOption } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { useState, useCallback } from 'react';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Grid, Alert, Stack, Button, TextField } from '@mui/material';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { useLazyGetVehicleTransportProvidersQuery } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { additionalVehicleFields } from './register-vehicle-form';
import VehicleSeatLayoutSection from './vehicle-seat-layout-section';

import type { IVehicleData } from '../Components/type';
import type {
  VehicleRegistrationValues,
  VehicleSeatLayoutCreationState,
} from './register-vehicle-form';

const ownershipOptions = [
  { label: 'School-owned', value: 'SchoolOwned' },
  { label: 'Third-party vehicle', value: 'ThirdParty' },
];

const airConditioningOptions = [
  { label: 'Non-AC', value: 'Non-AC' },
  { label: 'AC', value: 'AC' },
];

const fieldSize = { xs: 12, sm: 6 } as const;
const providerPageSize = 20;

type RegistrationTextField = Exclude<keyof VehicleRegistrationValues, 'seatLayout'>;

type SelectOption = { label: string; value: string };
type SetupChoices = {
  currentData?: SelectOption[];
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
};

function SetupChoicesStatus({ label, query }: { label: string; query: SetupChoices }) {
  if (query.isError) {
    return (
      <Grid size={12}>
        <Alert
          severity="error"
          variant="outlined"
          action={
            <Button size="small" color="inherit" onClick={query.refetch}>
              Retry
            </Button>
          }
        >
          Could not load {label}.
        </Alert>
      </Grid>
    );
  }

  if (!query.isFetching && query.currentData?.length === 0) {
    return (
      <Grid size={12}>
        <Alert
          severity="warning"
          variant="outlined"
          action={
            <Button size="small" color="inherit" onClick={query.refetch}>
              Refresh
            </Button>
          }
        >
          No active {label} are available.
        </Alert>
      </Grid>
    );
  }

  return null;
}

type Props = {
  academicYearId?: string;
  schoolName?: string;
  savedVehicle?: IVehicleData;
  form: Pick<
    FormikProps<VehicleRegistrationValues>,
    'values' | 'errors' | 'touched' | 'setFieldValue' | 'setFieldTouched'
  >;
  vehicleTypes: SetupChoices;
  fuelTypes: SetupChoices;
  canCreateSeatLayout: boolean;
  layoutCreation: VehicleSeatLayoutCreationState;
  onLayoutCreationChange: (state: VehicleSeatLayoutCreationState) => void;
  serverErrors: FormikErrors<VehicleRegistrationValues>;
  clearServerError: (field: keyof VehicleRegistrationValues) => void;
};

export default function VehicleRegistrationFields({
  academicYearId,
  schoolName,
  savedVehicle,
  form,
  vehicleTypes,
  fuelTypes,
  canCreateSeatLayout,
  layoutCreation,
  onLayoutCreationChange,
  serverErrors,
  clearServerError,
}: Props) {
  const [findProviders] = useLazyGetVehicleTransportProvidersQuery();
  const [selectedProvider, setSelectedProvider] = useState<VehicleTransportProviderOption | null>(
    null
  );
  const [enterProviderName, setEnterProviderName] = useState(false);

  const fetchProviders = useCallback(
    async (search: string, pageNumber: number) => {
      if (!academicYearId) return { data: [], hasMore: false };
      const { items, totalCount } = await findProviders(
        {
          academicYearId,
          search: search.trim(),
          pageNumber,
          pageSize: providerPageSize,
        },
        true
      ).unwrap();
      return { data: items, hasMore: pageNumber * providerPageSize < totalCount };
    },
    [academicYearId, findProviders]
  );

  const thirdParty = form.values.ownershipType === 'ThirdParty';
  const errors = { ...form.errors, ...serverErrors };
  if (!thirdParty) delete errors.transportProviderName;

  const changeField = (name: RegistrationTextField, value: string) => {
    clearServerError(name);
    form.setFieldValue(name, value);
  };

  const fieldError = (name: RegistrationTextField) =>
    form.touched[name] ? errors[name] : undefined;

  const fieldProps = (name: RegistrationTextField, label: string) => ({
    name,
    label,
    size: 'small' as const,
    fullWidth: true,
    value: form.values[name],
    error: Boolean(fieldError(name)),
    helperText: fieldError(name),
    onBlur: () => form.setFieldTouched(name),
  });

  const textField = (
    name: RegistrationTextField,
    label: string,
    props?: TextFieldProps,
    uppercase = false
  ) => (
    <ShakingTextField error={Boolean(fieldError(name))}>
      <TextField
        {...fieldProps(name, label)}
        {...props}
        onChange={(event) =>
          changeField(name, uppercase ? event.target.value.toUpperCase() : event.target.value)
        }
      />
    </ShakingTextField>
  );

  const numericField = (name: 'seatingCapacity' | 'yearOfManufacture', label: string) => (
    <ShakingTextField error={Boolean(fieldError(name))}>
      <NumericFormatCustom
        {...fieldProps(name, label)}
        required={name === 'seatingCapacity'}
        disabled={name === 'seatingCapacity' && layoutCreation !== 'closed'}
        prefix=""
        thousandSeparator={false}
        decimalScale={0}
        roundToWholeRupees={false}
        valueIsNumericString
        onValueChange={({ value }, source) => {
          if (source.source === 'event') changeField(name, value);
        }}
      />
    </ShakingTextField>
  );

  const selectField = (
    name: 'vehicleTypeId' | 'fuelTypeId' | 'ownershipType' | 'airConditioning',
    label: string,
    options: SelectOption[],
    query?: SetupChoices
  ) => {
    const selected = form.values[name];
    const unavailable = selected && !options.some((option) => option.value === selected);
    const savedSelection =
      query === vehicleTypes ? savedVehicle?.vehicleType : savedVehicle?.fuelType;
    const activeSelection =
      query === vehicleTypes ? savedVehicle?.vehicleTypeId : savedVehicle?.fuelTypeId;
    return (
      <ShakingTextField error={Boolean(fieldError(name))}>
        <CustomSelect
          {...fieldProps(name, label)}
          required={name !== 'airConditioning'}
          options={
            unavailable
              ? [
                  ...options,
                  {
                    value: selected,
                    label:
                      selected === activeSelection && savedSelection
                        ? savedSelection
                        : 'Unavailable selection',
                  },
                ]
              : options
          }
          disabledValues={unavailable && selected !== activeSelection ? [selected] : []}
          disabled={
            Boolean(query && (query.isError || !query.currentData?.length)) ||
            (name === 'vehicleTypeId' && layoutCreation !== 'closed')
          }
          isLoading={Boolean(query?.isFetching && !query.currentData)}
          onChange={(value) => changeField(name, String(value))}
        />
      </ShakingTextField>
    );
  };

  return (
    <Stack spacing={2}>
      <FormSectionCard
        title="Vehicle Identification"
        icon="mdi:card-account-details-outline"
        descriptionTooltip="Enter the registration number and the vehicle number used in your fleet."
      >
        <Grid container spacing={2}>
          <Grid size={fieldSize}>
            {textField('registrationNo', 'Registration No.', { required: true }, true)}
          </Grid>
          <Grid size={fieldSize}>
            {textField('vehicleNo', 'Vehicle No.', { required: true }, true)}
          </Grid>
        </Grid>
      </FormSectionCard>

      <FormSectionCard
        title="Vehicle Details"
        icon="mdi:bus"
        descriptionTooltip="Choose active vehicle and fuel types and enter the registered seating capacity."
      >
        <Grid container spacing={2}>
          <SetupChoicesStatus label="vehicle types" query={vehicleTypes} />
          <SetupChoicesStatus label="fuel types" query={fuelTypes} />
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            {selectField(
              'vehicleTypeId',
              'Vehicle type',
              vehicleTypes.currentData ?? [],
              vehicleTypes
            )}
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            {selectField('fuelTypeId', 'Fuel type', fuelTypes.currentData ?? [], fuelTypes)}
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            {numericField('seatingCapacity', 'Seating capacity')}
          </Grid>
        </Grid>
      </FormSectionCard>

      <VehicleSeatLayoutSection
        academicYearId={academicYearId}
        savedVehicle={savedVehicle}
        form={form}
        vehicleTypeName={
          vehicleTypes.currentData?.find((option) => option.value === form.values.vehicleTypeId)
            ?.label
        }
        canCreate={canCreateSeatLayout}
        creationState={layoutCreation}
        onCreationChange={onLayoutCreationChange}
      />

      <FormSectionCard
        title="Ownership"
        icon="mdi:office-building-outline"
        descriptionTooltip="For third-party vehicles, select the transport provider or enter its name."
      >
        <Grid container spacing={2}>
          <Grid size={fieldSize}>
            {savedVehicle ? (
              <TextField
                fullWidth
                size="small"
                label="Ownership type"
                value={
                  ownershipOptions.find((option) => option.value === form.values.ownershipType)
                    ?.label || 'Not recorded'
                }
                slotProps={{ input: { readOnly: true } }}
              />
            ) : (
              selectField('ownershipType', 'Ownership type', ownershipOptions)
            )}
          </Grid>
          {form.values.ownershipType === 'SchoolOwned' && (
            <Grid size={fieldSize}>
              <TextField
                label="School"
                size="small"
                fullWidth
                value={schoolName ?? ''}
                helperText={schoolName ? undefined : 'School name is unavailable.'}
                slotProps={{ input: { readOnly: true, sx: { bgcolor: 'background.neutral' } } }}
              />
            </Grid>
          )}
          {thirdParty && (
            <Grid size={fieldSize}>
              <Stack spacing={0.5} alignItems="flex-start">
                {savedVehicle ? (
                  <TextField
                    fullWidth
                    size="small"
                    label="Transport Provider"
                    value={form.values.transportProviderName}
                    slotProps={{ input: { readOnly: true } }}
                  />
                ) : enterProviderName ? (
                  textField('transportProviderName', 'Transport Provider', { required: true })
                ) : (
                  <ShakingTextField error={Boolean(fieldError('transportProviderName'))}>
                    <PaginatedSearchSelect<VehicleTransportProviderOption>
                      key={academicYearId}
                      {...fieldProps('transportProviderName', 'Transport Provider')}
                      required
                      value={selectedProvider}
                      fetchOptions={fetchProviders}
                      filterOptions={(options) => options}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      searchOnValueReset={false}
                      onChange={(_, option) => {
                        setSelectedProvider(option);
                        changeField('transportProviderName', option?.name ?? '');
                      }}
                    />
                  </ShakingTextField>
                )}
                {!savedVehicle && (
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => {
                      setEnterProviderName(!enterProviderName);
                      changeField(
                        'transportProviderName',
                        enterProviderName ? (selectedProvider?.name ?? '') : ''
                      );
                      form.setFieldTouched('transportProviderName', false, false);
                    }}
                  >
                    {enterProviderName ? 'Search providers' : 'Enter a new provider'}
                  </Button>
                )}
              </Stack>
            </Grid>
          )}
        </Grid>
      </FormSectionCard>

      <FormSectionCard
        title="Additional Details"
        icon="mdi:text-box-outline"
        descriptionTooltip="Add optional school identifiers, vehicle specifications, and registered owner information."
        collapsible
        defaultExpanded={false}
        expandOnError={additionalVehicleFields.some((name) => Boolean(fieldError(name)))}
      >
        <Grid container spacing={2}>
          <Grid size={fieldSize}>{textField('schoolAssignedNo', 'School Assigned No.')}</Grid>
          <Grid size={fieldSize}>{textField('vehicleCompany', 'Make')}</Grid>
          <Grid size={fieldSize}>{textField('model', 'Model')}</Grid>
          <Grid size={fieldSize}>{numericField('yearOfManufacture', 'Year of manufacture')}</Grid>
          <Grid size={fieldSize}>{textField('vehicleColor', 'Vehicle colour')}</Grid>
          <Grid size={fieldSize}>
            {selectField('airConditioning', 'Air conditioning', airConditioningOptions)}
          </Grid>
          <Grid size={fieldSize}>
            {textField(
              'registeredOwnerName',
              'Registered owner name',
              savedVehicle?.ownershipType ? { slotProps: { input: { readOnly: true } } } : undefined
            )}
          </Grid>
          <Grid size={fieldSize}>
            {textField('description', 'Description', { multiline: true, maxRows: 4 })}
          </Grid>
        </Grid>
      </FormSectionCard>
    </Stack>
  );
}
