import type { RootState, AppDispatch } from 'src/redux/store';
import type { HostSessionContext } from 'src/redux/host-tenants/types';

import { registerPermissions } from 'src/constants/hr-workspace';
import { attendanceRegisterApi } from 'src/redux/hr/attendanceRegisterApi';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';

import { selectRegisterYearId } from './register-year';
import { getDefaultFilters, registerParamsFor, REGISTER_PAGE_SIZE } from './register-filters';

// The mounted screen may already own the read when the last prerequisite
// settles. Check the same RTK cache key before starting a direct entry.
export const startRegisterEntry =
  (verified: HostSessionContext) => (dispatch: AppDispatch, getState: () => RootState) => {
    const state = getState();
    const { auth, globalState } = state;
    if (
      auth.sessionContext !== verified ||
      globalState.currentYear?.id ||
      globalState.academicYearReady ||
      !hasGrantedPermission(auth.permissions, registerPermissions.module) ||
      !hasNavigationPermission(auth.permissions, registerPermissions.attendance) ||
      !hasNavigationPermission(auth.permissions, registerPermissions.tracking)
    )
      return;

    const year = selectRegisterYearId(state);
    if (!year) return;
    const params = {
      ...registerParamsFor(getDefaultFilters(), year, 1, REGISTER_PAGE_SIZE),
      includeDays: false,
    };
    const endpoint = attendanceRegisterApi.endpoints.getGroupedAttendanceRegister;
    if (endpoint.select(params)(state).isUninitialized) {
      dispatch(endpoint.initiate(params, { subscribe: false }));
    }
  };
