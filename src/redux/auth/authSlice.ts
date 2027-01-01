import type { GrantedPermission } from 'src/utils/permissions';

import { hostTenantPermissions } from 'src/constants/host-tenant-menu';
import { createSlice, PayloadAction, SHOULD_AUTOBATCH, createAsyncThunk } from '@reduxjs/toolkit';

import { isHostSessionContext } from '../host-tenants/session-context';

import type { HostSessionContext } from '../host-tenants/types';

interface AuthState {
  user: any | null;
  isAuthenticated: boolean;
  loading: boolean;
  permissionsInitialized: boolean;
  employee: any;
  permissions: GrantedPermission[];
  mainModuleVisibility: boolean[];
  sessionContext: HostSessionContext | null;
  currentRequestId: string | null;
  initializationError: string | null;
  enrollmentOwner: string | null;
  initializationVersion: number;
  employeeRequestId: string | null;
}

function readSessionPermissions(value: unknown): GrantedPermission[] | null {
  if (!Array.isArray(value)) return null;
  const permissions: GrantedPermission[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    if (
      !item ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      typeof item.isGranted !== 'boolean' ||
      (item.grantedByBuiltInAdmin !== undefined && typeof item.grantedByBuiltInAdmin !== 'boolean')
    ) {
      return null;
    }
    const grant = { name: item.name, isGranted: item.isGranted };
    permissions.push(
      item.isGranted && item.grantedByBuiltInAdmin ? { ...grant, grantedByBuiltInAdmin: true } : grant
    );
  }
  return permissions;
}

const mainModulePermissionOrder = [
  'ShikshaMitra.Module.Dashboard',
  'ShikshaMitra.Module.Students',
  'ShikshaMitra.Module.Academics',
  'ShikshaMitra.Module.ClassManagement',
  'ShikshaMitra.Module.HR',
  'ShikshaMitra.Module.Finance',
  'ShikshaMitra.Module.Communication',
  'ShikshaMitra.Module.Calendar',
  'ShikshaMitra.Module.Library',
  'ShikshaMitra.Module.Transport',
  'ShikshaMitra.Module.ResourceManagement',
  'ShikshaMitra.Module.Hostel',
  'ShikshaMitra.Module.Security',
  'ShikshaMitra.Module.SecurityGuard',
  'ShikshaMitra.Module.InstituteSetup',
];

const buildModuleVisibility = (permissions: { name: string; isGranted: boolean }[]) =>
  mainModulePermissionOrder.map((permissionName) =>
    permissions.some(
      (permission) =>
        permission.isGranted &&
        (permission.name === permissionName || permission.name === `${permissionName}.View`)
    )
  );

async function readFailureCode(response: Response): Promise<string | undefined> {
  try {
    const failure = await response.json();
    return typeof failure?.errorCode === 'string' ? failure.errorCode : undefined;
  } catch {
    return undefined;
  }
}

interface VerifiedSession {
  user: AuthState['user'];
  mainModuleVisibility: boolean[];
  permissionData: GrantedPermission[];
  sessionContext: HostSessionContext;
}

const sessionAccessRequest = (actionName: string) => createAsyncThunk.withTypes<{
  fulfilledMeta: { [SHOULD_AUTOBATCH]?: boolean };
}>()<VerifiedSession, any>(
  actionName,
  async (userSession, { fulfillWithValue, rejectWithValue, signal }) => {
    try {
      const userId = userSession?.profile?.sub;
      const tenantId = userSession?.profile?.tenantid;
      const accessToken = userSession?.accessToken;

      if (!userId || !accessToken || userSession?.error) {
        return rejectWithValue({ status: 401, message: 'The authentication session is invalid.' });
      }

      const contextResponse = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/host/session-context?includePermissions=true`,
        { headers: { Authorization: `Bearer ${accessToken}` }, signal, cache: 'no-store' }
      );

      if (!contextResponse.ok) {
        return rejectWithValue({
          status: contextResponse.status,
          errorCode: await readFailureCode(contextResponse),
          message: 'Unable to verify the account context.',
        });
      }
      const response: unknown = await contextResponse.json();
      if (!isHostSessionContext(response))
        return rejectWithValue({ status: 'INVALID_RESPONSE', message: 'Invalid account context.' });

      const { permissions, ...sessionContext }: HostSessionContext & { permissions?: unknown } = response;
      if (sessionContext.accountMode === 'host') {
        const permissionData = [
          { name: hostTenantPermissions.view, isGranted: sessionContext.canViewTenants },
          { name: hostTenantPermissions.create, isGranted: sessionContext.canCreateTenants },
          { name: hostTenantPermissions.update, isGranted: sessionContext.canUpdateTenants },
          {
            name: hostTenantPermissions.manageStatus,
            isGranted: sessionContext.canManageTenantStatus,
          },
        ];
        return fulfillWithValue({
          user: userSession.profile,
          mainModuleVisibility: buildModuleVisibility(permissionData),
          permissionData,
          sessionContext,
        }, {});
      }

      if (
        typeof tenantId === 'string' &&
        tenantId.trim() &&
        sessionContext.tenantId?.toLowerCase() !== tenantId.toLowerCase()
      )
        return rejectWithValue({ status: 'INVALID_RESPONSE', message: 'Invalid account context.' });

      const permissionData = readSessionPermissions(permissions);
      if (!permissionData)
        return rejectWithValue({ status: 'INVALID_RESPONSE', message: 'Invalid account permissions.' });

      // Permissions commit immediately. A direct entry can dispatch its first verified
      // query before React subscribers start mounting the entire workspace.
      return fulfillWithValue({
        user: userSession.profile,
        mainModuleVisibility: buildModuleVisibility(permissionData),
        permissionData,
        sessionContext,
      }, userSession.batchWorkspaceEntry === true ? { [SHOULD_AUTOBATCH]: true } : {});
    } catch (error) {
      return rejectWithValue({ status: 'FETCH_ERROR', message: String(error) });
    }
  }
);

export const loadUser = sessionAccessRequest('auth/loadUser');
export const verifySessionAccess = sessionAccessRequest('auth/verifySessionAccess');

export const getEmployee = createAsyncThunk(
  'auth/getEmployee',
  async (userData: any, { rejectWithValue, signal }) => {
    try {
      if (!userData?.accessToken || userData?.error) {
        return rejectWithValue({ status: 401, message: 'The authentication session is invalid.' });
      }

      const employeeRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/employees/me`, {
        method: 'GET',
        signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userData?.accessToken}`,
        },
      });
      if (employeeRes.status === 401) {
        return rejectWithValue({ status: 401, message: 'The authentication session has expired.' });
      }
      if (
        employeeRes.status === 403 &&
        (await readFailureCode(employeeRes)) === 'TENANT_INACTIVE'
      ) {
        return rejectWithValue({ status: 403, errorCode: 'TENANT_INACTIVE' });
      }
      if (!employeeRes.ok) {
        return null;
      }
      const employeeData = await employeeRes.json();
      return employeeData;
    } catch (error) {
      return rejectWithValue(error);
    }
  }
);

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  loading: false,
  permissionsInitialized: false,
  employee: null,
  permissions: [],
  mainModuleVisibility: [],
  sessionContext: null,
  currentRequestId: null,
  initializationError: null,
  enrollmentOwner: null,
  initializationVersion: 0,
  employeeRequestId: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<any | null>) => {
      state.user = action.payload;
      state.isAuthenticated = !!action.payload;
    },
    clearUser: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.employee = null;
      state.permissions = [];
      state.mainModuleVisibility = [];
      state.permissionsInitialized = false;
      state.sessionContext = null;
      state.currentRequestId = null;
      state.employeeRequestId = null;
      state.initializationError = null;
      state.enrollmentOwner = null;
    },
    retrySessionInitialization: (state) => {
      state.initializationError = null;
      state.enrollmentOwner = null;
      state.initializationVersion += 1;
      state.permissionsInitialized = false;
      state.loading = true;
    },
    setMainModuleVisibility: (state, action: PayloadAction<boolean[]>) => {
      state.mainModuleVisibility = action.payload;
    },
    setPermissions: (state, action: PayloadAction<GrantedPermission[]>) => {
      state.permissions = action.payload;
      state.permissionsInitialized = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadUser.pending, (state, action) => {
        state.loading = true;
        state.initializationError = null;
        state.enrollmentOwner = null;
        state.currentRequestId = action.meta.requestId;
      })
      .addCase(loadUser.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        state.user = action.payload.user;
        state.isAuthenticated = !!action.payload.user;
        state.mainModuleVisibility = action.payload.mainModuleVisibility;
        state.permissions = action.payload.permissionData;
        state.loading = false;
        state.permissionsInitialized = true;
        state.sessionContext = action.payload.sessionContext;
        state.initializationError = null;
        state.enrollmentOwner = null;
      })
      .addCase(loadUser.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        state.user = null;
        state.isAuthenticated = false;
        state.employee = null;
        state.permissions = [];
        state.mainModuleVisibility = [];
        state.loading = false;
        state.permissionsInitialized = !action.meta.aborted;
        state.sessionContext = null;
        const failure = action.payload as { status?: number; errorCode?: string } | undefined;
        const profile = action.meta.arg?.profile;
        state.enrollmentOwner =
          !action.meta.aborted && failure?.status === 403 &&
          failure.errorCode === 'MFA_ENROLLMENT_REQUIRED' && profile?.sub
            ? `${profile.tenantid ?? ''}:${profile.sub}`
            : null;
        state.initializationError =
          state.enrollmentOwner ||
          action.meta.aborted ||
          failure?.status === 401 ||
          (failure?.status === 403 && failure?.errorCode === 'TENANT_INACTIVE')
            ? null
            : 'We could not verify your account access. Please try again.';
      })
      .addCase(getEmployee.pending, (state, action) => {
        state.employeeRequestId = action.meta.requestId;
      })
      .addCase(getEmployee.fulfilled, (state, action) => {
        if (state.employeeRequestId !== action.meta.requestId) return;
        state.employeeRequestId = null;
        if (action.meta.arg?.profile?.sub !== state.user?.sub) return;
        if (action.meta.arg?.profile?.tenantid !== state.user?.tenantid) return;
        state.employee = action.payload;
        // state.loading = false;
      })
      .addCase(getEmployee.rejected, (state, action) => {
        if (state.employeeRequestId !== action.meta.requestId) return;
        state.employeeRequestId = null;
        if (action.meta.arg?.profile?.sub !== state.user?.sub) return;
        if (action.meta.arg?.profile?.tenantid !== state.user?.tenantid) return;
        state.employee = null;
        // state.error = action.payload;
        // state.loading = false;
      });
  },
});

export const {
  setUser,
  clearUser,
  setMainModuleVisibility,
  setPermissions,
  retrySessionInitialization,
} = authSlice.actions;
export default authSlice.reducer;
