'use client';

import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import type { RootState } from 'src/redux/store';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';

import React, { lazy, Suspense, useRef, useMemo, useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import { FinanceArchiveMessage } from 'src/screens/finance/components/FinanceArchiveMessage';
import { financePermissions } from 'src/constants/finance-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { DefaultIndicator } from 'src/screens/finance/components/DefaultIndicator';
import {
  Box,
  Chip,
  Alert,
  Stack,
  Button,
  Typography,
} from '@mui/material';
import {
  useGetRefundPoliciesQuery,
  useGetRefundPolicyByIdQuery,
  useArchiveRefundPolicyMutation,
  useUnarchiveRefundPolicyMutation,
} from 'src/redux/finance/refundPolicy';
import {
  useGetFinancePoliciesQuery,
  useGetFinancePolicyByIdQuery,
  usePatchFinancePolicyMutation,
  useCloneFinancePolicyMutation,
  useDeleteFinancePolicyMutation,
} from 'src/redux/finance/financePolicy';
import {
  useGetProrationPoliciesQuery,
  useGetProrationPolicyByIdQuery,
  useCloneProrationPolicyMutation,
  useArchiveProrationPolicyMutation,
  useUnarchiveProrationPolicyMutation,
} from 'src/redux/finance/prorationPolicy';
import {
  useGetCollectionPoliciesQuery,
  useGetCollectionPolicyByIdQuery,
  useCloneCollectionPolicyMutation,
  useArchiveCollectionPolicyMutation,
  useUnarchiveCollectionPolicyMutation,
} from 'src/redux/finance/collectionPolicy';
import {
  useGetConcessionPoliciesQuery,
  useGetConcessionPolicyByIdQuery,
  useCloneConcessionPolicyMutation,
  useArchiveConcessionPolicyMutation,
  useUnarchiveConcessionPolicyMutation,
} from 'src/redux/finance/concessionPolicy';

import { FinanceLifecycleImpact } from '../../settings/components/FinanceLifecycleImpact';
import { policyTableFilterArgs } from './policyTableQuery';
import FinancePolicyPanelLoading from './FinancePolicyPanelLoading';
import { usePolicyTableState } from '../hooks/usePolicyTableState';
import {
  concessionFilterArgs,
  normalizeConcessionFilters,
} from './concession/concessionTableQuery';
import {
  policyDateLabel,
  CONCESSION_SCOPES,
  CONCESSION_METHODS,
  concessionValueLabel,
  concessionOptionLabel,
  CONCESSION_VALUE_SOURCES,
} from './concession/concessionPresentation';

import type {
  IFinancePolicyRow,
  FinancePolicyStatus,
  IFinancePolicyTableProps,
} from '../types/finance-policy.types';

const FinancePolicyAuditDrawer = lazy(() => import('./FinancePolicyAuditDrawer'));
const RefundPolicyCloneDialog = lazy(() => import('./RefundPolicyCloneDialog'));
const FinancePolicyDetailsDrawer = lazy(() => import('./FinancePolicyDetailsDrawer'));
const FinancePolicyVersionDrawer = lazy(() => import('./FinancePolicyVersionDrawer'));

// ─── Status label colour map ───────────────────────────────────────────────────

const STATUS_COLOR: Record<FinancePolicyStatus, 'success' | 'warning' | 'error' | 'default'> = {
  Active: 'success',
  Published: 'success',
  Draft: 'warning',
  Inactive: 'error',
  Archived: 'default',
};

const BOOLEAN_OPTIONS = [
  { label: 'Yes', value: 'true' },
  { label: 'No', value: 'false' },
];

const LATE_FEE_TYPES = [
  'Flat',
  'Percentage',
  'PerDay',
  'PerWeek',
  'PerMonth',
  'Compound',
  'Slab',
].map((value) => ({ label: value.replace(/([a-z])([A-Z])/g, '$1 $2'), value }));

const REFUND_AMOUNT_MODES = [
  { label: 'Staff-entered amount', value: 'ManualUpToEligible' },
  { label: 'Full eligible balance', value: 'RemainingPaidAmount' },
  { label: 'Fixed amount', value: 'FixedAmount' },
  { label: 'Percentage of eligible balance', value: 'Percentage' },
];

const REFUND_FEE_SCOPES = [
  { label: 'All fee heads', value: 'AllFeeHeads' },
  { label: 'Selected fee heads', value: 'SelectedFeeHeads' },
];

const REFUND_PAYOUT_METHODS = [
  { label: 'Cash', value: 'Cash' },
  { label: 'Cheque', value: 'Cheque' },
  { label: 'Demand draft', value: 'DemandDraft' },
  { label: 'Bank transfer', value: 'BankTransfer' },
  { label: 'UPI', value: 'Upi' },
];

// Collection policies use archive/restore as their lifecycle and are never hard-deleted
// from this table because fee structures and historical version snapshots may reference them.
const isPolicyDeletable = (
  policyType: IFinancePolicyTableProps['policyType'],
  status: FinancePolicyStatus
): boolean =>
  !['collection', 'concession', 'refund', 'proration'].includes(policyType) && status === 'Draft';

// ─── Component ────────────────────────────────────────────────────────────────

const FinancePolicyTable: React.FC<IFinancePolicyTableProps> = ({ policyType, onAdd, onEdit }) => {
  const lifecycleDialog = useBoolean();
  const lifecyclePending = useRef(false);
  const deleteDialog = useBoolean();
  const [lifecycleError, setLifecycleError] = useState('');
  const detailsDialog = useBoolean();
  const auditDialog = useBoolean();
  const versionDialog = useBoolean();

  const [selected, setSelected] = React.useState<IFinancePolicyRow | null>(null);
  const [refundPolicyToClone, setRefundPolicyToClone] = React.useState<IFinancePolicyRow | null>(null);
  const [policyFilters, setPolicyFilters] = React.useState<IParams['filters']>([]);
  const [policySorts, setPolicySorts] = React.useState<IParams['sorts']>([]);

  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const academicYearId = currentYear?.id || '';
  const [queryParams, setQueryParams] = usePolicyTableState(`${policyType}:${academicYearId}`);

  // ── Queries / Mutations ──────────────────────────────────────────────────────
  // Each policy workspace uses its own list API. Hooks are gated with `skip` so
  // only the selected policy type requests rows.
  const isCollectionKind = policyType === 'collection';
  const isConcessionKind = policyType === 'concession';
  const isRefundKind = policyType === 'refund';
  const isProrationKind = policyType === 'proration';
  const policyQueryFilters = policyTableFilterArgs(policyFilters);
  const concessionQueryFilters = concessionFilterArgs(policyFilters);
  const policySorting = policySorts[0]
    ? `${policySorts[0].column} ${policySorts[0].direction}`
    : undefined;
  const usesPolicyListApi = isCollectionKind || isConcessionKind || isRefundKind || isProrationKind;
  const concessionPermissions = financePermissions.policies.concessionPolicyActions;
  const collectionPermissions = financePermissions.policies.collectionPolicyActions;
  const refundPermissions = financePermissions.policies.refundPolicyActions;
  const prorationPermissions = financePermissions.policies.prorationPolicyActions;
  const canCreatePolicy = isCollectionKind
    ? hasGrantedPermission(permissions, collectionPermissions.create)
    : isConcessionKind
      ? hasGrantedPermission(permissions, concessionPermissions.create)
      : isRefundKind
        ? hasGrantedPermission(permissions, refundPermissions.create)
        : !isProrationKind || hasGrantedPermission(permissions, prorationPermissions.create);
  const canEditPolicy = isCollectionKind
    ? hasGrantedPermission(permissions, collectionPermissions.edit)
    : isConcessionKind
      ? hasGrantedPermission(permissions, concessionPermissions.edit)
      : isRefundKind
        ? hasGrantedPermission(permissions, refundPermissions.edit)
        : !isProrationKind || hasGrantedPermission(permissions, prorationPermissions.edit);
  const canClonePolicy = isCollectionKind
    ? hasGrantedPermission(permissions, [collectionPermissions.clone, collectionPermissions.create])
    : isConcessionKind
      ? hasGrantedPermission(permissions, concessionPermissions.clone)
      : isRefundKind
        ? hasGrantedPermission(permissions, refundPermissions.clone)
        : !isProrationKind || hasGrantedPermission(permissions, prorationPermissions.clone);
  const canArchivePolicy = isCollectionKind
    ? hasGrantedPermission(permissions, collectionPermissions.archive)
    : isConcessionKind
      ? hasGrantedPermission(permissions, concessionPermissions.archive)
      : isRefundKind
        ? hasGrantedPermission(permissions, refundPermissions.archive)
        : !isProrationKind || hasGrantedPermission(permissions, prorationPermissions.archive);
  const canRestorePolicy = isCollectionKind
    ? hasGrantedPermission(permissions, [
      collectionPermissions.restore,
      collectionPermissions.archive,
    ])
    : isConcessionKind
      ? hasGrantedPermission(permissions, concessionPermissions.restore)
      : isRefundKind
        ? hasGrantedPermission(permissions, refundPermissions.restore)
        : !isProrationKind || hasGrantedPermission(permissions, prorationPermissions.restore);
  const canViewPolicyVersions = isCollectionKind
    ? hasGrantedPermission(permissions, collectionPermissions.viewVersions)
    : isConcessionKind
      ? hasGrantedPermission(permissions, concessionPermissions.viewVersions)
      : isRefundKind
        ? hasGrantedPermission(permissions, refundPermissions.viewVersions)
        : !isProrationKind || hasGrantedPermission(permissions, prorationPermissions.viewVersions);

  const {
    data: genericPolicyData,
    isLoading: isGenericLoading,
    isFetching: isGenericFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetFinancePoliciesQuery,
    params: { policyType, ...queryParams },
    options: { skip: isCollectionKind || isConcessionKind || isRefundKind || isProrationKind },
  });

  const {
    currentData: collectionPolicyData,
    isError: isCollectionError,
    refetch: refetchCollectionPolicies,
    isLoading: isCollectionLoading,
    isFetching: isCollectionFetching,
  } = useGetCollectionPoliciesQuery(
    {
      academicYearId,
      status: queryParams.status || undefined,
      includeArchived: true,
      search: queryParams.search || undefined,
      ...policyQueryFilters,
      sorting: policySorting,
      skipCount: (queryParams.page - 1) * queryParams.pageSize,
      maxResultCount: queryParams.pageSize,
    },
    { skip: !isCollectionKind || !academicYearId }
  );

  const {
    currentData: concessionPolicyData,
    isError: isConcessionError,
    refetch: refetchConcessionPolicies,
    isLoading: isConcessionLoading,
    isFetching: isConcessionFetching,
  } = useGetConcessionPoliciesQuery(
    {
      academicYearId,
      status: queryParams.status || undefined,
      includeArchived: true,
      search: queryParams.search || undefined,
      ...concessionQueryFilters,
      sorting: policySorting,
      page: queryParams.page,
      pageSize: queryParams.pageSize,
    },
    { skip: !isConcessionKind || !academicYearId }
  );

  const {
    currentData: refundPolicyData,
    isError: isRefundError,
    refetch: refetchRefundPolicies,
    isLoading: isRefundLoading,
    isFetching: isRefundFetching,
  } = useGetRefundPoliciesQuery(
    {
      academicYearId,
      status: queryParams.status || undefined,
      includeArchived: true,
      search: queryParams.search || undefined,
      ...policyQueryFilters,
      sorting: policySorting,
      page: queryParams.page,
      pageSize: queryParams.pageSize,
    },
    { skip: !isRefundKind || !academicYearId }
  );

  const {
    currentData: prorationPolicyData,
    isError: isProrationError,
    refetch: refetchProrationPolicies,
    isLoading: isProrationLoading,
    isFetching: isProrationFetching,
  } = useGetProrationPoliciesQuery(
    {
      academicYearId,
      status: queryParams.status || undefined,
      includeArchived: true,
      search: queryParams.search || undefined,
      ...policyQueryFilters,
      sorting: policySorting,
      page: queryParams.page,
      pageSize: queryParams.pageSize,
    },
    { skip: !isProrationKind || !academicYearId }
  );

  const policyData = isCollectionKind
    ? collectionPolicyData && {
      items: collectionPolicyData.items,
      totalCount: collectionPolicyData.totalCount,
    }
    : isConcessionKind
      ? concessionPolicyData
      : isRefundKind
        ? refundPolicyData
        : isProrationKind
          ? prorationPolicyData
          : genericPolicyData;
  const isLoading = isCollectionKind
    ? isCollectionLoading
    : isConcessionKind
      ? isConcessionLoading
      : isRefundKind
        ? isRefundLoading
        : isProrationKind
          ? isProrationLoading
          : isGenericLoading;
  const isFetching = isCollectionKind
    ? isCollectionFetching
    : isConcessionKind
      ? isConcessionFetching
      : isRefundKind
        ? isRefundFetching
        : isProrationKind
          ? isProrationFetching
          : isGenericFetching;

  const [archiveCollectionPolicy, { isLoading: isCollectionArchiving }] =
    useArchiveCollectionPolicyMutation();
  const [unarchiveCollectionPolicy, { isLoading: isCollectionRestoring }] =
    useUnarchiveCollectionPolicyMutation();
  const [cloneCollectionPolicy, { isLoading: isCollectionCloning }] =
    useCloneCollectionPolicyMutation();
  const [archiveConcessionPolicy, { isLoading: isConcessionArchiving }] =
    useArchiveConcessionPolicyMutation();
  const [unarchiveConcessionPolicy, { isLoading: isConcessionRestoring }] =
    useUnarchiveConcessionPolicyMutation();
  const [cloneConcessionPolicy, { isLoading: isConcessionCloning }] =
    useCloneConcessionPolicyMutation();
  const [archiveRefundPolicy, { isLoading: isRefundArchiving }] = useArchiveRefundPolicyMutation();
  const [unarchiveRefundPolicy, { isLoading: isRefundRestoring }] = useUnarchiveRefundPolicyMutation();
  const [archiveProrationPolicy, { isLoading: isProrationArchiving }] =
    useArchiveProrationPolicyMutation();
  const [unarchiveProrationPolicy, { isLoading: isProrationRestoring }] =
    useUnarchiveProrationPolicyMutation();
  const [cloneProrationPolicy, { isLoading: isProrationCloning }] =
    useCloneProrationPolicyMutation();

  const { data: genericPolicyDetails, isLoading: isGenericDetailsLoading } =
    useGetFinancePolicyByIdQuery(selected?.id || '', {
      skip:
        !selected?.id ||
        !detailsDialog.value ||
        isCollectionKind ||
        isConcessionKind ||
        isRefundKind ||
        isProrationKind,
    });
  const { data: collectionPolicyDetails, isLoading: isCollectionDetailsLoading } =
    useGetCollectionPolicyByIdQuery(selected?.id || '', {
      skip: !selected?.id || !detailsDialog.value || !isCollectionKind,
    });
  const { currentData: concessionPolicyDetails, isFetching: isConcessionDetailsLoading } =
    useGetConcessionPolicyByIdQuery(selected?.id || '', {
      skip: !selected?.id || !detailsDialog.value || !isConcessionKind,
    });
  const {
    currentData: refundPolicyDetails,
    isFetching: isRefundDetailsLoading,
    isError: isRefundDetailsError,
    refetch: refetchRefundDetails,
  } = useGetRefundPolicyByIdQuery(selected?.id || '', {
    skip: !selected?.id || !detailsDialog.value || !isRefundKind,
  });
  const { currentData: prorationPolicyDetails, isFetching: isProrationDetailsFetching } =
    useGetProrationPolicyByIdQuery(selected?.id || '', {
      skip: !selected?.id || !detailsDialog.value || !isProrationKind,
    });
  const policyDetails = isCollectionKind
    ? collectionPolicyDetails
    : isConcessionKind
      ? concessionPolicyDetails
      : isRefundKind
        ? refundPolicyDetails
        : isProrationKind
          ? prorationPolicyDetails
          : genericPolicyDetails;
  const isDetailsLoading = isCollectionKind
    ? isCollectionDetailsLoading
    : isConcessionKind
      ? isConcessionDetailsLoading
      : isRefundKind
        ? isRefundDetailsLoading ||
        Boolean(selected && detailsDialog.value && !refundPolicyDetails && !isRefundDetailsError)
        : isProrationKind
          ? isProrationDetailsFetching && !prorationPolicyDetails
          : isGenericDetailsLoading;

  const [deletePolicy, { isLoading: isDeleting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteFinancePolicyMutation,
  });

  const [patchPolicy, { isLoading: isPatchingPolicy }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchFinancePolicyMutation,
  });

  const [clonePolicy, { isLoading: isCloning }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCloneFinancePolicyMutation,
  });

  // ── Column definitions ───────────────────────────────────────────────────────

  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'policyName',
        label: isRefundKind ? 'Policy name' : 'Policy Name',
        align: 'left',
        filterType: usesPolicyListApi ? 'string' : undefined,
        sticky: true,
        stickyPosition: 'left',
        stickyOnMobile: !isRefundKind,
        minWidth: isRefundKind ? 180 : 240,
        render: (value, row) => (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 0.75,
            }}
          >
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {value}
            </Typography>
            {(row as IFinancePolicyRow).isDefault && (
              <DefaultIndicator label="Default policy" />
            )}
          </Box>
        ),
      },
      // ── Policy Specific Columns ──
      ...(policyType === 'payment'
        ? [
          {
            id: 'allowPartialPayment',
            label: 'Partial Payment',
            align: 'left' as const,
            render: (_: any, row: any) => (
              <Chip
                label={row.allowPartialPayment ? 'Allowed' : 'Not Allowed'}
                color={row.allowPartialPayment ? 'success' : 'default'}
                size="small"
                variant="outlined"
              />
            ),
          },
          {
            id: 'allocationMethod',
            label: 'Allocation Method',
            align: 'left' as const,
            render: (value: any) => (
              <Typography variant="caption" fontSize="13px">
                {value
                  ? String(value)
                    .replace(/([A-Z])/g, ' $1')
                    .trim()
                  : '-'}
              </Typography>
            ),
          },
          {
            id: 'receiptPrefix',
            label: 'Receipt Prefix',
            align: 'left' as const,
            render: (value: any) => (
              <Typography variant="caption" fontSize="13px" color="text.secondary">
                {value || '-'}
              </Typography>
            ),
          },
        ]
        : []),
      ...(policyType === 'concession'
        ? [
          {
            id: 'valueSource',
            label: 'Value source',
            align: 'left' as const,
            minWidth: 155,
            filterType: 'enum' as const,
            enumOptions: CONCESSION_VALUE_SOURCES,
            render: (value: string) => (
              <Typography variant="body2">
                {concessionOptionLabel(CONCESSION_VALUE_SOURCES, value)}
              </Typography>
            ),
          },
          {
            id: 'calculationMethod',
            label: 'Calculation',
            align: 'left' as const,
            minWidth: 140,
            filterType: 'enum' as const,
            enumOptions: CONCESSION_METHODS,
            render: (value: string) => (
              <Typography variant="body2">
                {concessionOptionLabel(CONCESSION_METHODS, value)}
              </Typography>
            ),
          },
          {
            id: 'policyLimit',
            label: 'Value / limit',
            align: 'left' as const,
            minWidth: '190px',
            filterType: 'number' as const,
            renderColumn: () => (
              <CustomTooltip
                subtleShadow
                title="Filter the displayed number. Use Calculation to choose percentage or rupee policies."
                arrow
              >
                <Box component="span" sx={{ display: 'inline-flex', ml: 1, pt: 1 }}>
                  <Iconify icon="solar:info-circle-linear" width={14} />
                </Box>
              </CustomTooltip>
            ),
            render: (_: unknown, row: any) => (
              <Box>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  sx={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {concessionValueLabel(row)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {row.valueSource === 'PolicyFixed' ? 'Fixed value' : 'Maximum'}
                </Typography>
              </Box>
            ),
          },
          {
            id: 'applyOn',
            label: 'Apply on',
            align: 'left' as const,
            minWidth: 195,
            filterType: 'enum' as const,
            enumOptions: CONCESSION_SCOPES,
            render: (value: string) => (
              <Typography variant="body2">
                {concessionOptionLabel(CONCESSION_SCOPES, value)}
              </Typography>
            ),
          },
        ]
        : []),
      ...(policyType === 'refund'
        ? [
          {
            id: 'amountMode',
            label: 'Amount rule',
            minWidth: 170,
            align: 'left' as const,
            filterType: 'enum' as const,
            enumOptions: REFUND_AMOUNT_MODES,
            render: (value: any) => (
              <Typography variant="body2">
                {(
                  {
                    ManualUpToEligible: 'Staff-entered amount',
                    RemainingPaidAmount: 'Full eligible balance',
                    FixedAmount: 'Fixed amount',
                    Percentage: 'Percentage of eligible balance',
                  } as Record<string, string>
                )[value] ||
                  value ||
                  '—'}
              </Typography>
            ),
          },
          {
            id: 'feeHeadScope',
            label: 'Refundable fees',
            minWidth: 140,
            align: 'left' as const,
            filterType: 'enum' as const,
            enumOptions: REFUND_FEE_SCOPES,
            render: (value: any, row: any) => (
              <Typography variant="body2">
                {value === 'SelectedFeeHeads'
                  ? `${row.applicableFeeHeadIds?.length ?? 0} fee head${row.applicableFeeHeadIds?.length === 1 ? '' : 's'}`
                  : 'All fee heads'}
              </Typography>
            ),
          },
          {
            id: 'allowedPayoutMethods',
            label: 'Payout methods',
            align: 'left' as const,
            minWidth: 150,
            filterType: 'enum' as const,
            enumOptions: REFUND_PAYOUT_METHODS,
            renderColumn: () => (
              <CustomTooltip subtleShadow title="Filter policies that allow a payout method." arrow>
                <Box component="span" sx={{ display: 'inline-flex', ml: 0.5 }}>
                  <Iconify icon="solar:info-circle-linear" width={14} />
                </Box>
              </CustomTooltip>
            ),
            render: (value: string[]) => {
              const methods = Array.isArray(value)
                ? value.map(
                  (method) =>
                    (
                      ({
                        BankTransfer: 'Bank transfer',
                        DemandDraft: 'Demand draft',
                        Upi: 'UPI',
                      }) as Record<string, string>
                    )[method] || method
                )
                : [];
              return (
                <Typography variant="body2">
                  {methods.length > 1 ? `${methods.length} methods` : methods[0] || '—'}
                </Typography>
              );
            },
          },
        ]
        : []),
      ...(policyType === 'collection'
        ? [
          {
            id: 'lateFeeType',
            label: 'Late Fee Type',
            align: 'left' as const,
            filterType: 'enum' as const,
            enumOptions: LATE_FEE_TYPES,
            render: (value: any) => (
              <Typography variant="caption" fontSize="13px">
                {value || '-'}
              </Typography>
            ),
          },
          {
            cellSx: { textAlign: 'center' as const },
            id: 'gracePeriodDays',
            label: 'Grace Days',
            align: 'left' as const,
            filterType: 'number' as const,
            render: (value: any) => (
              <Typography variant="caption" fontSize="13px">
                {value != null ? `${value} days` : '-'}
              </Typography>
            ),
          },
        ]
        : []),
      ...(policyType === 'proration'
        ? [
          {
            cellSx: { textAlign: 'center' as const },
            id: 'feeHeadRules',
            label: 'Fee Heads Configured',
            align: 'left' as const,
            filterType: 'number' as const,
            render: (_: any, row: any) => {
              const rules: any[] = row.feeHeadRules ?? [];
              const total = rules.length;
              return (
                <Chip
                  label={total}
                  size="small"
                  color={total > 0 ? 'primary' : 'default'}
                  variant={total > 0 ? 'filled' : 'outlined'}
                  sx={{ height: 20, fontSize: '0.7rem' }}
                />
              );
            },
          },
        ]
        : []),
      ...(policyType === 'payment'
        ? [
          {
            id: 'effectiveFrom',
            label: 'Effective From',
            align: 'left' as const,
            render: (value: any) => (
              <Typography variant="caption" fontSize="13px">
                {value ? new Date(value).toLocaleDateString('en-IN') : '-'}
              </Typography>
            ),
          },
        ]
        : []),
      ...(!usesPolicyListApi
        ? [
          {
            id: 'updatedBy',
            label: isRefundKind ? 'Updated by' : 'Updated By',
            defaultHidden: isRefundKind,
            align: 'left' as const,
            render: (value: any) => (
              <Typography variant="caption" fontSize="13px">
                {value && value !== '-' ? value : '—'}
              </Typography>
            ),
          },
        ]
        : []),
      {
        id: 'updatedAt',
        label: isRefundKind ? 'Last updated' : 'Last Updated',
        defaultHidden: isRefundKind,
        align: 'left',
        minWidth: isConcessionKind ? 140 : undefined,
        filterType: usesPolicyListApi ? 'date' : undefined,
        render: (value, row: any) => (
          <Typography variant="caption" fontSize="13px">
            {policyDateLabel(row.updatedAt || row.lastModificationTime || row.creationTime)}
          </Typography>
        ),
      },
      ...(policyType === 'collection'
        ? [
          {
            cellSx: { textAlign: 'center' as const },
            id: 'enableLateFee',
            label: 'Late Fee',
            align: 'left' as const,
            filterType: 'enum' as const,
            enumOptions: [
              { label: 'Enabled', value: 'true' },
              { label: 'Disabled', value: 'false' },
            ],
            render: (value: any) => (
              <Label color={value ? 'success' : 'default'}>{value ? 'Enabled' : 'Disabled'}</Label>
            ),
          },
        ]
        : []),
      {
        id: 'status',
        label: 'Status',
        align: 'left',
        minWidth: 100,
        filterType: 'enum',
        isFilter: true,
        isSort: true,
        sticky: true,
        stickyPosition: 'right',
        ...(isConcessionKind && {
          headerSx: {
            // The pinned Status cell can cover the divider on the previous header.
            'th + &::before': {
              content: '""',
              position: 'absolute',
              top: '25%',
              left: -2,
              width: '2px',
              height: '50%',
              borderRadius: '2px',
              bgcolor: 'divider',
              pointerEvents: 'none',
            },
          },
        }),
        enumOptions: [
          { label: 'Draft', value: 'Draft' },
          { label: 'Active', value: 'Active' },
          { label: 'Archived', value: 'Archived' },
        ],
        render: (value) => (
          <Label color={STATUS_COLOR[value as FinancePolicyStatus] ?? 'default'}>
            {value}
          </Label>
        ),
      },
      {
        id: 'action',
        label: 'Actions',
        align: 'left',
        excludeFromExport: true,
        isSort: false,
        isFilter: false,
        sticky: true,
        stickyPosition: 'right',
        minWidth: 176,
        width: 176,
        render: (_, row) => {
          const policy = row as IFinancePolicyRow;
          return (
            <AdaptiveThreeDotsActions
              directActionLimit={3}
              sx={{ justifyContent: 'flex-start' }}
              placement="right-top"
              moreLabel={`Actions for ${policy.policyName}`}
              actions={[
                ...(canEditPolicy && policy.status !== 'Archived'
                  ? [
                    {
                      id: 'edit',
                      label: 'Edit',
                      icon: 'solar:pen-bold',
                      onClick: () => onEdit(policy),
                    },
                  ]
                  : []),
                ...(canClonePolicy
                  ? [
                    {
                      id: 'clone',
                      label: 'Clone',
                      icon: 'mdi:content-copy',
                      disabled:
                        isCloning ||
                        isCollectionCloning ||
                        isConcessionCloning ||
                        isProrationCloning,
                      onClick: async () => {
                        if (isRefundKind) {
                          setRefundPolicyToClone(policy);
                          return;
                        }
                        try {
                          if (isCollectionKind) {
                            await cloneCollectionPolicy({
                              id: policy.id,
                              body: {
                                targetAcademicYearId: academicYearId || policy.academicYearId,
                              },
                            }).unwrap();
                          } else if (isConcessionKind) {
                            await cloneConcessionPolicy({
                              id: policy.id,
                              body: {
                                targetAcademicYearId: academicYearId || policy.academicYearId,
                              },
                            }).unwrap();
                          } else if (isProrationKind) {
                            await cloneProrationPolicy({
                              id: policy.id,
                              body: {
                                targetAcademicYearId: academicYearId || policy.academicYearId,
                              },
                            }).unwrap();
                          } else {
                            await clonePolicy({
                              sourcePolicyId: policy.id,
                              targetAcademicYearId: academicYearId || policy.academicYearId,
                            }).unwrap();
                          }
                          shikshaMitraToast.success({
                            message: `Policy "${policy.policyName}" cloned successfully.`,
                          });
                        } catch (error) {
                          shikshaMitraToast.error({
                            message: parseApiProblemDetail(error).detail,
                          });
                        }
                      },
                    },
                  ]
                  : []),
                ...(isPolicyDeletable(policyType, policy.status)
                  ? [
                    {
                      id: 'delete',
                      label: 'Delete',
                      icon: 'solar:trash-bin-trash-bold',
                      color: 'error.main',
                      disabled: policy.isUsedInDownstream,
                      tooltip:
                        'This item cannot be deleted because it is already used in other parts of the system. Please remove all references first.',
                      onClick: () => {
                        setSelected(policy);
                        deleteDialog.onTrue();
                      },
                    },
                  ]
                  : []),
                ...(canViewPolicyVersions
                  ? [
                    {
                      id: 'audit-trail',
                      label: 'Audit Trail',
                      icon: 'mdi:history',
                      onClick: () => {
                        setSelected(policy);
                        auditDialog.onTrue();
                      },
                    },
                  ]
                  : []),
                ...(canViewPolicyVersions
                  ? [
                    {
                      id: 'version-history',
                      label: 'Version History',
                      icon: 'mdi:timeline-clock-outline',
                      onClick: () => {
                        setSelected(policy);
                        versionDialog.onTrue();
                      },
                    },
                  ]
                  : []),
                ...((policy.status === 'Archived' && canRestorePolicy) ||
                  (policy.status !== 'Archived' && canArchivePolicy)
                  ? [
                    {
                      id: 'status',
                      label: policy.status === 'Archived' ? 'Restore' : 'Archive',
                      icon:
                        policy.status === 'Archived'
                          ? 'mdi:archive-arrow-up-outline'
                          : 'mdi:archive-outline',
                      tooltip:
                        policy.status !== 'Archived' && policy.isDefault
                          ? 'Designate another Active policy as Default before archiving this policy.'
                          : undefined,
                      onClick: () => {
                        setSelected(policy);
                        setLifecycleError('');
                        lifecycleDialog.onTrue();
                      },
                    },
                  ]
                  : []),
              ]}
            />
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      onEdit,
      isCloning,
      academicYearId,
      isCollectionKind,
      isConcessionKind,
      isRefundKind,
      isProrationKind,
      cloneConcessionPolicy,
      cloneCollectionPolicy,
      cloneProrationPolicy,
      isCollectionCloning,
      isConcessionCloning,
      isProrationCloning,
      canEditPolicy,
      canClonePolicy,
      canArchivePolicy,
      canRestorePolicy,
      canViewPolicyVersions,
    ]
  );

  const listError =
    (isCollectionKind && isCollectionError) ||
    (isConcessionKind && isConcessionError) ||
    (isRefundKind && isRefundError) ||
    (isProrationKind && isProrationError);
  const policyLabel = isRefundKind
    ? 'Refund policies'
    : isConcessionKind
      ? 'Concession policies'
      : isCollectionKind
        ? 'Collection policies'
        : isProrationKind
          ? 'Proration policies'
          : 'Finance policies';
  const retryPolicies = () =>
    isRefundKind
      ? refetchRefundPolicies()
      : isConcessionKind
        ? refetchConcessionPolicies()
        : isCollectionKind
          ? refetchCollectionPolicies()
          : refetchProrationPolicies();
  const lifecycleBusy =
    isCollectionArchiving ||
    isCollectionRestoring ||
    isConcessionArchiving ||
    isConcessionRestoring ||
    isRefundArchiving ||
    isRefundRestoring ||
    isProrationArchiving ||
    isProrationRestoring ||
    isPatchingPolicy;
  const restoring = selected?.status === 'Archived';
  const archiveBlocked = !restoring && Boolean(selected?.isDefault);
  const policyTitle = {
    collection: 'Collection Policy',
    concession: 'Concession Policy',
    payment: 'Payment Policy',
    proration: 'Proration Policy',
    refund: 'Refund Policy',
  }[policyType];
  const archivePolicy = {
    collection: archiveCollectionPolicy,
    concession: archiveConcessionPolicy,
    payment: undefined,
    proration: archiveProrationPolicy,
    refund: archiveRefundPolicy,
  }[policyType];
  const restorePolicy = {
    collection: unarchiveCollectionPolicy,
    concession: unarchiveConcessionPolicy,
    payment: undefined,
    proration: unarchiveProrationPolicy,
    refund: unarchiveRefundPolicy,
  }[policyType];
  const restoredStatus = restorePolicy ? 'Draft' : 'Active';

  const policyMetrics = [
    ['Matching policies', policyData?.totalCount],
    ...(['Active', 'Draft', 'Archived'] as const).map((status) => [
      status,
      policyData?.items.filter((policy: { status?: string }) => policy.status === status).length,
    ] as const),
  ] as const;

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <>
      <FinanceInsights
        inHeader
        title={`${policyLabel} Insights`}
        description="Matching policies follow the active filters. The status breakdown covers the current table page."
        showDescriptionInBody={false}
        guidance={!academicYearId ? 'Select an academic year to view policy insights.' : undefined}
        loading={isFetching && !policyData}
        error={Boolean(listError)}
        onRetry={retryPolicies}
        counts={policyMetrics}
        comparison={{ title: 'Policy Status on This Page', counts: policyMetrics.slice(1) }}
      />
      {listError && Boolean(policyData?.items.length) && (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={retryPolicies}>
              Retry
            </Button>
          }
        >
          Unable to load {policyLabel.toLowerCase()}.
        </Alert>
      )}
      <CustomizableTable
        tableId={`finance-${policyType}-policy-table`}
        isLoading={(isLoading || isFetching) && !policyData}
        isRefreshing={isFetching && Boolean(policyData)}
        refreshIndicator="linear"
        errorContent={
          usesPolicyListApi && listError && !policyData?.items.length ? (
            <Stack spacing={1.5} alignItems="center">
              <Iconify
                icon="solar:danger-triangle-linear"
                width={32}
                sx={{ color: 'error.main' }}
              />
              <Typography variant="subtitle2">
                Unable to load {policyLabel.toLowerCase()}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Try again to load policies for this academic year.
              </Typography>
              <Button variant="outlined" color="inherit" size="small" onClick={retryPolicies}>
                Retry
              </Button>
            </Stack>
          ) : undefined
        }
        columns={columns}
        tableTitle={policyLabel}
        wrapperProps={{ sx: { flex: 1, height: 1, minHeight: 0 } }}
        tableContainerProps={{
          'aria-label': policyLabel,
          sx: { height: 1 },
        }}
        searchFieldProps={{
          placeholder: 'Search',
        }}
        page={queryParams.page - 1}
        rowsPerPage={queryParams.pageSize}
        filters={usesPolicyListApi ? policyFilters : undefined}
        sorts={usesPolicyListApi ? policySorts : undefined}
        data={policyData?.items || []}
        handleRowClick={(row) => {
          setSelected(row as IFinancePolicyRow);
          detailsDialog.onTrue();
        }}
        rowProps={(row) => ({
          tabIndex: 0,
          'aria-label': `View policy ${row.policyName}`,
          onKeyDown: (event) => {
            if (
              event.target === event.currentTarget &&
              (event.key === 'Enter' || event.key === ' ')
            ) {
              event.preventDefault();
              setSelected(row as IFinancePolicyRow);
              detailsDialog.onTrue();
            }
          },
          sx: {
            cursor: 'pointer',
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
              outlineOffset: -2,
            },
          },
        })}
        serverSidePagination
        serverSideSearch
        serverSideFilter
        serverSideSort={usesPolicyListApi}
        serverSideSortMode="single"
        onServerSort={
          usesPolicyListApi
            ? (_column, sorts) => {
              setPolicySorts(sorts);
              setQueryParams((prev) => ({ ...prev, page: 1 }));
            }
            : undefined
        }
        totalCount={policyData?.totalCount}
        onServerPagination={(page, pageSize) =>
          setQueryParams((prev) => ({ ...prev, page, pageSize }))
        }
        onServerSearch={(search) => setQueryParams((prev) => ({ ...prev, search, page: 1 }))}
        onServerFilter={(filters) => {
          const activeFilters = usesPolicyListApi ? normalizeConcessionFilters(filters) : filters;
          if (usesPolicyListApi) setPolicyFilters(activeFilters);
          const statusFilter = activeFilters.find((f) => f.column === 'status');
          setQueryParams((prev) => ({
            ...prev,
            status: statusFilter ? (statusFilter.value as FinancePolicyStatus) : '',
            page: 1,
          }));
        }}
        noDataText={
          listError ? (
            'Policies could not be loaded. Use Retry above.'
          ) : !academicYearId ? (
            'Select an academic year to view policies.'
          ) : queryParams.search ||
            queryParams.status ||
            (usesPolicyListApi && policyFilters.length) ? (
            'No policies match your search or filters.'
          ) : (
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No policies have been created for this academic year.
              </Typography>
              {canCreatePolicy && (
                <Button
                  size="small"
                  variant="contained"
                  onClick={onAdd}
                  sx={{ mt: 1.5 }}
                  startIcon={<Iconify icon="mingcute:add-line" />}
                >
                  Create Policy
                </Button>
              )}
            </Box>
          )
        }
      />

      {refundPolicyToClone && (
        <Suspense
          fallback={<FinancePolicyPanelLoading dialog onClose={() => setRefundPolicyToClone(null)} />}
        >
          <RefundPolicyCloneDialog
            policy={refundPolicyToClone}
            onClose={() => setRefundPolicyToClone(null)}
          />
        </Suspense>
      )}

      {/* Details Dialog */}
      {detailsDialog.value && (
        <Suspense
          fallback={
            <FinancePolicyPanelLoading onClose={() => {
              detailsDialog.onFalse();
              setSelected(null);
            }} />
          }
        >
          <FinancePolicyDetailsDrawer
            open
            onClose={() => {
              detailsDialog.onFalse();
              setSelected(null);
            }}
            policy={
              selected
                ? {
                  ...selected,
                  policyType,
                  academicYearName: selected.academicYearName || currentYear?.name || '',
                }
                : null
            }
            policyDetails={policyDetails}
            isLoading={isDetailsLoading}
            isError={isRefundKind && isRefundDetailsError}
            onRetry={isRefundKind ? refetchRefundDetails : undefined}
          />
        </Suspense>
      )}

      {/* Audit Drawer */}
      {auditDialog.value && (
        <Suspense
          fallback={
            <FinancePolicyPanelLoading onClose={() => {
              auditDialog.onFalse();
              setSelected(null);
            }} />
          }
        >
          <FinancePolicyAuditDrawer
            open
            onClose={() => {
              auditDialog.onFalse();
              setSelected(null);
            }}
            policy={
              selected
                ? {
                  ...selected,
                  policyType,
                  academicYearName: selected.academicYearName || currentYear?.name || '',
                }
                : null
            }
          />
        </Suspense>
      )}

      {/* Version History Drawer */}
      {versionDialog.value && (
        <Suspense
          fallback={
            <FinancePolicyPanelLoading onClose={() => {
              versionDialog.onFalse();
              setSelected(null);
            }} />
          }
        >
          <FinancePolicyVersionDrawer
            open
            onClose={() => {
              versionDialog.onFalse();
              setSelected(null);
            }}
            policy={
              selected
                ? {
                  ...selected,
                  policyType,
                  academicYearName: selected.academicYearName || currentYear?.name || '',
                }
                : null
            }
          />
        </Suspense>
      )}

      <FinanceImpactDialog
        open={lifecycleDialog.value}
        onClose={() => {
          if (!lifecyclePending.current && !lifecycleBusy) {
            lifecycleDialog.onFalse();
            setSelected(null);
          }
        }}
        disableBackdropClick
        disableCancel={lifecycleBusy}
        disableEscapeKeyDown={lifecycleBusy}
        icon={restoring ? 'info' : 'warning'}
        showCancel={!archiveBlocked}
        maxWidth={archiveBlocked ? 'xs' : 'sm'}
        title={
          archiveBlocked
            ? `${policyTitle} Archive Blocked`
            : `${restoring ? 'Restore' : 'Archive'} ${policyTitle}?`
        }
        content={
          <Stack spacing={archiveBlocked ? 1 : 2}>
            {archiveBlocked ? (
              <>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                    alignItems: 'center',
                    gap: 1,
                    p: 1,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                    bgcolor: 'background.neutral',
                    '@media (max-width: 390px)': {
                      gridTemplateColumns: 'auto minmax(0, 1fr)',
                    },
                  }}
                >
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: 1,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: 'background.paper',
                      color: 'text.secondary',
                    }}
                  >
                    <Iconify icon="mdi:file-document-outline" width={18} aria-hidden />
                  </Box>
                  <Typography variant="subtitle2">{selected?.policyName}</Typography>
                  <Label
                    color="warning"
                    sx={{ '@media (max-width: 390px)': { gridColumn: 2, justifySelf: 'start' } }}
                  >
                    Default policy
                  </Label>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  Set another active policy as the default before archiving this one.
                </Typography>
              </>
            ) : restoring ? (
              <Typography variant="body2">
                <strong>{selected?.policyName}</strong>
                {restorePolicy
                  ? ' will be restored as a draft. Review and activate it before using it on new requests.'
                  : ' will be restored as an active policy.'}
              </Typography>
            ) : (
              <FinanceArchiveMessage name={selected?.policyName} />
            )}
            {lifecycleError && <Alert severity="error">{lifecycleError}</Alert>}
          </Stack>
        }
        action={
          archiveBlocked ? null : <LoadingButton
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            loading={lifecycleBusy}
            startIcon={
              <Iconify icon={restoring ? 'mdi:archive-arrow-up-outline' : 'mdi:archive-outline'} />
            }
            onClick={async () => {
              if (!selected || lifecyclePending.current || lifecycleBusy || archiveBlocked) return;
              lifecyclePending.current = true;
              setLifecycleError('');
              try {
                if (restoring && restorePolicy) await restorePolicy(selected.id).unwrap();
                else if (!restoring && archivePolicy) await archivePolicy(selected.id).unwrap();
                else {
                  await patchPolicy({
                    id: selected.id,
                    body: { status: restoring ? restoredStatus : 'Archived' },
                  }).unwrap();
                }
                shikshaMitraToast.success({
                  message: restoring ? `Policy restored to ${restoredStatus}.` : 'Policy archived.',
                });
                lifecycleDialog.onFalse();
                setSelected(null);
              } catch (error) {
                setLifecycleError(parseApiProblemDetail(error).detail);
              } finally {
                lifecyclePending.current = false;
              }
            }}
          >
            {restoring ? `Restore as ${restoredStatus.toLowerCase()}` : 'Archive'}
          </LoadingButton>
        }
      />

      {/* Delete confirmation */}
      <FinanceImpactDialog
        open={deleteDialog.value}
        icon={selected?.isUsedInDownstream ? 'warning' : 'error'}
        onClose={() => {
          deleteDialog.onFalse();
          setTimeout(() => setSelected(null), 200);
        }}
        title={`Delete ${policyTitle}?`}
        cancelText={selected?.isUsedInDownstream ? 'Close' : 'Cancel'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2">
              <strong>{selected?.policyName}</strong>
              {selected?.isUsedInDownstream
                ? ' is referenced by other Finance records.'
                : ' will be permanently deleted.'}
            </Typography>
            {selected?.isUsedInDownstream && (
              <FinanceLifecycleImpact
                blocker="Resolve editable references before deleting this policy. Keep saved financial history."
              />
            )}
          </Stack>
        }
        action={
          selected?.isUsedInDownstream ? null : <LoadingButton
            startIcon={<Iconify icon="mdi:delete-outline" />}
            variant="contained"
            color="error"
            size="small"
            loading={isDeleting}
            onClick={async () => {
              try {
                await deletePolicy(selected?.id as string);
                shikshaMitraToast.success({
                  message: `Policy ${selected?.policyName} deleted successfully.`,
                });
              } catch {
                shikshaMitraToast.error({ message: 'Failed to delete policy.' });
              }
              deleteDialog.onFalse();
              setSelected(null);
            }}
          >
            Delete
          </LoadingButton>
        }
      />
    </>
  );
};

export default FinancePolicyTable;
