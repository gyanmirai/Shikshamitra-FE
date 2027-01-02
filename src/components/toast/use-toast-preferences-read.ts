import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { isPublicRegistration } from 'src/constants/public-admissions';
import { useGetToastPreferencesQuery } from 'src/redux/user/toast-preferences-api';

// Keep one owner-bound subscription while the presentation layer loads.
export function useToastPreferencesRead(pathname: string) {
  const profile = useSelector((state: RootState) =>
    state.auth.isAuthenticated ? state.auth.user : null
  ) as { sub?: string; tenantid?: string } | null;
  const owner =
    !isPublicRegistration(pathname) && profile?.sub
      ? `${profile.tenantid}:${profile.sub}`
      : undefined;
  const { currentData, isFetching, isError, refetch } = useGetToastPreferencesQuery(
    owner ?? skipToken,
    { refetchOnMountOrArgChange: true }
  );
  return { owner, currentData, isFetching, isError, refetch };
}

export type ToastPreferencesRead = ReturnType<typeof useToastPreferencesRead>;
