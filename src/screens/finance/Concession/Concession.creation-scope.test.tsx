import React from 'react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { ConcessionRequestStatusEnum } from 'src/redux/finance/ConcessionManagement/types';

import Concession from './index';

const state = vi.hoisted(() => ({ tenantWide: true, formProps: {} as any }));
const restrictedScope = [
  { boardId: 'board', mediumId: 'medium', standardId: 'kg', divisionId: 'a' },
];
vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({ confirmPopup: { isChanges: false }, auth: { permissions: [] } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/utils/permissions', () => ({ hasGrantedPermission: () => true }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/customDialog', () => ({ default: () => null }));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/screens/finance/hooks/useFinanceAcademicFilters', () => ({
  useFinanceAcademicFilters: () => ({
    canViewAllTenant: state.tenantWide,
    scopeOptions: restrictedScope,
    selectedBoard: 'board',
    selectedMedium: 'medium',
    selectedStandardId: 'All Classes',
    selectedDivisionId: 'All Divisions',
  }),
}));
vi.mock('./Components/StudentConcessionTable', () => ({
  default: ({ primaryAction, initialTab }: any) => <><output>{initialTab}</output>{primaryAction}</>,
}));
vi.mock('./Components/ConcessionRequestApprove', () => ({ default: () => null }));
vi.mock('../ConcessionAdmin/ConcessionAdminViewForm', () => ({ default: () => null }));
vi.mock('./Components/ConcessionRequestForm', () => ({
  default: (props: any) => {
    state.formProps = props;
    return <button type="button" onClick={() => {
      props.onSaved(ConcessionRequestStatusEnum.APPROVED);
      props.onClose(null, true);
    }}>Save approved request</button>;
  },
}));

describe('concession creation class scope', () => {
  beforeEach(() => {
    state.tenantWide = true;
    state.formProps = {};
  });
  it('uses the complete class catalogue when the server confirms tenant-wide access', async () => {
    render(<Concession />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Concession Request' }));
    await waitFor(() => expect(state.formProps.scopeOptions).toBeNull());
  });
  it('retains the exact server creation scope for a restricted user', async () => {
    state.tenantWide = false;
    render(<Concession />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Concession Request' }));
    await waitFor(() => expect(state.formProps.scopeOptions).toEqual(restrictedScope));
  });
  it('opens Approved after saving an approved concession', async () => {
    render(<Concession />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Concession Request' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save approved request' }));
    expect(screen.getByText('approved')).toBeVisible();
  });
});
