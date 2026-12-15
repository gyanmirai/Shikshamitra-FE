import type { ReactNode } from 'react';
import type { UseBooleanReturn } from 'src/hooks/use-boolean';

import type { IParams } from 'src/components/customizabaleTable/types';

export interface IExpenseCategory {
  id: string;
  code?: string;
  name: string;
  description?: string;
  tags: string[];
  effectiveFrom?: string;
  effectiveTo?: string | null;
  concurrencyStamp: string;
  version: number;
  canDelete: boolean;
  isSystemCategory?: boolean;
  isUsedInDownstream: boolean;
  usageAreas?: string[];
  deactivationBlockers?: string[];
  isActive: boolean;
  deactivationReason?: string | null;
}

export interface IExpenseCategoryTableProps {
  data: IExpenseCategory[];
  emptyAction?: ReactNode;
  onDelete: (row: IExpenseCategory) => void;
  onEdit: (row: IExpenseCategory) => void;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  totalCount?: number;
  onServerPagination?: (page: number, rowsPerPage: number) => void;
  onServerSearch?: (searchTerm: string) => void;
  filters?: IParams['filters'];
  onServerFilter?: (filters: IParams['filters']) => void;
  page?: number;
  rowsPerPage?: number;
}

export interface IExpenseCategoryFormProps {
  open: UseBooleanReturn;
  onClose: (e: any, isSubmit: boolean) => void;
  editData?: IExpenseCategory | null;
}
