import type { IColumn } from 'src/components/customizabaleTable/types';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { Box, Chip, Stack, MenuItem, MenuList, Typography } from '@mui/material';

import { getLeavePolicyTitle, isLeavePolicyArchived } from '../leave-policy-workspace-utils';

import type { ILeavePolicy, LeavePaidType, ILeavePolicyRule } from '../leave-policy-types';

const getActivePolicyRules = (policy: ILeavePolicy) =>
  (policy.rules || []).filter((rule) => rule?.isActive !== false);

const getRuleBucket = (rule: ILeavePolicyRule) =>
  String(rule.paidType || '').toLowerCase() === 'unpaid' ? 'Unpaid' : 'Paid';

const getRuleByBucket = (policy: ILeavePolicy, bucket: LeavePaidType) =>
  getActivePolicyRules(policy).find((rule) => getRuleBucket(rule) === bucket);

const formatRuleEntitlement = (rule?: ILeavePolicyRule) => {
  if (!rule) return '-';
  if (rule.isUnlimited || rule.entitlementMode === 'Unlimited') return 'Unlimited';
  return `${rule.leaveCount ?? 0} ${rule.accrualPolicyType || 'Yearly'}`;
};

type PolicyAction = (policy: ILeavePolicy) => void;
type LeavePolicyActions = {
  canCreate: boolean;
  canEdit: boolean;
  canArchive: boolean;
  canSetDefault: boolean;
  settingDefault: boolean;
  restoring: boolean;
  onView: PolicyAction;
  onHistory?: PolicyAction;
  onInspect: PolicyAction;
  onEdit: PolicyAction;
  onDuplicate: PolicyAction;
  onArchive: PolicyAction;
  onSetDefault: PolicyAction;
  onRestore: PolicyAction;
};

export function buildLeavePolicyColumns({
  canCreate,
  canEdit,
  canArchive,
  canSetDefault,
  settingDefault,
  restoring,
  onView,
  onHistory,
  onInspect,
  onEdit,
  onDuplicate,
  onArchive,
  onSetDefault,
  onRestore,
}: LeavePolicyActions): IColumn[] {
  return [
    {
      id: 'policyTitle',
      label: 'Name',
      minWidth: 200,
      sticky: true,
      stickyOnMobile: false,
      render: (_value, row) => (
        <Typography variant="subtitle2">{getLeavePolicyTitle(row.policyItem)}</Typography>
      ),
    },
    {
      id: 'entitlements',
      label: 'Entitlement',
      minWidth: 164,
      render: (_value, row) => {
        const paid = getRuleByBucket(row.policyItem, 'Paid');
        const unpaid = getRuleByBucket(row.policyItem, 'Unpaid');
        return (
          <Stack spacing={0.25}>
            <Typography variant="body2">
              <Box component="span" sx={{ color: 'text.secondary' }}>
                Paid
              </Box>{' '}
              {formatRuleEntitlement(paid)}
            </Typography>
            <Typography variant="body2">
              <Box component="span" sx={{ color: 'text.secondary' }}>
                Unpaid
              </Box>{' '}
              {formatRuleEntitlement(unpaid)}
            </Typography>
          </Stack>
        );
      },
    },
    {
      id: 'controls',
      label: 'Controls',
      minWidth: 184,
      render: (_value, row) => {
        const rules = getActivePolicyRules(row.policyItem);
        const flags = [
          rules.some((rule) => rule.requiresApproval) ? 'Approval' : null,
          rules.some((rule) => rule.carryForward) ? 'Carry forward' : null,
          rules.some((rule) => rule.encashmentAllowed) ? 'Encashment' : null,
        ].filter((flag): flag is string => Boolean(flag));

        return (
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {flags.map((flag) => (
              <Chip
                key={flag}
                size="small"
                label={flag}
                color={flag === 'Encashment' ? 'warning' : 'default'}
                variant="outlined"
              />
            ))}
            {!flags.length ? (
              <Typography variant="body2" color="text.secondary">
                None
              </Typography>
            ) : null}
          </Stack>
        );
      },
    },
    { id: 'updatedAt', label: 'Updated', minWidth: 140 },
    {
      id: 'status',
      label: 'Status',
      minWidth: 120,
      sticky: true,
      stickyOnMobile: false,
      stickyPosition: 'right',
      render: (_value, row) => {
        const policyStatus = String(row.policyItem?.status || 'Draft');
        const normalizedStatus = policyStatus.toLowerCase();
        const statusColor =
          normalizedStatus === 'active'
            ? 'success'
            : normalizedStatus === 'archived'
              ? 'default'
              : 'warning';

        return (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            <Label color={statusColor} variant="soft">
              {policyStatus}
            </Label>
            {row.policyItem?.isDefault ? (
              <Label color="primary" variant="soft">
                Default
              </Label>
            ) : null}
          </Stack>
        );
      },
    },
    {
      isSort: false,
      excludeFromExport: true,
      id: 'actions',
      label: 'Actions',
      align: 'right',
      width: 120,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      render: (_value, row) => {
        const policy = row.policyItem as ILeavePolicy;
        const isArchived = isLeavePolicyArchived(policy);

        return (
          <ThreeDotsActions
            viewLabel={`View ${String(row.policyTitle || row.id)}`}
            editLabel={`Edit ${String(row.policyTitle || row.id)}`}
            deleteLabel={`Delete ${String(row.policyTitle || row.id)}`}
            moreLabel={`More actions for ${String(row.policyTitle || row.id)}`}
            showViewIcon
            handleViewClick={() => {
              onView(policy);
            }}
            showEditIcon={!isArchived && canEdit}
            handleEditClick={() => onEdit(policy)}
            actions={({ popover }) => (
              <MenuList>
                <MenuItem
                  onClick={() => {
                    popover.onClose();
                    onInspect(policy);
                  }}
                >
                  Review impact
                </MenuItem>
                {onHistory ? (
                  <MenuItem
                    onClick={() => {
                      popover.onClose();
                      onHistory(policy);
                    }}
                  >
                    Version history
                  </MenuItem>
                ) : null}
                {isArchived && canArchive ? (
                  <MenuItem
                    disabled={restoring}
                    onClick={() => {
                      popover.onClose();
                      onRestore(policy);
                    }}
                  >
                    <Iconify icon="mdi:archive-arrow-up-outline" />
                    Restore as draft
                  </MenuItem>
                ) : null}
                {!isArchived && !policy.isDefault && canSetDefault ? (
                  <MenuItem
                    disabled={settingDefault || String(policy.status).toLowerCase() !== 'active'}
                    title={
                      String(policy.status).toLowerCase() !== 'active'
                        ? 'Only an active policy can be the default.'
                        : undefined
                    }
                    onClick={() => {
                      popover.onClose();
                      onSetDefault(policy);
                    }}
                  >
                    <Iconify icon="mdi:star-outline" />
                    Set as default
                  </MenuItem>
                ) : null}
                {!isArchived && canCreate ? (
                  <MenuItem
                    onClick={() => {
                      popover.onClose();
                      onDuplicate(policy);
                    }}
                  >
                    <Iconify icon="mdi:content-copy" />
                    Duplicate
                  </MenuItem>
                ) : null}
                {!isArchived && canArchive ? (
                  <MenuItem
                    disabled={policy.isDefault}
                    onClick={() => {
                      popover.onClose();
                      onArchive(policy);
                    }}
                  >
                    <Iconify icon="mdi:archive-outline" />
                    Archive
                  </MenuItem>
                ) : null}
              </MenuList>
            )}
          />
        );
      },
    },
  ];
}
