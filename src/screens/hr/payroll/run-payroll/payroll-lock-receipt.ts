import type { PayrollLockRequest } from 'src/redux/runPayroll/runPayrollApi';

export type LockReceipt = { operationId: string; count: number };

export function receiptKey(
  operator: string | undefined,
  tenant: string | undefined,
  year: string,
  month: string
) {
  return operator && tenant && year && month
    ? `hr:lock:${JSON.stringify([tenant, operator, year, month])}`
    : '';
}

export function receiptFor(request: PayrollLockRequest): LockReceipt {
  return { operationId: request.operationId, count: request.employeeIds.length };
}

// Tab-local lookup only. Never serialize the request, employee IDs or the override reason.
export function saveReceiptKey(key: string, request: PayrollLockRequest | null) {
  if (!key) return;
  try {
    if (request) sessionStorage.setItem(key, JSON.stringify(receiptFor(request)));
    else sessionStorage.removeItem(key);
  } catch {
    // Restricted or full storage still permits in-memory reconciliation.
  }
}

export function readReceiptKey(key: string): LockReceipt | null {
  if (!key) return null;
  try {
    const value = sessionStorage.getItem(key);
    if (!value) return null;
    const { operationId, count } = JSON.parse(value);
    if (
      typeof operationId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId) ||
      !Number.isSafeInteger(count) ||
      count < 1
    ) return null;
    return { operationId, count };
  } catch {
    return null;
  }
}
