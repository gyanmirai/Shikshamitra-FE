'use client';

import type { RootState } from 'src/redux/store';
import type { EsiPolicy } from 'src/redux/hr/esi-policy-api';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { hrPermissions } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetEsiPoliciesQuery } from 'src/redux/hr/esi-policy-api';
import { DrawerHeader } from 'src/screens/hr/policies/components/HRPolicySharedUI';
import {
  Box,
  Grid,
  Chip,
  Stack,
  Alert,
  Button,
  Drawer,
  Divider,
  MenuItem,
  MenuList,
  Typography,
} from '@mui/material';

import { EsiPolicyEditor } from './esi-policy-editor';
import { EsiPolicyArchiveDialog } from './esi-policy-archive-dialog';

export { EsiPolicyEditor };
export default function EsiPolicies({ hasSchoolWideScope }: { hasSchoolWideScope: boolean }) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const rights = hrPermissions.payroll.settings.statutorySchemeActions;
  const canWrite =
    hasSchoolWideScope &&
    [rights.edit, rights.activate, rights.configureCalculation].every((permission) =>
      hasGrantedPermission(permissions, permission)
    );
  const query = useGetEsiPoliciesQuery();
  const [target, setTarget] = useState<EsiPolicy | 'new' | null>(null);
  const [view, setView] = useState<EsiPolicy | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<EsiPolicy | null>(null);

  const rows = (query.data || []).map((policy) => ({
    ...policy,
    employeeRate: policy.versions[0]?.employeePercentage,
    employerRate: policy.versions[0]?.employerPercentage,
    ceiling: policy.versions[0]?.standardWageCeiling,
    effectiveFrom: policy.versions[0]?.effectiveFrom.slice(0, 10),
    status: policy.isArchived
      ? 'Archived'
      : !policy.versions.length
        ? 'Needs setup'
        : policy.versions.every(
              (version) => version.effectiveFrom.slice(0, 7) > dayjs().format('YYYY-MM')
            )
          ? 'Scheduled'
          : 'Active',
  }));
  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Policy',
      minWidth: 200,
      filterType: 'string',
      render: (value, row) => (
        <Button
          color="inherit"
          onClick={() => setView(row as EsiPolicy)}
          sx={{ justifyContent: 'flex-start', textAlign: 'left' }}
        >
          {value}
        </Button>
      ),
    },
    { id: 'code', label: 'Code', minWidth: 150, filterType: 'string' },
    {
      id: 'employeeRate',
      filterType: 'number',
      label: 'Employee share',
      align: 'right',
      render: (value) => (value == null ? '-' : `${value}%`),
    },
    {
      id: 'employerRate',
      filterType: 'number',
      label: 'School share',
      align: 'right',
      render: (value) => (value == null ? '-' : `${value}%`),
    },
    {
      id: 'ceiling',
      filterType: 'number',
      label: 'Wage ceiling',
      align: 'right',
      render: (value) => (value == null ? '-' : formatPayrollCurrency(Number(value))),
    },
    { id: 'effectiveFrom', label: 'Latest version from', minWidth: 150, filterType: 'date' },
    {
      id: 'status',
      label: 'Status',
      filterType: 'enum',
      enumOptions: ['Active', 'Scheduled', 'Needs setup', 'Archived'].map((value) => ({
        value,
        label: value,
      })),
      render: (value) => <Chip size="small" variant="outlined" label={value} />,
    },
    {
      id: 'actions',
      label: 'Actions',
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      sticky: true,
      stickyPosition: 'right',
      minWidth: 120,
      render: (_, row) => (
        <ThreeDotsActions
          deleteLabel={`Delete ${String(row.fullName || row.employeeName || row.name || row.title || row.policyTitle || row.id || 'record')}`}
          showViewIcon
          showEditIcon={canWrite && !row.isArchived}
          showThreeDots={canWrite && !row.isArchived && !row.isDefault}
          viewLabel={`View ${row.name}`}
          editLabel={`New version of ${row.name}`}
          moreLabel={`More actions for ${row.name}`}
          handleViewClick={() => setView(row as EsiPolicy)}
          handleEditClick={() => setTarget(row as EsiPolicy)}
          actions={({ popover }) => (
            <MenuList dense>
              <MenuItem
                onClick={() => {
                  popover.onClose();
                  setArchiveTarget(row as EsiPolicy);
                }}
              >
                Archive
              </MenuItem>
            </MenuList>
          )}
        />
      ),
    },
  ];
  return (
    <>
      <CustomizableTable
        tableId="esi-policy-table"
        tableTitle="ESIC policies"
        headerContent={
          <Stack
            spacing={1.5}
            sx={{ p: 2, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={1}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography component="h2" variant="h6">
                  ESIC Policies
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Choose a policy in salary templates. Payroll uses its effective version for each
                  month.
                </Typography>
              </Box>
              {canWrite && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  onClick={() => setTarget('new')}
                  sx={{ flexShrink: 0 }}
                >
                  Create policy
                </Button>
              )}
            </Stack>
            {!hasSchoolWideScope && (
              <HrNotice role="alert" severity="info">
                School-wide HR scope is required to manage ESIC policies.
              </HrNotice>
            )}
          </Stack>
        }
        columns={columns}
        data={rows}
        isLoading={query.isLoading}
        isRefreshing={query.isFetching}
        showColumns
        showExport
        exportScope="all"
        errorContent={
          query.isError && (
            <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
              ESIC policies could not be loaded.
            </Alert>
          )
        }
        noDataText="No ESIC policies. Create a policy to use in salary templates."
        wrapperProps={{ sx: { minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{
          sx: {
            height: 1,
            '& .simplebar-content-wrapper:focus-visible': {
              outline: 'none',
              '& .MuiTableCell-head': {
                boxShadow: (theme) => `inset 0 -2px ${theme.vars.palette.text.secondary}`,
              },
            },
          },
        }}
      />
      {target && (
        <EsiPolicyEditor
          key={typeof target === 'string' ? target : target.id}
          policy={target === 'new' ? undefined : target}
          onClose={() => setTarget(null)}
        />
      )}
      <Drawer
        anchor="right"
        open={Boolean(view)}
        onClose={() => setView(null)}
        PaperProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': view?.name || 'ESIC Policy',
          sx: { width: { xs: '100%', sm: 'min(960px, 92vw)' }, maxWidth: '100%' },
        }}
      >
        <DrawerHeader
          title={view?.name || 'ESIC Policy'}
          helpText="Review the effective versions, contribution rates, and policy sources."
          onClose={() => setView(null)}
        />
        <Divider />
        <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 2 }}>
          <Stack spacing={2}>
            <Typography variant="body2">
              {view?.code}
              {view?.isDefault ? ' · School default' : ''}
              {view?.isArchived ? ' · Archived' : ''}
            </Typography>
            {view?.versions.map((version) => (
              <FormSectionCard
                key={version.id}
                title={`Version ${version.version}`}
                icon={GlobalIcons.history}
                descriptionTooltip="Saved contribution rates and coverage details for this effective version."
              >
                <Grid container spacing={2}>
                  {[
                    ['Effective from', version.effectiveFrom.slice(0, 10)],
                    ['Applies until', version.appliesUntil?.slice(0, 10) || 'Until replaced'],
                    ['Employee share', `${version.employeePercentage}%`],
                    ['School share', `${version.employerPercentage}%`],
                    ['Standard wage ceiling', formatPayrollCurrency(version.standardWageCeiling)],
                    [
                      'Disability wage ceiling',
                      formatPayrollCurrency(version.disabilityWageCeiling),
                    ],
                    [
                      'Employee daily wage exemption',
                      formatPayrollCurrency(version.employeeShareDailyWageExemption),
                    ],
                    ['Rounding', version.roundingPolicy],
                    [
                      'Eligibility basis',
                      version.calculationSettings?.eligibilityBasis || 'School settings',
                    ],
                    [
                      'Contribution basis',
                      version.calculationSettings?.calculationBasis || 'School settings',
                    ],
                    ['Source', version.sourceUrl],
                    ['Verified on', version.sourceVerifiedOn.slice(0, 10)],
                  ].map(([label, value]) => (
                    <Grid key={label} size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">
                        {label}
                      </Typography>
                      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                        {value}
                      </Typography>
                    </Grid>
                  ))}
                </Grid>
              </FormSectionCard>
            ))}
          </Stack>
        </Box>
        <Divider />
      </Drawer>
      {archiveTarget && (
        <EsiPolicyArchiveDialog
          key={archiveTarget.id}
          policy={archiveTarget}
          onClose={() => setArchiveTarget(null)}
        />
      )}
    </>
  );
}
