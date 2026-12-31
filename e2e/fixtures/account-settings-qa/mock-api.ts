import { useMemo, useSyncExternalStore } from 'react';

// Local-only synthetic fixture. These hooks never call the live API.
type Kind = 'Income' | 'Expense' | 'Bank';
type Row = Record<string, any>;
const canDeleteSetting = (row: Row) =>
  !row.isSystemCategory && !row.isUsedInDownstream && !row.isActive;

const seed: Record<Kind, Row[]> = {
  Income: [
    {
      id: 'income-qa',
      name: 'Class 10 शुल्क & Fees',
      tags: ['qa', 'शुल्क'],
      description: 'QA income शुल्क <b>literal</b>',
      isActive: true,
      concurrencyStamp: '1',
      version: 1,
      canDelete: false,
      deletionBlockedReason: 'Deactivate this category before deleting it.',
    },
    {
      id: 'income-used-qa',
      name: 'Historical Donations',
      tags: [],
      isActive: false,
      isUsedInDownstream: true,
      deletionBlockedReason: 'Used by transactions.',
      concurrencyStamp: '1',
      version: 1,
      canDelete: false,
    },
  ],
  Expense: [
    {
      id: 'expense-qa',
      name: 'Class 10 खर्च & Fees',
      tags: ['qa', 'खर्च'],
      description: 'QA expense खर्च <b>literal</b>',
      isActive: true,
      concurrencyStamp: '1',
      version: 1,
      canDelete: false,
    },
  ],
  Bank: [
    {
      id: 'bank-qa',
      bankName: 'QA Bank 10 बैंक & Co',
      branchName: 'QA Branch 2',
      accountHolderName: 'School 10 संस्था',
      accountType: 0,
      accountNumber: '000001',
      maskedAccountNumber: '**0001',
      ifscCode: 'QAAA0123456',
      upiId: 'qa.bank@qa',
      maskedUpiId: '***@qa',
      branchAddress: 'पता <b>literal</b>',
      purpose: 'शुल्क synthetic metadata',
      effectiveFrom: '2026-10-14',
      effectiveTo: '',
      isActive: true,
      concurrencyStamp: '1',
      version: 1,
      canDelete: false,
    },
  ],
};
const startEmpty = new URLSearchParams(window.location.search).has('empty');
let state: Record<Kind, Row[]> = startEmpty
  ? { Income: [], Expense: [], Bank: [] }
  : JSON.parse(localStorage.getItem('accounts-qa-fixture') || 'null') || seed;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function publish(next: typeof state) {
  state = next;
  if (!startEmpty) localStorage.setItem('accounts-qa-fixture', JSON.stringify(state));
  listeners.forEach((listener) => listener());
}
function useRows(kind: Kind) {
  return useSyncExternalStore(subscribe, () => state[kind]);
}
function useList(kind: Kind, params: Row = {}) {
  const rows = useRows(kind);
  const term = String(params.search || '').toLowerCase();
  const matches = rows.filter((row) =>
    (kind === 'Bank' ? `${row.bankName} ${row.branchName} ${row.accountHolderName}` : row.name)
      .toLowerCase()
      .includes(term)
  );
  const pageSize = params.pageSize || 10;
  const data = useMemo(() => ({
      items: matches
        .slice(((params.page || 1) - 1) * pageSize, (params.page || 1) * pageSize)
        .map((row) => {
          const result = { ...row, canDelete: canDeleteSetting(row) };
          return kind === 'Bank'
            ? { ...result, accountNumber: null, upiId: null, ifscCode: 'QAAA*******', document: null }
            : result;
        }),
      totalCount: matches.length,
    }), [kind, rows, term, pageSize, params.page]);
  return {
    data,
    currentData: data,
    isLoading: false,
    isFetching: false,
    refetch: () => publish({ ...state }),
  };
}
function useMutation(kind: Kind, action: 'create' | 'update' | 'status' | 'delete') {
  useRows(kind);
  return [
    (args: Row | string) => ({
      unwrap: async () => {
        const input = typeof args === 'string' ? { id: args } : args;
        const id =
          input.id || input.incomeCategoryId || input.expenseCategoryId || input.bankAccountId;
        const body = input.body || {};
        const duplicate = state[kind].some(
          (row) =>
            row.id !== id &&
            (kind === 'Bank'
              ? row.accountNumber === body.accountNumber
              : row.name?.trim().toLowerCase() === body.name?.trim().toLowerCase())
        );
        if (duplicate && action !== 'status' && action !== 'delete')
          throw {
            status: 409,
            data: {
              errorCode: 'Finance:Accounts:Settings:DuplicateName',
              detail: 'A record with this name or account number already exists for this academic year.',
            },
          };
        let result: Row;
        if (action === 'create') {
          result = {
            ...body,
            id: crypto.randomUUID(),
            isActive: true,
            version: 1,
            concurrencyStamp: '1',
            canDelete: false,
            ...(kind === 'Income' && {
              deletionBlockedReason: 'Deactivate this category before deleting it.',
            }),
          };
          publish({ ...state, [kind]: [...state[kind], result] });
        } else {
          const existing = state[kind].find((row) => row.id === id);
          result = { ...existing, ...body };
          if (kind === 'Bank') result.document = body.removeDocument ? undefined : body.document ?? existing?.document;
          result.version = (result.version || 1) + 1;
          result.concurrencyStamp = String(result.version);
          result.canDelete = canDeleteSetting(result);
          if (kind === 'Income') {
            const dependencyReason = result.isUsedInDownstream
              ? result.deletionBlockedReason || 'This income category is in use.'
              : null;
            result.deletionBlockedReason = dependencyReason ?? (
              result.isActive ? 'Deactivate this category before deleting it.' : null
            );
            if (action === 'delete' && !result.canDelete) {
              throw { status: 409, data: { detail: result.deletionBlockedReason } };
            }
          }
          if (kind === 'Bank') {
            result.maskedAccountNumber =
              '*'.repeat(Math.max(0, result.accountNumber.length - 4)) +
              result.accountNumber.slice(-4);
            result.maskedUpiId = result.upiId ? '***@' + result.upiId.split('@')[1] : null;
          }
          publish({
            ...state,
            [kind]:
              action === 'delete'
                ? state[kind].filter((row) => row.id !== id)
                : state[kind].map((row) => (row.id === id ? result : row)),
          });
        }
        return kind === 'Bank' ? { ...result, document: bankDocumentMetadata(result) } : result;
      },
    }),
    { isLoading: false },
  ] as const;
}
type HistoryQuery = string | { id: string; skipCount?: number; maxResultCount?: number };
function useHistory(kind: Kind, input: HistoryQuery) {
  const id = typeof input === 'string' ? input : input.id;
  const skip = typeof input === 'string' ? 0 : input.skipCount || 0;
  const take = typeof input === 'string' ? 50 : input.maxResultCount || 50;
  const rows = useRows(kind);
  const row = rows.find((item) => item.id === id);
  const creationFields = [
    { fieldName: 'Name', newValue: JSON.stringify(row?.name) },
    { fieldName: 'IsActive', newValue: 'true' },
    { fieldName: 'Description', newValue: 'null' },
    { fieldName: 'EffectiveFrom', newValue: 'null' },
    { fieldName: 'EffectiveTo', newValue: 'null' },
    { fieldName: 'DeactivationReason', newValue: 'null' },
    { fieldName: 'DefaultAccountHeadId', newValue: '"internal-account-id"' },
    { fieldName: 'Code', newValue: '"3A251E846DEA63D42F401CE39C8F04E9"' },
  ];
  const updateFields = [
    {
      fieldName: 'Name',
      originalValue: JSON.stringify(row?.name),
      newValue: JSON.stringify(row?.name),
    },
    { fieldName: 'Description', originalValue: '"Previous description"', newValue: 'null' },
  ];
  const categoryFields: Record<number, typeof updateFields | typeof creationFields> = {
    1: creationFields,
    120: updateFields,
  };
  return {
    currentData: {
      items: row
        ? Array.from({ length: 120 }, (_, index) => ({
              id: `${id}-${120 - index}`,
              versionNumber: 120 - index,
              changeAction: index === 119 ? 'created' : 'updated',
              actorName: 'QA Fixture',
              changeTime: '2026-10-14T07:00:00Z',
              changedFields: kind === 'Bank' ? [] : (categoryFields[120 - index] ?? []),
            })).slice(skip, skip + take)
        : [],
      totalCount: row ? 120 : 0,
    },
    isFetching: false,
    isError: false,
    refetch: () => {},
  };
}
export const useGetIncomeCategoriesQuery = (params?: Row) => useList('Income', params);
export const useGetExpenseCategoryQuery = (params?: Row) => useList('Expense', params);
function bankDocumentMetadata(row?: Row) {
  const attachment = row?.document;
  if (!attachment?.content) return null;
  const extension = attachment.fileName.split('.').pop()?.toLowerCase();
  const contentType = extension === 'pdf' ? 'application/pdf'
    : extension === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : extension === 'png' ? 'image/png' : 'image/jpeg';
  return { fileName: attachment.fileName, contentType, size: atob(attachment.content).length };
}

export function useGetBankAccountDocumentQuery(id: string, options?: { skip?: boolean }) {
  const row = useRows('Bank').find((bank) => bank.id === id);
  return {
    currentData: options?.skip ? undefined : { document: bankDocumentMetadata(row) },
    isFetching: false,
    isError: false,
    refetch: () => {},
  };
}

export const useDownloadBankAccountDocumentMutation = () => [
  (id: string) => ({
    unwrap: async () => {
      const row = state.Bank.find((bank) => bank.id === id);
      const metadata = bankDocumentMetadata(row);
      if (!metadata) throw new Error('No supporting document');
      return new Blob([Uint8Array.from(atob(row!.document.content), (character) => character.charCodeAt(0))], { type: metadata.contentType });
    },
  }),
  { isLoading: false },
] as const;
export const useGetBankAccountQuery = (params?: Row) => useList('Bank', params);
export const usePostIncomeCategoryMutation = () => useMutation('Income', 'create');
export const usePutIncomeCategoryMutation = () => useMutation('Income', 'update');
export const useDeleteIncomeCategoryMutation = () => useMutation('Income', 'delete');
export const usePatchIncomeCategoryStatusMutation = () => useMutation('Income', 'status');
export const usePostExpenseCategoryMutation = () => useMutation('Expense', 'create');
export const usePutExpenseCategoryMutation = () => useMutation('Expense', 'update');
export const useDeleteExpenseCategoryMutation = () => useMutation('Expense', 'delete');
export const usePatchExpenseCategoryStatusMutation = () => useMutation('Expense', 'status');
export const usePostBankAccountMutation = () => useMutation('Bank', 'create');
export const usePutBankAccountMutation = () => useMutation('Bank', 'update');
export function useGetBankAccountVersionImpactQuery(
  { id, bankName }: { id: string; bankName: string },
  options?: { skip?: boolean }
) {
  const bank = useRows('Bank').find((row) => row.id === id);
  const count = bank?.id === 'bank-qa' && bankName !== bank.bankName ? 1 : 0;
  return {
    currentData: options?.skip
      ? undefined
      : {
          updatableUseCount: count,
          updatableIncomeCount: count,
          updatableExpenseCount: 0,
          existingUsesToken: count ? `fixture-${bank?.concurrencyStamp}` : null,
        },
    isFetching: false,
    isError: false,
    refetch: () => {},
  };
}
export const useDeleteBankAccountMutation = () => useMutation('Bank', 'delete');
export const usePatchBankAccountStatusMutation = () => useMutation('Bank', 'status');
export const useSetDefaultBankAccountMutation = () => [
  ({ id, concurrencyStamp }: { id: string; concurrencyStamp: string }) => ({
    unwrap: async () => {
      const target = state.Bank.find((bank) => bank.id === id);
      if (!target?.isActive || target.concurrencyStamp !== concurrencyStamp)
        throw { status: 409, data: { detail: 'Refresh the bank account and try again.' } };
      publish({
        ...state,
        Bank: state.Bank.map((bank) => ({ ...bank, isDefault: bank.id === id })),
      });
    },
  }),
  { isLoading: false },
] as const;
export const useGetIncomeCategoryVersionsQuery = (id: HistoryQuery) => useHistory('Income', id);
export const useGetExpenseCategoryVersionsQuery = (id: HistoryQuery) => useHistory('Expense', id);
export const useGetBankAccountVersionsQuery = (id: HistoryQuery) => useHistory('Bank', id);
export const useLazyGetBankAccountByIdQuery = () =>
  [(id: string) => ({ unwrap: async () => {
    const row = state.Bank.find((bank) => bank.id === id);
    return { ...row, document: bankDocumentMetadata(row), academicYearId: 'qa-year' };
  } })] as const;
const mockApi = { util: { updateQueryData: () => () => ({ undo: () => {} }) } };
export const incomeCategoryApi = mockApi;
export const expenseCategoryApi = mockApi;
export const bankAccountApi = mockApi;
