import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import Button from '@mui/material/Button';
import { useSelector } from 'react-redux';
import RecoveryDialog from 'src/screens/security/user/recovery-dialog';

export default function HostRecoveryAction() {
  const context = useSelector((state: RootState) => state.auth.sessionContext);
  const actor = useSelector((state: RootState) => state.auth.user);
  const [operator, setOperator] = useState('');
  if (
    !actor?.sub || actor.tenantid || context?.accountMode !== 'host' ||
    context.tenantId !== null || context.canRecoverHostAccounts !== true
  ) return null;

  return (
    <>
      <Button size="small" variant="outlined" onClick={() => setOperator(actor.sub)}>
        Recover platform account
      </Button>
      {operator === actor.sub && (
        <RecoveryDialog platform onClose={() => setOperator('')} />
      )}
    </>
  );
}
