export interface IDriverConductor {
  avatarUrl: string;
  id: string;
  staffId?: string;
  isDirectoryOnly?: boolean;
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
  academicYearId: string;
  onEdit: (staff: IDriverConductor) => void;
  linkedStaffId?: string;
  onCloseLinkedProfile?: () => void;
}
