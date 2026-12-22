import type { Dayjs } from 'dayjs';
import type { LabelColor } from 'src/components/label';

export enum VehicleStatusType {
  Active,
  Inactive,
  Maintenance,
}
export const VehicleStatusOptions = [
  {
    label: VehicleStatusType[VehicleStatusType.Active],
    value: VehicleStatusType.Active,
  },
  {
    label: VehicleStatusType[VehicleStatusType.Inactive],
    value: VehicleStatusType.Inactive,
  },
  {
    label: VehicleStatusType[VehicleStatusType.Maintenance],
    value: VehicleStatusType.Maintenance,
  },
];

export const VehicleStatusTypeColors: Record<VehicleStatusType, LabelColor> = {
  [VehicleStatusType.Active]: 'success',
  [VehicleStatusType.Inactive]: 'error',
  [VehicleStatusType.Maintenance]: 'warning',
};

export type VehicleOwnershipType = 'SchoolOwned' | 'ThirdParty';

export interface VehicleCompliance {
  insuranceCompany: string | null;
  policyNo: string | null;
  insuranceIssueDate: string | null;
  insuranceExpiryDate: string | null;
  coverageAmount: number | null;
  pucCertificateNo: string | null;
  pucIssueDate: string | null;
  pucExpiryDate: string | null;
  fitnessCertificateNo: string | null;
  fitnessIssueDate: string | null;
  fitnessExpiryDate: string | null;
  roadTaxReceiptNo: string | null;
  roadTaxIssueDate: string | null;
}

export interface IVehicleData {
  seatLayout?: import('src/redux/transport/seat-layout-api').VehicleSeatLayout | null;
  id: string;
  registrationNo: string;
  vehicleName?: string | null;
  vehicleNo?: string;
  vehicleTypeId?: string;
  vehicleType: string;
  vehicleCompany?: string;
  model: string;
  seatingCapacity: number;
  yearOfManufacture: string;
  vehicleColor: string;
  schoolAssignedNo?: string | null;
  schoolAssignedNumber?: string | null;
  ownershipType?: VehicleOwnershipType | null;
  transportProviderName?: string | null;
  registeredOwnerName?: string | null;
  owner?: string;
  fuelTypeId?: string;
  fuelType?: string;
  isAc?: boolean;
  isNonAc?: boolean;
  description?: string | null;
  status: VehicleStatusType;
  statusName?: string;
  route?: string | null;
  driver?: string | null;
  insuranceExpiry?: string | null;
  compliance?: VehicleCompliance | null;
}

export interface IVehicleMaintenance {
  serviceDate: Dayjs | null;
  serviceNotes: string;
  serviceCost: string;
  serviceProvider: string;
  nextServiceDate: Dayjs | null;
  documents: File[]; // or any[] if you support other formats
}

export interface VehicleDocumentDraft {
  id?: string;
  requiredDocumentId: string;
  file: File;
}

export interface IVehiclePayload {
  isNonAc: boolean;
  id?: string; // For edit mode
  registrationNo: string;
  vehicleName?: string | null;
  vehicleNo: string;
  vehicleType: string;
  vehicleTypeId?: string;
  vehicleCompany: string;
  model: string;
  yearOfManufacture: string;
  seatingCapacity: number;
  vehicleColor: string;
  schoolAssignedNo?: string | null;
  ownershipType?: VehicleOwnershipType | null;
  owner: string;
  fuelType: string;
  fuelTypeId?: string;
  isAc?: boolean;
  description?: string | null;

  documents?: VehicleDocumentDraft[];

  // Legacy edit data can contain separate insurance, PUC and road tax values.
  insurance?: {
    insuranceCompany: string;
    policyNo: string;
    issueDate: Dayjs | string | null;
    expiryDate: Dayjs | string | null;
    coverageAmount: number | null;
  };

  puc?: {
    certificateNo: string;
    issueDate: Dayjs | string | null;
    expiryDate: Dayjs | string | null;
  };

  roadTax?: {
    receiptNo: string;
    issueDate: Dayjs | string | null;
  };

  // Values edited in the Compliance step.
  insuranceCompany?: string;
  policyNo?: string;
  insuranceIssueDate?: Dayjs | null;
  insuranceExpiryDate?: Dayjs | null;
  coverageAmount?: number | null;
  pucCertificateNo?: string;
  pucIssueDate?: Dayjs | null;
  pucExpiryDate?: Dayjs | null;
  fitnessCertificateNo?: string;
  fitnessIssueDate?: Dayjs | null;
  fitnessExpiryDate?: Dayjs | null;
  roadTaxReceiptNo?: string;
  roadTaxIssueDate?: Dayjs | null;
}

export type VehicleEditData = Partial<IVehiclePayload> &
  Pick<IVehicleData, 'compliance' | 'schoolAssignedNumber'>;

// History interfaces
export interface IMaintenanceHistoryRow {
  id: string;
  date: string;
  serviceType: string;
  cost: number;
  nextDue: string;
  serviceProvider?: string;
  description?: string;
}

export interface IRouteHistoryRow {
  id: string;
  routeName: string;
  locationPoint: string;
  driver: string;
  stops: number;
  status: 'Current' | 'Completed';
  startDate?: string;
  endDate?: string;
}

export interface IDriverHistoryRow {
  id: string;
  driverName: string;
  licenseNo: string;
  experience: string;
  route: string;
  status: 'Active' | 'Inactive';
  assignedDate?: string;
  phoneNumber?: string;
}

// Vehicle View Details Props
export interface VehicleViewDetailsProps {
  vehicleData: IVehicleData | null;
  onClose: () => void;
}
