import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';

import { useStaffSessionOwner } from '../staff-self-service/use-staff-session-owner';

export function useVerifiedStaffOwner() {
  const session = useStaffSessionOwner();
  const { sessionContext, user } = useSelector((state: RootState) => state.auth);
  return session && session === `${sessionContext?.tenantId}:${user?.sub}` ? session : undefined;
}
