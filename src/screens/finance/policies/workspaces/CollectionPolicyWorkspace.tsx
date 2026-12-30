'use client';

import { FinanceInsightsHeaderSlot } from 'src/screens/finance/components/FinanceInsights';
import type { RootState } from 'src/redux/store';

import { lazy, Suspense, useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Button, Stack } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import { FinanceSetupManagerHeader } from 'src/screens/finance/setup/embedding/FinanceSetupManagerHeader';

import FinancePolicyTable from '../components/FinancePolicyTable';
import FinancePolicyPanelLoading from '../components/FinancePolicyPanelLoading';

import type { IFinancePolicyRow } from '../types/finance-policy.types';

const CollectionPolicyDrawer = lazy(() => import('../components/CollectionPolicyDrawer'));
const ExceptionWindowsDialog = lazy(() => import('../components/ExceptionWindowsDialog'));

export default function CollectionPolicyWorkspace() {
  const [selectedPolicy, setSelectedPolicy] = useState<IFinancePolicyRow | null>(null);
  const drawerOpen = useBoolean();
  const exceptionWindowsOpen = useBoolean();

  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const collectionPermissions = financePermissions.policies.collectionPolicyActions;
  const canCreate = hasGrantedPermission(permissions, collectionPermissions.create);
  const canManageExceptionWindows = hasGrantedPermission(
    permissions,
    collectionPermissions.manageExceptionWindow
  );
  const academicYearId = currentYear?.id || '';

  const handleAdd = () => {
    setSelectedPolicy(null);
    drawerOpen.onTrue();
  };

  const handleEdit = (row: IFinancePolicyRow) => {
    setSelectedPolicy(row);
    drawerOpen.onTrue();
  };

  return (
    <Box sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <FinanceSetupManagerHeader
        editorOpen={drawerOpen.value}
        description="Configure payment priority, receipts, grace periods, and late fees."
        heading="Collection Policy"
        action={
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <FinanceInsightsHeaderSlot />
            {canCreate && (
              <Button
                variant="contained"
                size="small"
                startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                onClick={handleAdd}
                disabled={!academicYearId}
              >
                Add Collection Policy
              </Button>
            )}
          </Stack>
        }

        links={[
          { name: 'Finance', href: '/finance/dashboard' },
          { name: 'Policies & Rules', href: '/finance/policies' },
          { name: 'Collection Policy' },
        ]}
      />

      <Box
        sx={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
      >
        <FinancePolicyTable policyType="collection" onAdd={handleAdd} onEdit={handleEdit} />
      </Box>

      {drawerOpen.value && (
        <Suspense fallback={<FinancePolicyPanelLoading onClose={drawerOpen.onFalse} />}>
          <CollectionPolicyDrawer
            open
            onClose={drawerOpen.onFalse}
            editData={selectedPolicy}
            academicYearId={academicYearId}
          />
        </Suspense>
      )}

      {exceptionWindowsOpen.value && (
        <Suspense fallback={<FinancePolicyPanelLoading dialog onClose={exceptionWindowsOpen.onFalse} />}>
          <ExceptionWindowsDialog open onClose={exceptionWindowsOpen.onFalse} />
        </Suspense>
      )}
    </Box>
  );
}
