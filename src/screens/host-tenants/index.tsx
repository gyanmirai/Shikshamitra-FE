'use client';

import type { RootState } from 'src/redux/store';
import type { HostTenant } from 'src/redux/host-tenants/types';

import { useState } from 'react';
import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import { useSelector } from 'react-redux';
import Button from '@mui/material/Button';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import SupportAccess from 'src/screens/security/user/support-access';
import { useTenantTable } from './hooks/use-tenant-table';
import HostRecoveryAction from './components/host-recovery-action';
import { tenantColumns } from './components/tenant-columns';
import TenantFormDialog from './components/tenant-form-dialog';
import TenantStatusDialog from './components/tenant-status-dialog';
import { tenantTouchStyles } from './services/tenant-accessibility';
import TenantHrAvailabilityDialog from './components/tenant-hr-availability-dialog';

export default function HostTenantsScreen() {
  const context = useSelector((state: RootState) => state.auth.sessionContext);
  const [form, setForm] = useState<{ tenant?: HostTenant } | null>(null);
  const [statusTenant, setStatusTenant] = useState<HostTenant | null>(null);
  const [hrTenant, setHrTenant] = useState<HostTenant | null>(null);
  const table = useTenantTable(context?.accountMode === 'host' && context.canViewTenants);
  const columns = context
    ? tenantColumns(context, (tenant) => setForm({ tenant }), setStatusTenant, setHrTenant)
    : [];
  const addTenant = (
    <Button
      size="small"
      variant="contained"
      disabled={!context?.canCreateTenants}
      onClick={() => setForm({})}
      startIcon={<Iconify icon={GlobalIcons.addIcon} />}
    >
      Add tenant
    </Button>
  );
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: 1,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
        gap: 1,
        p: 1,
        bgcolor: 'background.neutral',
        ...tenantTouchStyles,
      }}
    >
      <CustomBreadcrumbs
        heading="Tenant"
        description="Manage schools, their basic details and access."
        links={[{ name: 'Tenant' }]}
        action={
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'flex-end' }}>
            <SupportAccess platform />
            <HostRecoveryAction />
            {addTenant}
          </Box>
        }
        slotProps={{ action: { alignSelf: { xs: 'flex-end', md: 'center' } } }}
        sx={{ flexShrink: 0 }}
      />
      {!context?.canViewTenants ? (
        <Alert severity="warning">
          You do not have permission to view tenants. Contact the platform administrator.
        </Alert>
      ) : (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          <CustomizableTable
            tableId="host-tenant-table"
            tableTitle="Tenants"
            columns={columns}
            data={table.query.currentData?.items ?? []}
            isLoading={table.query.isFetching && !table.query.currentData}
            isRefreshing={table.query.isFetching && Boolean(table.query.currentData)}
            isPagination
            isSearch
            isFilter
            exportScope="loaded"
            exportLabel="Export page"
            serverSidePagination
            serverSideSearch
            serverSideSort
            serverSideFilter
            serverSideSortMode="single"
            onServerPagination={table.paginate}
            onServerSearch={table.search}
            onServerSort={table.sort}
            onServerFilter={table.applyColumnFilters}
            filters={table.columnFilters}
            totalCount={table.query.currentData?.totalCount ?? 0}
            page={table.page}
            rowsPerPage={table.rowsPerPage}
            searchTerm={table.filter}
            searchFieldProps={{
              placeholder: 'Search by school code or institute',
              inputProps: { 'aria-label': 'Search tenants' },
            }}
            rowsPerPageOptions={[10, 25, 50, 100]}
            noDataText="No tenants yet"
            emptyAction={context.canCreateTenants ? addTenant : undefined}
            errorContent={
              table.query.isError && (
                <Alert
                  severity="error"
                  action={<Button onClick={() => table.query.refetch()}>Retry</Button>}
                >
                  Unable to load tenants.
                </Alert>
              )
            }
            wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
            tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
          />
        </Box>
      )}
      {form && (
        <TenantFormDialog
          key={form.tenant?.id ?? 'new'}
          tenant={form.tenant}
          onClose={() => setForm(null)}
        />
      )}
      {statusTenant && (
        <TenantStatusDialog
          key={statusTenant.id}
          tenant={statusTenant}
          onClose={() => setStatusTenant(null)}
        />
      )}
      {hrTenant && context?.accountMode === 'host' && context.canViewTenants && (
        <TenantHrAvailabilityDialog
          key={hrTenant.id}
          tenant={hrTenant}
          canUpdate={context.canUpdateTenants}
          onClose={() => setHrTenant(null)}
        />
      )}
    </Box>
  );
}
