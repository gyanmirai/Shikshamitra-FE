import { act, renderHook } from '@testing-library/react';
import { it, vi, expect, describe, beforeEach } from 'vitest';

import { useCollectionPolicyForm } from './useCollectionPolicyForm';

const mocks = vi.hoisted(() => ({
  listQuery: vi.fn(() => ({ data: { items: [] }, currentData: { items: [] } })),
  createHook: vi.fn(),
  updateHook: vi.fn(),
  createPolicy: vi.fn(),
  updatePolicy: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: () => ({ currentYear: { id: 'academic-year-1' } }),
}));

vi.mock('src/hooks/use-boolean', () => ({
  useBoolean: () => ({
    value: false,
    onTrue: vi.fn(),
    onFalse: vi.fn(),
  }),
}));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

vi.mock('src/redux/feeHeadManage/feeHeadManageApi', () => ({
  useGetActiveFeeHeadsQuery: () => ({ data: [] }),
}));

vi.mock('src/redux/finance/financeRoutingApi', () => ({
  useGetFinanceRoutingOptionsQuery: () => ({
    currentData: { incomeCategories: [], bankAccounts: [], expenseCategories: [] },
    refetch: vi.fn(),
  }),
}));
vi.mock('src/redux/finance/collectionPolicy', () => ({
  useGetCollectionPoliciesQuery: mocks.listQuery,
  useCreateCollectionPolicyMutation: mocks.createHook,
  useUpdateCollectionPolicyMutation: mocks.updateHook,
}));

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: { currentQueryAndMutation: unknown }) =>
    currentQueryAndMutation === mocks.createHook
      ? [mocks.createPolicy, { isLoading: false }]
      : [mocks.updatePolicy, { isLoading: false }],
}));

describe('useCollectionPolicyForm submission validation', () => {
  it('does not request default-policy choices until the editor opens and requests only one row', () => {
    const { rerender } = renderHook(
      ({ open }) => useCollectionPolicyForm({ open, onClose: vi.fn(), academicYearId: 'year' }),
      { initialProps: { open: false } }
    );
    expect(mocks.listQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    rerender({ open: true });
    expect(mocks.listQuery).toHaveBeenLastCalledWith(
      { academicYearId: 'year', status: 'Active', skipCount: 0, maxResultCount: 1 },
      { skip: false, refetchOnMountOrArgChange: true }
    );
  });
  it('saves a common late-fee rule without fee heads or per-head overrides', async () => {
    const { result } = renderHook(() =>
      useCollectionPolicyForm({
        open: true,
        onClose: vi.fn(),
        academicYearId: 'year',
        editData: {
          id: 'legacy-policy',
          policyName: 'Common late fees',
          status: 'Draft',
          enableLateFee: true,
          flatAmount: 100,
          lateFeeType: 'Flat',
          lateFeeApplyOnFeeHeads: ['historical-head'],
          feeHeadOverrides: [{ feeHeadId: 'historical-head', overrideMode: 'NoLateFee' }],
        } as never,
      })
    );
    expect(result.current.formik.values.lateFeeApplyOnFeeHeads).toEqual([]);
    expect(result.current.formik.values.feeHeadOverrides).toEqual([]);
    expect(result.current.prerequisites).toEqual([]);
    await act(async () => {
      await result.current.handleCustomSubmit('Draft');
    });
    expect(mocks.updatePolicy).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.versionReview!.save({
        expectedPolicyVersion: 1,
        updateExistingUses: false,
      });
    });
    expect(mocks.updatePolicy).toHaveBeenCalledWith({
      id: 'legacy-policy',
      body: expect.objectContaining({
        enableLateFee: true,
        flatAmount: 100,
        lateFeeApplyOnFeeHeads: [],
        feeHeadOverrides: [],
        expectedPolicyVersion: 1,
        updateExistingUses: false,
      }),
    });
  });

  it('rejects a loaded policy name with special characters before saving', async () => {
    const { result } = renderHook(() =>
      useCollectionPolicyForm({
        open: true,
        onClose: vi.fn(),
        academicYearId: 'year',
        editData: { id: 'policy', policyName: 'Old@Policy', status: 'Draft' } as never,
      })
    );
    expect(result.current.checks.nameValid).toBe(false);
    await act(async () => {
      await result.current.handleCustomSubmit('Draft');
    });
    expect(result.current.formik.errors.policyName).toBe(
      'Collection Policy Name can only contain letters, numbers, and spaces'
    );
    expect(mocks.updatePolicy).not.toHaveBeenCalled();
  });

  it.each(['Combined', 'Separate'] as const)(
    'saves and restores the %s receipt option',
    async (receiptGrouping) => {
      const { result } = renderHook(() =>
        useCollectionPolicyForm({
          open: true,
          onClose: vi.fn(),
          academicYearId: 'year',
          editData: {
            id: 'policy',
            policyName: 'Receipt policy',
            status: 'Draft',
            receiptGrouping,
          } as never,
        })
      );
      expect(result.current.formik.values.receiptGrouping).toBe(receiptGrouping);
      await act(async () => {
        await result.current.handleCustomSubmit('Draft');
      });
      await act(async () => {
        await result.current.versionReview!.save({
          expectedPolicyVersion: 1,
          updateExistingUses: false,
        });
      });
      expect(mocks.updatePolicy).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({ receiptGrouping }),
        })
      );
    }
  );

  it('keeps separate receipts for a historical policy without a receipt option', () => {
    const { result } = renderHook(() =>
      useCollectionPolicyForm({
        open: true,
        onClose: vi.fn(),
        editData: { id: 'historical', policyName: 'Historical policy', status: 'Draft' } as never,
      })
    );
    expect(result.current.formik.values.receiptGrouping).toBe('Separate');
  });

  it('blocks an invalid receipt option before saving', async () => {
    const { result } = renderHook(() =>
      useCollectionPolicyForm({ open: true, onClose: vi.fn(), academicYearId: 'year' })
    );
    await act(async () => {
      await result.current.formik.setFieldValue('policyName', 'Receipt policy');
      await result.current.formik.setFieldValue('receiptGrouping', 'Unknown');
    });
    await act(async () => {
      await result.current.handleCustomSubmit('Draft');
    });
    expect(mocks.createPolicy).not.toHaveBeenCalled();
    expect(result.current.formik.errors.receiptGrouping).toBeTruthy();
  });

  it('defaults new policies to installments and retains historical selection order on edit', () => {
    const created = renderHook(() =>
      useCollectionPolicyForm({ open: true, onClose: vi.fn(), academicYearId: 'year' })
    );
    expect(created.result.current.formik.values.allocationBasis).toBe('Installment');
    const legacy = renderHook(() =>
      useCollectionPolicyForm({
        open: true,
        onClose: vi.fn(),
        editData: { id: 'old-policy' } as never,
      })
    );
    expect(legacy.result.current.formik.values.allocationBasis).toBe('Legacy');
    const configured = renderHook(() =>
      useCollectionPolicyForm({
        open: true,
        onClose: vi.fn(),
        editData: { id: 'saved-policy', allocationBasis: 'FeeHead' } as never,
      })
    );
    expect(configured.result.current.formik.values.allocationBasis).toBe('FeeHead');
  });
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createPolicy.mockReturnValue({ unwrap: vi.fn().mockResolvedValue({}) });
    mocks.updatePolicy.mockReturnValue({ unwrap: vi.fn().mockResolvedValue({}) });
  });

  it.each(['Calendar', 'WorkingDay'])(
    'saves a legacy %s policy without a configurable day type and keeps the calendar-day preview',
    async (gracePeriodType) => {
      const { result } = renderHook(() =>
        useCollectionPolicyForm({
          open: true,
          onClose: vi.fn(),
          editData: {
            id: 'legacy-policy',
            policyName: 'Calendar day collection policy',
            status: 'Active',
            enableLateFee: true,
            gracePeriodDays: 2,
            gracePeriodType,
            lateFeeApplyOnFeeHeads: ['fee-head-1'],
            lateFeeType: 'PerDay',
            amountPerDay: 20,
            lateFeeIncomeCategoryId: 'income-category-1',
          } as never,
        })
      );

      expect(result.current.checks.isReadyToPublish).toBe(true);
      expect(result.current.calculatedLateFee).toBe(160); // (10 calendar days - 2 grace days) * 20
      await act(async () => {
        await result.current.handleCustomSubmit('Active');
      });
      await act(async () => {
        await result.current.versionReview!.save({
          expectedPolicyVersion: 1,
          updateExistingUses: false,
        });
      });
      expect(mocks.updatePolicy).toHaveBeenCalledOnce();
      const { body } = mocks.updatePolicy.mock.calls[0][0];
      expect(body.gracePeriodDays).toBe(2);
      expect(body).not.toHaveProperty('gracePeriodType');
    }
  );

  it('allows editing legacy unused zero formulas while keeping an active zero invalid', async () => {
    const { result } = renderHook(() =>
      useCollectionPolicyForm({
        open: true,
        onClose: vi.fn(),
        editData: {
          id: 'legacy-policy',
          policyName: 'Legacy policy',
          status: 'Draft',
          enableLateFee: true,
          lateFeeType: 'PerDay',
          amountPerDay: 50,
          flatAmount: 0,
          percentage: 0,
          amountPerWeek: 0,
          amountPerMonth: 0,
          lateFeeApplyOnFeeHeads: ['fee-head-1'],
        } as never,
      })
    );
    expect(result.current.formik.values.flatAmount).toBeNull();
    expect(result.current.formik.values.percentage).toBeNull();
    await act(async () => {
      await result.current.handleCustomSubmit('Draft');
    });
    await act(async () => {
      await result.current.versionReview!.save({
        expectedPolicyVersion: 1,
        updateExistingUses: false,
      });
    });
    expect(mocks.updatePolicy).toHaveBeenCalled();
    await act(async () => {
      await result.current.formik.setFieldValue('amountPerDay', 0);
    });
    await act(async () => {
      await result.current.handleCustomSubmit('Draft');
    });
    expect(result.current.formik.errors.amountPerDay).toBeTruthy();
    expect(mocks.updatePolicy).toHaveBeenCalledTimes(1);
  });

  it('blocks Save Draft when Grace Period is empty and shows only inline Formik errors', async () => {
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useCollectionPolicyForm({ open: true, onClose, academicYearId: 'academic-year-1' })
    );

    await act(async () => {
      await result.current.formik.setValues({
        ...result.current.formik.values,
        policyName: 'Standard Collection Policy',
        enableLateFee: true,
        gracePeriodDays: '' as never,
        lateFeeApplyOnFeeHeads: ['fee-head-1'],
        lateFeeType: 'Flat',
        flatAmount: 100,
      });
    });

    await act(async () => {
      await result.current.handleCustomSubmit('Draft');
    });

    expect(result.current.formik.errors.gracePeriodDays).toBe('Grace Period is required');
    expect(result.current.formik.touched.gracePeriodDays).toBe(true);
    expect(mocks.createPolicy).not.toHaveBeenCalled();
    expect(mocks.updatePolicy).not.toHaveBeenCalled();
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ['Flat', 'flatAmount', 1000000],
    ['PerDay', 'amountPerDay', 1000000],
    ['PerWeek', 'amountPerWeek', 1000000],
    ['PerMonth', 'amountPerMonth', 1000000],
    ['Percentage', 'percentage', 100.01],
    ['Compound', 'percentage', Infinity],
    ['Flat', 'flatAmount', '1e2'],
    ['Flat', 'maximumLateFeeAmount', 0],
    ['Flat', 'maximumChargingDays', 366],
    ['Flat', 'gracePeriodDays', 1.5],
  ])(
    'blocks invalid %s %s supplied through existing records or programmatic input',
    async (type, field, value) => {
      const { result } = renderHook(() =>
        useCollectionPolicyForm({ open: true, onClose: vi.fn() })
      );
      await act(async () => {
        await result.current.formik.setValues({
          ...result.current.formik.values,
          policyName: 'Standard Collection Policy',
          enableLateFee: true,
          lateFeeApplyOnFeeHeads: ['fee-head-1'],
          lateFeeType: type as never,
          flatAmount: 100,
          [field]: value,
        });
      });
      await act(async () => {
        await result.current.handleCustomSubmit('Draft');
      });
      expect(
        result.current.formik.errors[field as keyof typeof result.current.formik.errors]
      ).toBeTruthy();
      expect(mocks.createPolicy).not.toHaveBeenCalled();
      expect(result.current.checks.numericValid).toBe(false);
      expect(Number.isFinite(result.current.calculatedLateFee)).toBe(false);
    }
  );

  it('does not display arbitrary clamped totals for valid compound growth beyond safe preview precision', async () => {
    const { result } = renderHook(() => useCollectionPolicyForm({ open: true, onClose: vi.fn() }));
    await act(async () => {
      await result.current.formik.setValues({
        ...result.current.formik.values,
        enableLateFee: true,
        lateFeeType: 'Compound',
        percentage: 100,
      });
      result.current.setCalcDaysLate(365);
    });
    expect(result.current.checks.numericValid).toBe(true);
    expect(Number.isFinite(result.current.calculatedLateFee)).toBe(false);
    expect(Number.isFinite(result.current.allocatedPayment)).toBe(false);
    expect(Number.isFinite(result.current.remainingBalance)).toBe(false);
    await act(async () => {
      await result.current.formik.setFieldValue('maximumLateFeeAmount', 999999);
    });
    expect(result.current.calculatedLateFee).toBe(999999);
  });
});
