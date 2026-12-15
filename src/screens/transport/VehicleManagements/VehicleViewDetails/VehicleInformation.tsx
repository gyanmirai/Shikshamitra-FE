import { Grid, Stack } from '@mui/material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';

import { VehicleStatusType, VehicleStatusTypeColors } from '../Components/type';

import type { IVehicleData, VehicleOwnershipType } from '../Components/type';

const ownershipLabels: Record<VehicleOwnershipType, string> = {
  SchoolOwned: 'School-owned',
  ThirdParty: 'Third-party vehicle',
};

export default function VehicleInformationCard({ vehicle }: { vehicle: IVehicleData }) {
  const assignedNo = vehicle.schoolAssignedNo ?? vehicle.schoolAssignedNumber;
  const ownership = vehicle.ownershipType ? ownershipLabels[vehicle.ownershipType] : undefined;
  const status = vehicle.statusName || VehicleStatusType[vehicle.status];
  const registeredOwner = vehicle.registeredOwnerName;
  const ownerIsDuplicate =
    vehicle.owner === registeredOwner || vehicle.owner === vehicle.transportProviderName;

  return (
    <Stack spacing={1.5}>
      <DetailSection
        title="Vehicle Identification"
        icon="mdi:card-account-details-outline"
        helpText="The registration number and the identifiers used by the school."
        action={
          status && <Label color={VehicleStatusTypeColors[vehicle.status]}>{status}</Label>
        }
        collapsible
        defaultExpanded
      >
        <DetailGrid>
          <DetailField
            label="Registration No."
            value={vehicle.registrationNo}
            labelAppearance="standard"
          />
          <DetailField label="Vehicle No." value={vehicle.vehicleNo} labelAppearance="standard" />
          <DetailField
            label="School Assigned No."
            value={assignedNo || 'Not assigned'}
            labelAppearance="standard"
          />
        </DetailGrid>
      </DetailSection>

      <Grid container spacing={1.5}>
        <Grid size={12}>
          <DetailSection
            title="Vehicle Specifications"
            icon={GlobalIcons.transportVehicle}
            helpText="Saved specifications, capacity, and route assignment."
            collapsible
            defaultExpanded
            sx={{ height: 1 }}
          >
            <DetailGrid desktopColumns={2}>
              <DetailField
                label="Vehicle type"
                value={vehicle.vehicleType}
                labelAppearance="standard"
              />
              <DetailField label="Fuel type" value={vehicle.fuelType} labelAppearance="standard" />
              <DetailField
                label="Seating capacity"
                value={vehicle.seatingCapacity}
                labelAppearance="standard"
              />
              {vehicle.isAc !== undefined && (
                <DetailField
                  label="Air conditioning"
                  value={vehicle.isAc ? 'AC' : 'Non-AC'}
                  labelAppearance="standard"
                />
              )}
              {vehicle.vehicleCompany && (
                <DetailField
                  label="Make"
                  value={vehicle.vehicleCompany}
                  labelAppearance="standard"
                />
              )}
              {vehicle.model && (
                <DetailField label="Model" value={vehicle.model} labelAppearance="standard" />
              )}
              {vehicle.yearOfManufacture && (
                <DetailField
                  label="Year of manufacture"
                  value={vehicle.yearOfManufacture}
                  labelAppearance="standard"
                />
              )}
              {vehicle.vehicleColor && (
                <DetailField
                  label="Vehicle colour"
                  value={vehicle.vehicleColor}
                  labelAppearance="standard"
                />
              )}
              {vehicle.route && (
                <DetailField
                  label="Current route"
                  value={vehicle.route}
                  labelAppearance="standard"
                />
              )}
              {vehicle.description && (
                <DetailField
                  label="Description"
                  value={vehicle.description}
                  labelAppearance="standard"
                  fullWidth
                />
              )}
            </DetailGrid>
          </DetailSection>
        </Grid>
        <Grid size={12}>
          <DetailSection
            title="Ownership"
            icon="mdi:office-building-outline"
            helpText="The saved ownership type, operator, and registered owner."
            collapsible
            defaultExpanded
            sx={{ height: 1 }}
          >
            <DetailGrid desktopColumns={2}>
              <DetailField
                label="Ownership type"
                value={ownership || 'Not recorded'}
                labelAppearance="standard"
              />
              {vehicle.ownershipType === 'ThirdParty' && (
                <DetailField
                  label="Transport provider"
                  value={vehicle.transportProviderName}
                  labelAppearance="standard"
                />
              )}
              {registeredOwner && (
                <DetailField
                  label="Registered owner name"
                  value={registeredOwner}
                  labelAppearance="standard"
                />
              )}
              {vehicle.owner && !ownerIsDuplicate && (
                <DetailField
                  label={vehicle.ownershipType === 'SchoolOwned' ? 'School' : 'Owner'}
                  value={vehicle.owner}
                  labelAppearance="standard"
                />
              )}
            </DetailGrid>
          </DetailSection>
        </Grid>
      </Grid>

    </Stack>
  );
}
