import type { ReactNode } from 'react';
import type { IParams } from 'src/components/customizabaleTable/types';

export enum BankAccountType {
  Saving = 0,
  Current = 1,
}

export interface BankAccountDocumentInfo {
  fileName: string;
  contentType: string;
  size: number;
}

export interface IBankAccount {
  document?: BankAccountDocumentInfo | null;
  id: string;
  code?: string;
  bankName: string;
  branchName: string;
  branchAddress?: string;
  accountHolderName: string;
  accountType: BankAccountType;
  accountNumber?: string;
  maskedAccountNumber: string;
  purpose?: string;
  ifscCode: string;
  upiId?: string;
  maskedUpiId?: string | null;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  concurrencyStamp: string;
  version: number;
  canDelete: boolean;
  isUsedInDownstream: boolean;
  usageAreas?: string[];
  deactivationBlockers?: string[];
  isActive: boolean;
  isDefault?: boolean;
  openingBalance?: number | null;
  deactivationReason?: string | null;
}

export interface IBankAccountTableProps {
  data: IBankAccount[];
  emptyAction?: ReactNode;
  onDelete: (data: IBankAccount) => void;
  onEdit: (data: IBankAccount) => void;
  onView: (data: IBankAccount) => void;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  totalCount?: number;
  onServerPagination?: (page: number, rowsPerPage: number) => void;
  onServerSearch?: (searchTerm: string) => void;
  searchTerm?: string;
  filters?: IParams['filters'];
  onServerFilter?: (filters: IParams['filters']) => void;
  page?: number;
  rowsPerPage?: number;
}

export interface IBankAccountFormProps {
  open: any;
  onClose: (e: any, isSubmit?: boolean) => void;
  editData: IBankAccount | null;
}
