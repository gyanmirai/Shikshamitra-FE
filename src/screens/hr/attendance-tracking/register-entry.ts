import type { RootState, AppDispatch } from 'src/redux/store';
import type { HostSessionContext } from 'src/redux/host-tenants/types';

import { registerPermissions } from 'src/constants/hr-workspace';
import { attendanceRegisterApi } from 'src/redux/hr/attendanceRegisterApi';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';

import { selectRegisterYearId } from './register-year';
import { getDefaultFilters, registerParamsFor, REGISTER_PAGE_SIZE } from './register-filters';

// Direct entry only. If academic reads are still pending the mounted screen
// takes over. The same RTK cache key covers both orders without a second GET.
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
