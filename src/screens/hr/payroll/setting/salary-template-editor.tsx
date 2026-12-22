'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { useState, useEffect, useCallback } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { Box, Chip, Alert, Button, Typography } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useHrSetupEmbedded } from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  useGetSalaryTemplateQuery,
  useGetSalaryTemplateComponentCatalogQuery,
} from 'src/redux/hr/salary-template-api';

import SalaryTemplateSkeleton from './salary-template-skeleton';
import { SalaryTemplateWorkflow } from './salary-template-workflow';

type Props = {
  templateId?: string;
  mode?: 'create' | 'edit' | 'view';
  onClose?: () => void;
  onSaved?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  dependencyRevision?: number;
};
export default function SalaryTemplateEditor({
  templateId,
  mode = 'edit',
  onClose,
  onSaved,
  onDirtyChange,
  dependencyRevision = 0,
}: Props) {
  const embedded = useHrSetupEmbedded();
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdd = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.settings.salaryTemplateActions.add
  );
  const canEdit = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.settings.salaryTemplateActions.edit
  );
  const canView = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.settings.salaryTemplateActions.view
  );
  const isCreate = mode === 'create';
  const permitted = isCreate ? canAdd : canView;
  const {
    data: template,
    isLoading,
    isError,
    refetch,
  } = useGetSalaryTemplateQuery(templateId || '', { skip: !templateId || !permitted });
  const {
    data: catalogData,
    isLoading: catalogLoading,
    isError: catalogError,
    error: catalogFailure,
    refetch: refetchCatalog,
  } = useGetSalaryTemplateComponentCatalogQuery(undefined, { skip: !permitted });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  const changeDirty = useCallback(
    (value: boolean) => {
      setDirty(value);
      onDirtyChange?.(value);
    },
    [onDirtyChange]
  );
  const exit = useCallback(() => {
    if (onClose) onClose();
    else router.push(hrPaths.payroll.settings.salaryTemplates);
  }, [onClose, router]);
  const { requestNavigation, confirmation } = useUnsavedNavigation(dirty, { push: router.push });
  const close = () => {
    if (!busy) requestNavigation(exit);
  };
  const saved = () => {
    changeDirty(false);
    if (onSaved) onSaved();
    else exit();
  };
  useEffect(() => {
    if (dependencyRevision > 0) refetchCatalog();
  }, [dependencyRevision, refetchCatalog]);
  const reload = () =>
    requestNavigation(async () => {
      const result = await refetch();
      if (!result.error && result.data) {
        changeDirty(false);
        setGeneration((value) => value + 1);
      } else
        shikshaMitraToast.error({
          message: 'Unable to reload the template. Your edits are still available.',
        });
    });
  const refreshCatalog = useCallback(async () => {
    const result = await refetchCatalog();
    if (result.error) throw new Error('Salary components could not be refreshed.');
  }, [refetchCatalog]);
  const readOnly = mode === 'view' || template?.status === 'ARCHIVED' || (!isCreate && !canEdit);
  const loading = (isLoading && !template) || (catalogLoading && !catalogData);
  const failed = (!isCreate && !template && isError) || (!catalogData && catalogError);
  const heading = isCreate
    ? 'Create Salary Template'
    : readOnly
      ? 'View Salary Template'
      : 'Edit Salary Template';
  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      {!embedded && (
        <CustomBreadcrumbs
          heading={heading}
          description="Configure reusable salary rules, then preview a full month before saving an active version."
          isBack
          onBack={close}
          links={[
            { name: 'Payroll Management', href: hrPaths.payroll.root },
            { name: 'Salary Templates', href: hrPaths.payroll.settings.salaryTemplates },
            { name: isCreate ? 'Create' : readOnly ? 'View' : 'Edit' },
          ]}
          sx={{
            flexShrink: 0,
            display: { xs: 'grid', lg: 'flex' },
            gridTemplateColumns: 'minmax(0, 1fr)',
            '& > *': { m: '0 !important' },
            '& > .MuiStack-root': { flexShrink: 0 },
          }}
          slotProps={{
            heading: {},
            action: {},
            moreLink: {},
            breadcrumbs: { minWidth: 0, '& .MuiBreadcrumbs-li': { whiteSpace: 'nowrap' } },
          }}
          action={readOnly ? <Chip size="small" label="Read only" /> : undefined}
        />
      )}
      {!permitted ? (
        <Alert severity="warning">
          You do not have permission to {isCreate ? 'create' : 'view'} salary templates.
        </Alert>
      ) : loading ? (
        <Box
          role="status"
          aria-label="Loading salary template"
          aria-busy="true"
          sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}
        >
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <SalaryTemplateSkeleton />
          </Box>
          {!embedded && (
            <Box
              component="footer"
              sx={{
                flexShrink: 0,
                p: { xs: 1, md: 2 },
                borderTop: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
                display: 'flex',
                gap: 1,
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              <Button size="small" variant="outlined" onClick={close}>
                {readOnly ? 'Close' : 'Cancel'}
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 200px' }}>
                Loading template configuration…
              </Typography>

              {!readOnly && (
                <Button size="small" variant="contained" disabled>
                  {isCreate ? 'Create Template' : 'Save Changes'}
                </Button>
              )}
            </Box>
          )}
        </Box>
      ) : failed || (!isCreate && !template) ? (
        <Alert
          severity={
            catalogFailure && 'status' in catalogFailure && catalogFailure.status === 403
              ? 'warning'
              : 'error'
          }
          action={
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="mdi:refresh" />}
              onClick={() => {
                if (templateId) refetch();
                refetchCatalog();
              }}
            >
              Retry
            </Button>
          }
        >
          {catalogFailure && 'status' in catalogFailure && catalogFailure.status === 403
            ? 'Your account cannot load salary components. Ask your administrator to review salary template View access, then retry.'
            : catalogError
              ? 'Unable to load salary components. Retry to continue configuring the template.'
              : 'Unable to load the salary template. Try again.'}
        </Alert>
      ) : (
        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          <SalaryTemplateWorkflow
            key={`${templateId || 'new'}-${generation}`}
            template={template}
            isCreate={isCreate}
            readOnly={readOnly}
            catalogData={catalogData}
            onClose={close}
            onSaved={saved}
            onDirtyChange={changeDirty}
            onBusyChange={setBusy}
            onReload={reload}
            dependencyRevision={dependencyRevision}
            onRefreshCatalog={refreshCatalog}
          />
        </Box>
      )}
      {confirmation}
    </Box>
  );
}
