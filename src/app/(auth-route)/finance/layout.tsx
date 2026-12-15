'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { View403 } from 'src/sections/error';
import { financePermissions } from 'src/constants/finance-menu';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';
import { FinanceInsightsProvider } from 'src/screens/finance/components/FinanceInsights';
import { FinancePageSkeleton } from 'src/screens/finance/components/FinanceContentSkeletons';

const FinanceLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { permissions, loading, permissionsInitialized } = useSelector((state: RootState) => state.auth);

  const hasPermission = permissions.find(
    (perm: any) => perm.name === financePermissions.root
  )?.isGranted;

  if (loading || !permissionsInitialized) return <FinancePageSkeleton />;
  return hasPermission ? (
    <CompactHeaderHelpContext.Provider value>
      <FinanceInsightsProvider>{children}</FinanceInsightsProvider>
    </CompactHeaderHelpContext.Provider>
  ) : (
    <View403 />
  );
};

export default FinanceLayout;
