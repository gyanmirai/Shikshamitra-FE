import type { ReactNode } from 'react';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { DetailSection } from 'src/components/detail-view';
import { Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  useGetVehicleDetailsQuery,
  useGetVehicleDocumentsQuery,
} from 'src/redux/transport/vehicle-management/vehicle-management-api';

import VehicleInformationCard from './VehicleInformation';
import VehicleDocumentsPanel from './vehicle-documents-panel';
import { VehicleCompliancePanel } from './vehicle-compliance-panel';
import SeatLayoutPreview from '../../seat-layouts/seat-layout-preview';
import { RouteHistory, DriverHistory, MaintenanceHistoryTable } from './MaintenanceHistory';

type VehicleScope = { vehicleId: string; academicYearId: string };

function VehicleDocuments(scope: VehicleScope) {
  const documents = useGetVehicleDocumentsQuery(scope);

  return <VehicleDocumentsPanel {...scope} documents={documents} canUpdateVehicle={false} />;
}

function VehicleRecordSection({
  title,
  icon,
  helpText,
  defaultExpanded = false,
  children,
}: {
  title: string;
  icon: string;
  helpText: string;
  defaultExpanded?: boolean;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <DetailSection
      title={title}
      icon={icon}
      helpText={helpText}
      collapsible
      defaultExpanded={defaultExpanded}
      onExpandedChange={setExpanded}
    >
      {expanded && children}
    </DetailSection>
  );
}

export default function VehicleViewDetails({
  vehicleId,
  academicYearId,
  initialSection,
  onClose,
}: VehicleScope & { initialSection?: string; onClose: () => void }) {
  const details = useGetVehicleDetailsQuery({ vehicleId, academicYearId });
  const vehicle = details.currentData;

  return (
    <CustomDialog
      open
      fullWidth
      maxWidth="md"
      hasForm={false}
      guardUnsavedChanges={false}
      title="View Vehicle"
      closeButtonLabel="Close Vehicle View"
      titleInfo="Review the saved vehicle details and records."
      titleInfoPlacement="right"
      handleClose={onClose}
    >
      <DialogScrollContent>
        {details.isError ? (
          <Alert
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={() => details.refetch()}>
                Retry
              </Button>
            }
          >
            Vehicle details could not be loaded.
          </Alert>
        ) : vehicle ? (
          <Stack spacing={2}>
            <VehicleInformationCard vehicle={vehicle} />
            <VehicleRecordSection
              title="Seat Layout"
              icon="mdi:seat-passenger"
              helpText="Review the physical layout saved for this vehicle."
            >
              {vehicle.seatLayout ? (
                <Stack spacing={1}>
                  <Typography variant="subtitle2">{vehicle.seatLayout.templateName}</Typography>
                  <SeatLayoutPreview definition={vehicle.seatLayout.definition} />
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Seat layout pending. Choose a template when editing this vehicle.
                </Typography>
              )}
            </VehicleRecordSection>
            <VehicleRecordSection
              title="Documents"
              defaultExpanded={initialSection === 'documents'}
              icon={GlobalIcons.documentIcon}
              helpText="Review the document status and open or download saved files."
            >
              <VehicleDocuments vehicleId={vehicleId} academicYearId={academicYearId} />
            </VehicleRecordSection>
            <VehicleRecordSection
              title="Compliance"
              defaultExpanded={initialSection === 'compliance'}
              icon="mdi:shield-check-outline"
              helpText="Review saved insurance, certificates, and road tax information."
            >
              <VehicleCompliancePanel compliance={vehicle.compliance} />
            </VehicleRecordSection>
            <VehicleRecordSection
              title="Route History"
              icon={GlobalIcons.transportRoute}
              helpText="Review current and previous route assignments."
            >
              <RouteHistory vehicleId={vehicleId} />
            </VehicleRecordSection>
            <VehicleRecordSection
              title="Driver and Attendant History"
              icon={GlobalIcons.family}
              helpText="Review current and previous driver and attendant assignments."
            >
              <DriverHistory vehicleId={vehicleId} />
            </VehicleRecordSection>
            <VehicleRecordSection
              title="Maintenance Records"
              defaultExpanded={initialSection === 'maintenance'}
              icon={GlobalIcons.maintenanceIcon}
              helpText="Review past vehicle servicing and upcoming service dates."
            >
              <MaintenanceHistoryTable vehicleId={vehicleId} />
            </VehicleRecordSection>
          </Stack>
        ) : (
          <Stack spacing={2} role="status" aria-label="Loading vehicle details" aria-busy>
            <Skeleton variant="rounded" height={112} />
            <Skeleton variant="rounded" height={112} />
          </Stack>
        )}
      </DialogScrollContent>
    </CustomDialog>
  );
}
