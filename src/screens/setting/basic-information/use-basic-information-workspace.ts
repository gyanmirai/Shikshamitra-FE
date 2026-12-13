import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { hasGrantedPermission } from 'src/utils/permissions';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { hostTenantPermissions } from 'src/constants/host-tenant-menu';
import { instituteSetupPermissions } from 'src/constants/institute-setup';
import { useGetAllTenantsQuery, useGetTenantByIdQuery } from 'src/redux/tenant/tenantApi';

import type { TenantRecord } from './types';

export function useBasicInformationWorkspace() {
  const { sessionContext, permissionsInitialized, permissions } = useSelector(
    (state: RootState) => state.auth
  );
  const ready = permissionsInitialized && Boolean(sessionContext);
  const tenantId = sessionContext?.accountMode === 'tenant' ? sessionContext.tenantId : null;
  const isHost = sessionContext?.accountMode === 'host';
  const canViewHostTenants = isHost && sessionContext.canViewTenants;
  const canCreateHostTenants = canViewHostTenants && sessionContext.canCreateTenants;
  const canUpdate = isHost
    ? canViewHostTenants && sessionContext.canUpdateTenants
    : Boolean(tenantId) && hasGrantedPermission(permissions, hostTenantPermissions.update);
  const canViewSchoolIdentity = hasGrantedPermission(
    permissions,
    instituteSetupPermissions.schoolIdentity
  );
  const form = useBoolean();
  const [editData, setEditData] = useState<TenantRecord | null>(null);
  const [images, setImages] = useState<string[] | null>(null);
  const detail = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetTenantByIdQuery,
    params: tenantId,
    options: { skip: !ready || !tenantId, refetchOnMountOrArgChange: false },
    popupConfig: { error: false },
  });
  const list = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAllTenantsQuery,
    options: { skip: !ready || !canViewHostTenants, refetchOnMountOrArgChange: false },
    popupConfig: { error: false },
  });
  const close = () => {
    form.onFalse();
    setEditData(null);
  };
  return {
    ready,
    isHost,
    canViewHostTenants,
    canCreateHostTenants,
    canUpdate,
    canViewSchoolIdentity,
    form,
    editData,
    images,
    setImages,
    close,
    detail,
    list,
    record: detail.currentData as TenantRecord | undefined,
    records: (list.data?.items ?? []) as TenantRecord[],
    edit: (record: TenantRecord) => {
      setEditData(record);
      form.onTrue();
    },
  };
}
