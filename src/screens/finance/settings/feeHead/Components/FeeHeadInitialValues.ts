import type { IFeeHead } from './type';

export const getFeeHeadInitialValues = (editData?: IFeeHead | null) => ({
  feeCategoryId: editData?.feeCategoryId || '',
  name: editData?.name || '',
  module: editData?.module ?? 'none',
  description: editData?.description || '',
  isConcessionApplied: editData?.isConcessionApplied || false,
  incomeCategoryId: editData?.incomeCategoryId || '',
});
