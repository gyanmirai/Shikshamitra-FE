import type { ConcessionRequestStatusEnum } from 'src/redux/finance/ConcessionManagement/types';

export interface IConcession {
  id?: string;
  board: string;
  medium: string;
  className: string;
  division: string;
  concessionRequestId?: string;
  standardName?: string;
  divisionName?: string;
  boardName?: string;
  mediumName?: string;
  educationMediumName?: string;
  studentName: string;
  studentId: string;
  concessionName?: string;
  concessionTypeIds: string[];
  documents: any[];
  reason: string;
  feeHead: string;
  documentStatus?: number;
  status?: number; // e.g., Pending / Approved / Rejected
  documentRequired?: boolean;
  concessions: {
    concessionType: string;
    applicableFeeHeads: string[];
    amount?: number;
    percentage?: number;
    documents: any[];
  }[];
}

export interface IStudentInfo {
  concessionRequestId?: string;
  studentConcessionTypeRequestId?: string;
  id?: string;
  studentId?: string;
  studentName: string;
  name?: string;
  standardName?: string;
  divisionName?: string;
  grNumber?: number;
  boardName?: string;
  educationMediumName?: string;
  rollNo: string;
  sibling?: string;
  contactNo: string;
  classDivision: string;
  parentNaforme: string; // typo? maybe parentName?
  grNo: string;
  parentName: string;
  applicableFeeHeads: string[];
  documentRequired: boolean;
  email: string;
  avatarUrl?: string;
  boardMedium?: string;
  concessionType?: string;
  concessionTypeId?: string;
  reason?: string;
  status?: number;
  concurrencyStamp?: string;
  sourceRequestId?: string;
  totalConcession: number;
  concession?: IConcession;
  concessions: {
    concessionType: string;
    applicableFeeHeads: string[];
    amount?: number;
    percentage?: number;
    documents: any[];
  }[];
  amount?: number; // required if type = "fixed"
  percentage?: number;
}

export interface IConcessionDocument {
  id: string | number;
  name: string;
  acceptedFormat: string;
  status: 'Uploaded' | 'Pending' | 'Rejected';
  file?: File | null;
}

export interface IConcessionFormValues {
  studentName: string;
  concessionType: string;
  reason: string;
  documents: IConcessionDocument[];
}

export interface IConcessionFormProps {
  scopeOptions?: import('src/redux/finance/financeWorkContextApi').FinanceScopeOption[] | null;
  open: boolean;
  onClose: (data?: any, refresh?: boolean) => void;
  onSaved?: (status: ConcessionRequestStatusEnum) => void;
  onBusyChange?: (busy: boolean) => void;
  student: IStudentInfo;
  editData?: IConcession;
  defaultBoardId?: string;
  defaultMediumId?: string;
  defaultStandardId?: string;
  defaultDivisionId?: string;
}

export interface IStudentTableProps {
  data: IStudentInfo[];
  onRequestConcession: (student: IStudentInfo) => void;
}

export interface IStudentAdminTableProps {
  data: IStudentInfo[];
  onViewConcession: (student: IStudentInfo) => void;
}

export interface ConcessionDecisionStudent {
  studentName?: string;
  name?: string;
  grNumber?: string | number;
  grNo?: string;
  rollNo?: string | number;
  standardName?: string;
  divisionName?: string;
}

export interface IReasonApprovalFormProps {
  onClose: (e: any, isSubmit: boolean) => void;
  mode?: string;
  selectedConcession?: (ConcessionDecisionStudent &
    { concessionTypeName?: string } &
    Pick<
      IStudentInfo,
      'studentConcessionTypeRequestId' | 'concessionRequestId' | 'id' | 'concurrencyStamp'
    >) | null;
  asDialog?: boolean;
}
