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
import { getLoginToastPreferences, rememberLoginErrorDialog } from './login-error-preference';
import { setActiveToastPreferences, createToastPreferencesStore } from './toast-preferences-store';

import type { NotificationPatch, NotificationPreferences } from './toast-preferences';

type ContextValue = {
  preferences: NotificationPreferences;
  available: boolean;
  loading: boolean;
  loadFailed: boolean;
  saving: boolean;
  saveFailed: boolean;
  update: (patch: NotificationPatch) => void;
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
  const isLogin = pathname === '/login' || pathname === '/login/';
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
        async ({ position, buttonMode, displayTimeMs, ...notifications }) => {
          if (!owner) throw new Error('No signed-in account.');
          const toast = { position, buttonMode, displayTimeMs };
          const legacyPatch = Object.values(toast).some((value) => value !== undefined) ? toast : undefined;
          const response = await save({
            owner,
            toast: legacyPatch,
            notifications: Object.keys(notifications).length ? notifications : undefined,
          }).unwrap();
          return { ...response.toast, ...response.notifications };
        },
        async () => {
          if (!owner) throw new Error('No signed-in account.');
          const response = await reload(owner).unwrap();
          return { ...response.toast, ...response.notifications };
        }
      ),
    [owner, reload, save]
  );
  const { preferences, savedPreferences, failed, saving } = useSyncExternalStore(
    store.subscribe,
    store.snapshot,
    store.snapshot
  );
  const previousOwner = useRef(owner);

  useLayoutEffect(() => {
    if (currentData) store.hydrate({ ...currentData.toast, ...currentData.notifications });
  }, [currentData, store]);

  useLayoutEffect(() => {
    if (previousOwner.current && previousOwner.current !== owner) shikshaMitraToast.dismiss();
    previousOwner.current = owner;
    setActiveToastPreferences(!owner && isLogin ? getLoginToastPreferences() : savedPreferences);
  }, [owner, savedPreferences, isLogin]);

  useLayoutEffect(() => {
    // Each account store starts with the shared defaults until the server confirms preferences.
    if (owner && savedPreferences !== defaultToastPreferences) {
      rememberLoginErrorDialog(savedPreferences);
    }
  }, [owner, savedPreferences]);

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
