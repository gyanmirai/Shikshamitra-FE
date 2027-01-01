import type { PersistConfig } from 'redux-persist';

import { setupListeners } from '@reduxjs/toolkit/query';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import createWebStorage from 'redux-persist/lib/storage/createWebStorage';
import { persistStore, persistReducer, createTransform } from 'redux-persist';

import { api } from './service';
import authReducer from './auth/authSlice';
import globalStateReducer from './globalState/globalSlice';
import { openLibraryApi } from './library/LibraryDataSearch';
import { hrRecoveryMiddleware } from './hr/hr-recovery-middleware';
import confirmPopupReducer from './confirmPopup/confirmPopupSlice';
import { notificationBadgeApi } from './communication/notification-badge-api';
import { notificationBadgeMiddleware } from './communication/notification-badge-middleware';

const storage =
  typeof window !== 'undefined'
    ? createWebStorage('local')
    : {
        getItem: (_key: string) => Promise.resolve(null),
        setItem: (_key: string, value: string) => Promise.resolve(value),
        removeItem: (_key: string) => Promise.resolve(),
      };

const reducers = combineReducers({
  auth: authReducer,
  globalState: globalStateReducer,
  confirmPopup: confirmPopupReducer,
  [api.reducerPath]: api.reducer,
  [notificationBadgeApi.reducerPath]: notificationBadgeApi.reducer,
  [openLibraryApi.reducerPath]: openLibraryApi.reducer,
});

const persistConfig: PersistConfig<ReturnType<typeof reducers>> = {
  key: 'root',
  storage,
  whitelist: ['globalState'],
  transforms: [
    createTransform(
      ({ currentYear, currentBoard, currentMedium }: ReturnType<typeof globalStateReducer>) => ({
        currentYear,
        currentBoard,
        currentMedium,
      }),
      (selection) => ({ ...selection, academicYearReady: false }),
      { whitelist: ['globalState'] }
    ),
  ],
};

const store = configureStore({
  reducer: persistReducer(persistConfig, reducers),
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      immutableCheck: false,
      serializableCheck: false,
    }).concat([
      hrRecoveryMiddleware,
      notificationBadgeMiddleware,
      api.middleware,
      notificationBadgeApi.middleware,
      openLibraryApi.middleware,
    ]),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

setupListeners(store.dispatch);

export default store;

export const persistor = persistStore(store);
