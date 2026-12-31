import type { Dayjs } from 'dayjs';
import type { FileData } from 'src/components/custom-upload';

import dayjs from 'dayjs';

import { BankAccountType, type IBankAccount } from './type';

export const getBankAccountInitialValues = (editData?: IBankAccount | null) => ({
  document: (editData?.document
    ? {
        filePath: undefined,
        name: editData.document.fileName,
        type: editData.document.contentType,
        size: editData.document.size,
      }
    : null) as FileData | File | null,
  documentChanged: false,
  openingBalance: editData?.openingBalance == null ? '' : String(editData.openingBalance),
  bankName: editData?.bankName || '',
  branchName: editData?.branchName || '',
  branchAddress: editData?.branchAddress || '',
  accountHolderName: editData?.accountHolderName || '',
  accountType: editData?.accountType ?? BankAccountType.Saving,
  accountNumber: editData?.accountNumber || '',
  purpose: editData?.purpose || '',
  ifscCode: editData?.ifscCode || '',
  upiId: editData?.upiId || '',
  effectiveFrom: (editData?.effectiveFrom
    ? dayjs(editData.effectiveFrom.slice(0, 10))
    : dayjs().startOf('day')) as Dayjs | null,
  effectiveTo: editData?.effectiveTo ? dayjs(editData.effectiveTo.slice(0, 10)) : null,
  effectiveFromIncomplete: false,
  effectiveToIncomplete: false,
  concurrencyStamp: editData?.concurrencyStamp || '',
});
