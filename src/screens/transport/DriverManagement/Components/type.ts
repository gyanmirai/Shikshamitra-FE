export interface IDriverConductor {
  avatarUrl: string;
  id: string;
  staffId?: string;
  employeeId: string;
  employeeGuid?: string;
  employeeCode?: string;
  role: 'Driver' | 'Conductor';
  roleId?: number;
  name: string;
  licenceNo?: string;
  licenceExpiry: string;
  licenceExpiryDate?: string;
  experience: string;
  experienceYears?: number;
  phoneNo: string;
  assignedRoute?: string;
  assignedRouteId?: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  statusId?: number;
  createdBy?: string;
  createdOn?: string;
  remarks?: string;
  documentStatus?: 'OnFile' | 'Pending' | 'NotConfigured';
  licenceStatus?: 'Expired' | 'ExpiringSoon' | 'Current' | 'NoExpiry';
}

export interface IDriverManagementTableProps {
  academicMediumId: string;
  canAssignRoute: boolean;
  onAdd: () => void;
  onEdit: (staff: IDriverConductor) => void;
}

export interface IAssignRouteFormProps {
  onClose: () => void;
  driverData: IDriverConductor;
  academicMediumId: string;
}

export interface IAssignRouteValues {
  driverId: string;
  driverName: string;
  currentRoute: string;
  selectedRoute: string;
  selectedVehicle: string;
  selectedConductor: string;
}
