import { useSession } from 'next-auth/react';

export function useStaffSessionOwner() {
  const { data } = useSession();
  const profile = (data as { profile?: { tenantid?: string; sub?: string } } | null)?.profile;
  return profile?.tenantid && profile.sub ? `${profile.tenantid}:${profile.sub}` : undefined;
}
