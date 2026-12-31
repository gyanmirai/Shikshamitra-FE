'use client';

import type { GrantedPermission } from 'src/utils/permissions';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Stack, Alert, Button, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { financePaths, financePermissions } from 'src/constants/finance-menu';

import { financeWorkflowGuides } from './finance-setup-catalog';

export default function FinanceSetupGuidance({
  permissions,
  disabled,
}: {
  permissions: GrantedPermission[];
  disabled: boolean;
}) {
  const workflows = financeWorkflowGuides.filter((item) =>
    hasGrantedPermission(permissions, item.permission)
  );
  return (
    <Stack spacing={2}>
      <Alert severity="info">
        Use these workflows after their prerequisites are ready. You do not need to create a
        collection, concession, expense or refund to finish reviewing setup.
      </Alert>
      {workflows.map((item) => (
        <FormSectionCard
          key={item.title}
          title={item.title}
          description={item.description}
          action={
            <Button
              startIcon={<Iconify icon={GlobalIcons.openInNew} width={18} />}
              component="a"
              href={item.path}
              target="_blank"
              rel="noopener noreferrer"
              color="inherit"
              variant="outlined"
              size="small"
              disabled={disabled}
              aria-label={`Open ${item.title}`}
            >
              Open
            </Button>
          }
        />
      ))}
      {!workflows.length && (
        <Alert severity="info">
          An authorized staff member can review the operational submodules. Your current permissions
          allow access to configuration only.
        </Alert>
      )}
    </Stack>
  );
}
