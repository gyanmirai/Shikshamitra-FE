'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { usePathname } from 'next/navigation';
import { skipToken } from '@reduxjs/toolkit/query';
import { publicAdmissionsPaths } from 'src/constants/public-admissions';
import {
  useRef,
  useMemo,
  useContext,
  createContext,
  useLayoutEffect,
  useSyncExternalStore,
} from 'react';
import {
  useGetToastPreferencesQuery,
  useLazyGetToastPreferencesQuery,
  useUpdateToastPreferencesMutation,
} from 'src/redux/user/toast-preferences-api';

import { defaultToastPreferences } from './toast-preferences';
import { shikshaMitraToast, clearPreviousRouteToastActions } from './index';
import { setActiveToastPreferences, createToastPreferencesStore } from './toast-preferences-store';

import type { ToastPreferences } from './toast-preferences';

type ContextValue = {
  preferences: ToastPreferences;
  available: boolean;
  loading: boolean;
  loadFailed: boolean;
  saving: boolean;
  saveFailed: boolean;
  update: (patch: Partial<ToastPreferences>) => void;
  retryLoad: () => void;
  retrySave: () => void;
};

const ToastPreferencesContext = createContext<ContextValue>({
  preferences: defaultToastPreferences,
  available: false,
  loading: false,
  loadFailed: false,
  saving: false,
  saveFailed: false,
  update: () => {},
  retryLoad: () => {},
  retrySave: () => {},
});

export const useToastPreferences = () => useContext(ToastPreferencesContext);

export function ToastPreferencesProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const profile = useSelector((state: RootState) =>
    state.auth.isAuthenticated ? state.auth.user : null
  ) as { sub?: string; tenantid?: string } | null;
  const owner =
    pathname !== publicAdmissionsPaths.registration && profile?.sub
      ? `${profile.tenantid}:${profile.sub}`
      : undefined;
  const { currentData, isFetching, isError, refetch } = useGetToastPreferencesQuery(
    owner ?? skipToken,
    {
      refetchOnMountOrArgChange: true,
    }
  );
  const [save] = useUpdateToastPreferencesMutation();
  const [reload] = useLazyGetToastPreferencesQuery();
  const store = useMemo(
    () =>
      createToastPreferencesStore(
        async (patch) => {
          if (!owner) throw new Error('No signed-in account.');
          const response = await save({ owner, toast: patch }).unwrap();
          return response.toast;
        },
        async () => {
          if (!owner) throw new Error('No signed-in account.');
          const response = await reload(owner).unwrap();
          return response.toast;
        }
      ),
    [owner, reload, save]
  );
  const { preferences, failed, saving } = useSyncExternalStore(
    store.subscribe,
    store.snapshot,
    store.snapshot
  );
  const previousOwner = useRef(owner);

  useLayoutEffect(() => {
    if (currentData) store.hydrate(currentData.toast);
  }, [currentData, store]);

  useLayoutEffect(() => {
    if (previousOwner.current && previousOwner.current !== owner) shikshaMitraToast.dismiss();
    previousOwner.current = owner;
    setActiveToastPreferences(preferences);
  }, [owner, preferences]);

  useLayoutEffect(() => {
    if (pathname) clearPreviousRouteToastActions(pathname);
  }, [pathname]);

  const value = useMemo<ContextValue>(
    () => ({
      preferences,
      available: Boolean(owner),
      loading: isFetching && !currentData,
      loadFailed: isError && !currentData,
      saving,
      saveFailed: failed,
      update: store.update,
      retryLoad: () => {
        refetch();
      },
      retrySave: store.retry,
    }),
    [preferences, owner, isFetching, currentData, isError, saving, failed, store, refetch]
  );

  return (
    <ToastPreferencesContext.Provider value={value}>{children}</ToastPreferencesContext.Provider>
  );
}
