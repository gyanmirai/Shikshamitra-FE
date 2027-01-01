import type { Middleware, ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';

import { api } from '../service';
import { clearUser } from '../auth/authSlice';
import { notificationBadgeApi } from './notification-badge-api';

type ApiState = { notificationBadge: ReturnType<typeof notificationBadgeApi.reducer> };

// Sign out and identity changes must also drop the separate counter cache.
export const notificationBadgeMiddleware: Middleware<
  object,
  ApiState,
  ThunkDispatch<ApiState, unknown, UnknownAction>
> = ({ dispatch }) => (next) => (action) => {
  if (clearUser.match(action) || api.util.resetApiState.match(action)) {
    dispatch(notificationBadgeApi.util.getRunningQueriesThunk()).forEach((request) => request.abort());
    dispatch(notificationBadgeApi.util.resetApiState());
  }
  return next(action);
};
