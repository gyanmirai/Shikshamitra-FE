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
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { FinanceSetupManagerHeader } from 'src/screens/finance/setup/embedding/FinanceSetupManagerHeader';

import FinancePolicyTable from '../components/FinancePolicyTable';
import FinancePolicyPanelLoading from '../components/FinancePolicyPanelLoading';

import type { IFinancePolicyRow } from '../types/finance-policy.types';

const ConcessionPolicyDrawer = lazy(() => import('../components/ConcessionPolicyDrawer'));

export default function ConcessionPolicyWorkspace() {
  const [selectedPolicy, setSelectedPolicy] = useState<IFinancePolicyRow | null>(null);
  const drawerOpen = useBoolean();

  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canCreate = hasGrantedPermission(
    permissions,
    financePermissions.policies.concessionPolicyActions.create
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
        description="Manage reusable concession rules and limits. Staff select an applicable policy on each concession request."
        heading="Concession Policy"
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
                Add Concession Policy
              </Button>
            )}
          </Stack>
        }

        links={[
          { name: 'Finance', href: financePaths.dashboard },
          { name: 'Policies & Rules', href: financePaths.policies.root },
          { name: 'Concession Policy' },
        ]}
      />

      <Box
        sx={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
      >
        <FinancePolicyTable policyType="concession" onAdd={handleAdd} onEdit={handleEdit} />
      </Box>

      {drawerOpen.value && (
        <Suspense fallback={<FinancePolicyPanelLoading onClose={drawerOpen.onFalse} />}>
          <ConcessionPolicyDrawer
            open
            onClose={drawerOpen.onFalse}
            editData={selectedPolicy}
            academicYearId={academicYearId}
          />
        </Suspense>
      )}
    </Box>
  );
}
