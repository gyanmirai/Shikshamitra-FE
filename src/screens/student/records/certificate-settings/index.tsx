'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { CertificateType } from 'src/redux/student/records/student-record-documents-api';
import type { CertificateDesignSummary } from 'src/redux/student/records/student-certificate-design-api';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { useRef, useState, useCallback } from 'react';
import { CustomTabs } from 'src/components/custom-tabs';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { usePathname, useSearchParams } from 'next/navigation';
import { Box, Tab, Paper, Stack, Button } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetCertificateDesignStarterQuery,
  useGetCertificateDesignTemplateQuery,
  useGetCertificateDesignTemplatesQuery,
  useChangeCertificateDesignStateMutation,
} from 'src/redux/student/records/student-certificate-design-api';

import DesignEditor from './design-editor';
import { recordsQueryUrl } from '../records-url-state';
import { certificateChoices } from '../components/certificate-flow';
import { useStudentSetupEmbedding, StudentSetupManagerHeader } from '../../setup/embedding';

type EditorTarget = { mode: 'starter' | 'view' | 'edit' | 'copy'; id?: string };

const stateActions = {
  publish: {
    title: 'Publish Certificate Template',
    label: 'Publish',
    icon: GlobalIcons.publish,
    success: 'Certificate template published.',
    description: (name: string) =>
      `Publish the draft of ${name} so staff can select it when issuing certificates?`,
  },
  default: {
    title: 'Set Default Template',
    label: 'Set as default',
    icon: GlobalIcons.tick,
    success: 'Default certificate template updated.',
    description: (name: string) => `Use ${name} when staff issue this certificate type by default?`,
  },
  archive: {
    title: 'Archive Template',
    label: 'Archive',
    icon: GlobalIcons.archive,
    success: 'Certificate template archived.',
    description: (name: string) =>
      `Archive ${name} so staff can no longer select it for new certificates?`,
  },
};

type StateAction = keyof typeof stateActions;

function TemplateEditorEntry({
  type,
  target,
  canManage,
  onClose,
}: {
  type: CertificateType;
  target: EditorTarget;
  canManage: boolean;
  onClose: () => void;
}) {
  const starter = useGetCertificateDesignStarterQuery(type, { skip: target.mode !== 'starter' });
  const detail = useGetCertificateDesignTemplateQuery(target.id ?? '', { skip: !target.id });
  const record = detail.currentData;
  const usePublished = target.mode === 'view' || target.mode === 'copy';
  const revision = usePublished
    ? (record?.published ?? record?.draft)
    : (record?.draft ?? record?.published);
  const design = target.mode === 'starter' ? starter.currentData : revision?.design;
  const query = target.mode === 'starter' ? starter : detail;

  return (
    <DesignEditor
      certificateType={type}
      initial={
        design && {
          name:
            target.mode === 'copy'
              ? `${(revision?.name ?? record?.name ?? 'Template').slice(0, 95)} copy`
              : ((usePublished ? revision?.name : undefined) ?? record?.name ?? ''),
          design,
        }
      }
      {...(target.mode === 'edit' || target.mode === 'view' ? { saved: record } : {})}
      mode={target.mode === 'view' ? 'view' : target.mode === 'edit' ? 'edit' : 'new'}
      loading={query.isFetching || query.isUninitialized}
      onRetry={query.isError ? () => query.refetch() : undefined}
      canManage={canManage && target.mode !== 'view'}
      onClose={onClose}
    />
  );
}

export default function CertificateSettings() {
  const pathname = usePathname();
  const params = useSearchParams();
  const { embedded } = useStudentSetupEmbedding();
  const [embeddedType, setEmbeddedType] = useState<CertificateType>(certificateChoices[0].type);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(
    permissions,
    studentPermissions.records.certificateTemplates
  );
  const canManage =
    canView &&
    hasGrantedPermission(permissions, studentPermissions.records.manageCertificateTemplates);
  const selectedType =
    certificateChoices.find((choice) => embedded ? choice.type === embeddedType : String(choice.type) === params.get('type')) ??
    certificateChoices[0];
  const query = useGetCertificateDesignTemplatesQuery(selectedType.type, { skip: !canView });
  const [target, setTarget] = useState<(EditorTarget & { type: CertificateType }) | null>(null);
  const [decision, setDecision] = useState<{
    action: StateAction;
    template: CertificateDesignSummary;
  } | null>(null);
  const [changeState, state] = useChangeCertificateDesignStateMutation();
  const inFlight = useRef(false);
  const rows = canView && !query.isError ? (query.currentData ?? []) : [];
  const decisionAction = decision && stateActions[decision.action];

  const { refetch } = query;
  const applyState = useCallback(async () => {
    if (!decision || !canManage || inFlight.current) return;
    inFlight.current = true;
    try {
      await changeState({
        id: decision.template.id,
        action: decision.action,
        concurrencyStamp: decision.template.concurrencyStamp,
      }).unwrap();
      setDecision(null);
      shikshaMitraToast.success({ message: stateActions[decision.action].success });
    } catch {
      shikshaMitraToast.error({
        message:
          decision.action === 'publish'
            ? 'The draft could not be published. Reopen the action or edit the draft to review the design.'
            : 'The certificate template could not be updated. Reopen the action after refreshing the list.',
      });
      setDecision(null);
      refetch();
    } finally {
      inFlight.current = false;
    }
  }, [canManage, changeState, decision, refetch]);

  const columns: IColumn[] = [
    { id: 'name', label: 'Template name', rowHeader: true, minWidth: 190, filterType: 'string' },
    {
      id: 'publishedVersion',
      label: 'Version',
      minWidth: 100,
      isFilter: false,
      render: (version, row) => {
        if (version && row.draftVersion) return `v${version} · draft v${row.draftVersion}`;
        return version || row.draftVersion ? `v${version ?? row.draftVersion}` : '—';
      },
    },
    {
      id: 'isDefault',
      label: 'Default',
      minWidth: 100,
      isFilter: false,
      render: (value) =>
        value ? (
          <Label color="success" variant="outlined">
            Default
          </Label>
        ) : (
          '—'
        ),
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 125,
      sticky: true,
      stickyPosition: 'right',
      isFilter: false,
      isSort: false,
      render: (_, row) => {
        const template = row as CertificateDesignSummary;
        return (
          <Stack direction="row" gap={0.5} flexWrap="wrap">
            {template.isArchived ? (
              <Label>Archived</Label>
            ) : (
              <>
                {template.publishedVersion && <Label color="success">Published</Label>}
                {template.draftVersion && <Label color="warning">Draft</Label>}
              </>
            )}
          </Stack>
        );
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      sticky: true,
      stickyPosition: 'right',
      align: 'right',
      minWidth: 160,
      cellSx: { px: 1 },
      headerSx: { px: 1 },
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      render: (_, row) => {
        const template = row as CertificateDesignSummary;
        const { id, name, isArchived, isDefault, draftVersion, publishedVersion } = template;
        return (
          <AdaptiveThreeDotsActions
            directActionLimit={3}
            collapseOnOverflow={false}
            placement="right-top"
            moreLabel={`More actions for ${name}`}
            moreTooltip="More actions"
            actions={[
              ...(canManage && !isArchived
                ? [
                    {
                      id: 'edit',
                      label: 'Edit template',
                      ariaLabel: `Edit ${name}`,
                      icon: GlobalIcons.edit,
                      onClick: () => setTarget({ mode: 'edit', id, type: selectedType.type }),
                    },
                  ]
                : []),
              ...(canManage && !isArchived && draftVersion
                ? [
                    {
                      id: 'publish',
                      label: 'Publish draft',
                      ariaLabel: `Publish ${name}`,
                      icon: GlobalIcons.publish,
                      onClick: () => setDecision({ action: 'publish', template }),
                    },
                  ]
                : []),
              {
                id: 'view',
                label: 'View template',
                ariaLabel: `View ${name}`,
                icon: GlobalIcons.eye,
                onClick: () => setTarget({ mode: 'view', id, type: selectedType.type }),
              },
              ...(canManage
                ? [
                    {
                      id: 'copy',
                      label: 'Copy template',
                      ariaLabel: `Copy ${name}`,
                      icon: GlobalIcons.copy,
                      onClick: () => setTarget({ mode: 'copy', id, type: selectedType.type }),
                    },
                  ]
                : []),
              ...(canManage && !isArchived && publishedVersion && !isDefault
                ? [
                    {
                      id: 'default',
                      label: 'Set as default',
                      ariaLabel: `Set ${name} as default`,
                      icon: GlobalIcons.tick,
                      onClick: () => setDecision({ action: 'default', template }),
                    },
                  ]
                : []),
              ...(canManage && !isArchived
                ? [
                    {
                      id: 'archive',
                      label: 'Archive template',
                      ariaLabel: `Archive ${name}`,
                      icon: GlobalIcons.archive,
                      onClick: () => setDecision({ action: 'archive', template }),
                    },
                  ]
                : []),
            ]}
          />
        );
      },
    },
  ];

  return (
    <Stack sx={{ height: 1, minHeight: 0, minWidth: 0, gap: 1 }}>
      <StudentSetupManagerHeader
        editorOpen={Boolean(target || decision)}
        busy={state.isLoading}
        heading="Certificate Settings"
        description="Design, preview and publish templates for student certificates."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Student Records', href: studentPaths.records.root },
          { name: 'Certificate Settings' },
        ]}
        sx={{ flexShrink: 0 }}
      />
      {canView && (
        <>
          <Stack
            component={Paper}
            variant="outlined"
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            sx={{ minWidth: 0, borderRadius: 1.5, flexShrink: 0, overflow: 'hidden' }}
          >
            <CustomTabs
              value={selectedType.type}
              onChange={embedded ? (_, value: CertificateType) => setEmbeddedType(value) : undefined}
              aria-label="Certificate types"
              density="compact"
              variant="scrollable"
              scrollButtons="auto"
              guardUnsavedChanges={false}
              sx={{ flex: { xs: '1 1 100%', sm: '1 1 0%' }, minWidth: 0 }}
            >
              {certificateChoices.map((choice) => (
                <Tab
                  key={choice.type}
                  id={`certificate-settings-tab-${choice.type}`}
                  aria-controls="certificate-settings-panel"
                  value={choice.type}
                  label={choice.label}
                  icon={<Iconify icon={choice.icon} width={20} />}
                  iconPosition="start"
                  {...(embedded
                    ? {}
                    : {
                        component: RouterLink,
                        href: recordsQueryUrl(pathname, params.toString(), {
                          type: choice.type === 1 ? undefined : choice.type,
                        }),
                        scroll: false,
                      })}
                />
              ))}
            </CustomTabs>
            {canManage && (
              <Box sx={{ ml: 'auto', p: 1 }}>
                <Button
                  size="small"
                  variant="contained"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  onClick={() => setTarget({ mode: 'starter', type: selectedType.type })}
                >
                  New template
                </Button>
              </Box>
            )}
          </Stack>
          <Box
            role="tabpanel"
            id="certificate-settings-panel"
            aria-labelledby={`certificate-settings-tab-${selectedType.type}`}
            sx={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <CustomizableTable
              key={selectedType.type}
              tableId={`certificate-settings-${selectedType.type}`}
              tableTitle={`${selectedType.label} templates`}
              columns={columns}
              data={rows}
              isSearch
              isPagination
              showExport={false}
              isShowedDense={false}
              defaultRowsPerPage={25}
              searchFieldProps={{
                placeholder: 'Search templates',
                inputProps: { 'aria-label': 'Search templates' },
              }}
              isLoading={query.isFetching && !query.currentData}
              isRefreshing={query.isFetching && Boolean(query.currentData)}
              noDataText="No templates for this certificate type."
              errorContent={
                query.isError ? (
                  <StudentFeedback
                    presentation="toast"
                    notificationKey="CERTIFICATE-TEMPLATES-LOAD"
                    severity="error"
                    toastAction={
                      <Button size="small" color="inherit" onClick={() => query.refetch()}>
                        Retry
                      </Button>
                    }
                  >
                    Certificate templates could not be loaded.
                  </StudentFeedback>
                ) : undefined
              }
              wrapperProps={{ sx: { height: 1 } }}
              tableContainerProps={{
                sx: { height: 1 },
                'aria-label': `${selectedType.label} certificate templates`,
              }}
            />
          </Box>
        </>
      )}
      {target && canView && (canManage || target.mode === 'view') && (
        <TemplateEditorEntry
          key={`${target.type}-${target.mode}-${target.id ?? ''}`}
          type={target.type}
          target={target}
          canManage={canManage}
          onClose={() => setTarget(null)}
        />
      )}
      {decision && decisionAction && canManage && (
        <ConfirmDialog
          open
          title={decisionAction.title}
          icon={
            decision.action === 'publish' ? (
              'success'
            ) : (
              <Iconify
                icon={decisionAction.icon}
                width={24}
                sx={{ color: decision.action === 'archive' ? 'error.main' : 'text.secondary' }}
              />
            )
          }
          content={decisionAction.description(decision.template.name)}
          onClose={() => {
            if (!inFlight.current) setDecision(null);
          }}
          disableCancel={state.isLoading}
          disableBackdropClick={state.isLoading}
          action={
            <Button
              size="small"
              variant="contained"
              color={decision.action === 'archive' ? 'error' : 'inherit'}
              startIcon={<Iconify icon={decisionAction.icon} />}
              loading={state.isLoading}
              onClick={applyState}
            >
              {decisionAction.label}
            </Button>
          }
        />
      )}
    </Stack>
  );
}
