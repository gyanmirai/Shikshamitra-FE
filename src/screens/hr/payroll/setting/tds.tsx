'use client';

import type { RootState } from 'src/redux/store';

import { Button } from '@mui/material';
import { useSelector } from 'react-redux';
import { RouterLink } from 'src/routes/components';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hrPermissions, payrollDocumentPages, payslipViewPermission } from 'src/constants/hr-menus';

export default function Tds() {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canViewRegister =
    hasGrantedPermission(permissions, payslipViewPermission) &&
    hasGrantedPermission(permissions, hrPermissions.reportActions.view);

  return (
    <HrNotice
      action={
        canViewRegister && (
          <Button component={RouterLink} href={payrollDocumentPages.register.path} size="small">
            Open payroll register
          </Button>
        )
      }
    >
      TDS setup is unavailable on this page.
      {canViewRegister && ' Review recorded TDS deductions in the school payroll register.'}
    </HrNotice>
  );
}
