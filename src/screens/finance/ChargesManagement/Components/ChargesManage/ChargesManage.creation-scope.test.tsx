import type { FinanceScopeOption } from 'src/redux/finance/financeWorkContextApi';

import React from 'react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import ChargesManagement from './index';

import type { IUpdateChargeFormProps } from '../UpdateChargeForm/types';

const state = vi.hoisted(() => ({
  tenantWide: true as boolean | undefined,
  scopeOptions: [] as FinanceScopeOption[],
  formProps: null as IUpdateChargeFormProps | null,
}));
const restrictedScope: FinanceScopeOption[] = [
  {
    boardId: 'board',
    mediumId: 'medium',
    stageId: 'stage',
    standardId: 'kg',
    divisionId: 'a',
  },
];

vi.mock('react-redux', () => ({
  useSelector: (select: any) => select({ confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/screens/finance/hooks/useFinanceAcademicFilters', () => ({
  useFinanceAcademicFilters: () => ({
    canViewAllTenant: state.tenantWide,
    scopeOptions: state.scopeOptions,
    selectedBoard: 'board',
    selectedMedium: 'medium',
    selectedStandardId: 'All Classes',
    selectedDivisionId: 'All Divisions',
  }),
}));
vi.mock('../../useChargePermissions', () => ({
  useChargePermissions: () => ({ canAdd: true }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({ default: () => [vi.fn(), {}] }));
vi.mock('src/redux/finance/ChargeManagement/chargeApi', () => ({
  useDeleteChargeMutation: vi.fn(),
  useVoidChargeMutation: vi.fn(),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/custom-tooltip', () => ({ default: () => null }));
vi.mock('src/components/customDialog', () => ({
  default: () => null,
  DialogScrollContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('./Component/ChargesTable', () => ({
  default: ({ primaryAction }: { primaryAction: React.ReactNode }) => primaryAction,
}));
vi.mock('./Component/ViewChargeForm', () => ({ default: () => null }));
vi.mock('./Component/ChargeApproveRejectForm', () => ({ default: () => null }));
vi.mock('../ChargeApprovalReview', () => ({ ChargeApprovalReview: () => null }));
vi.mock('../UpdateChargeForm', () => ({
  UpdateChargeForm: (props: IUpdateChargeFormProps) => {
    state.formProps = props;
    return <div>Charge creation form</div>;
  },
}));

async function openCreation() {
  const view = render(<ChargesManagement />);
  fireEvent.click(screen.getByRole('button', { name: 'Add Charge' }));
  expect(await screen.findByText('Charge creation form')).toBeVisible();
  return view;
}

describe('charge creation class scope', () => {
  beforeEach(() => {
    state.tenantWide = true;
    state.scopeOptions = restrictedScope;
    state.formProps = null;
  });

  it('uses the full class catalogue for server-confirmed tenant-wide access', async () => {
    await openCreation();
    expect(state.formProps?.scopeOptions).toBeNull();
  });

  it('allows the full catalogue for an admin before any student scope exists', async () => {
    state.scopeOptions = [];
    await openCreation();
    expect(state.formProps?.scopeOptions).toBeNull();
  });

  it.each([false, undefined])(
    'preserves the exact server scope when full access is %s',
    async (access) => {
      state.tenantWide = access;
      await openCreation();
      expect(state.formProps?.scopeOptions).toBe(restrictedScope);
    }
  );

  it('keeps an empty restricted scope closed rather than exposing all classes', async () => {
    state.tenantWide = false;
    state.scopeOptions = [];
    await openCreation();
    expect(state.formProps?.scopeOptions).toEqual([]);
  });

  it('reapplies restrictions when the current context no longer grants full access', async () => {
    const view = await openCreation();
    expect(state.formProps?.scopeOptions).toBeNull();
    state.tenantWide = false;
    view.rerender(<ChargesManagement />);
    expect(state.formProps?.scopeOptions).toBe(restrictedScope);
  });
});
