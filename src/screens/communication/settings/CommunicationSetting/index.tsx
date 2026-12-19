'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type {
  CommunicationSetting,
  CommunicationSettingKind,
  CommunicationSettingInput,
  CommunicationSettingStatus,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { useSelector } from 'react-redux';
import { View403 } from 'src/sections/error';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button, Switch } from '@mui/material';
import { useState, useEffect, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { SplashScreen } from 'src/components/loading-screen';
import CustomTooltip from 'src/components/custom-tooltip';
import CustomizableTable from 'src/components/customizabaleTable';
import { SetupGuideManagerHeader } from 'src/components/setup-flow/setup-guide-manager-header';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { DefaultIndicator } from 'src/screens/finance/components/DefaultIndicator';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';
import {
  communicationPaths,
  communicationPermissions,
  communicationSettingsVisibility,
} from 'src/constants/comminication-menu';
import {
  useGetCommunicationSettingListQuery,
  useCreateCommunicationSettingMutation,
  useUpdateCommunicationSettingMutation,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { CommunicationSettingForm } from './CommunicationSettingForm';
import { actionLabels, CommunicationSettingDecision } from './CommunicationSettingDecision';

import type { Decision } from './CommunicationSettingDecision';

const settings = {
  'announcement-types': {
    title: 'Announcement Type',
    description: 'Classify announcements using your school’s announcement types.',
    permission: communicationPermissions.settings.announcementType,
  },
  'event-types': {
    title: 'Event Type',
    description: 'Classify events using your school’s event types.',
    permission: communicationPermissions.settings.eventType,
  },
  'meeting-types': {
    title: 'Meeting Type',
    description: 'Manage the meeting types available when scheduling a meeting.',
    permission: communicationPermissions.settings.meetingType,
  },
};

export default function CommunicationSettingPage({ kind }: { kind: CommunicationSettingKind }) {
  const { permissions, loading, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );
  const { permission, title, description } = settings[kind];
  if (loading || !permissionsInitialized) return <SplashScreen />;

  if (
    ![...communicationSettingsVisibility, `${permission}.View`].every((name) =>
      hasGrantedPermission(permissions, name)
    )
  ) {
    return <View403 />;
  }

  return (
    <CommunicationSettingWorkspace
      kind={kind}
      title={title}
      description={description}
      canAdd={hasGrantedPermission(permissions, `${permission}.Add`)}
      canDelete={hasGrantedPermission(permissions, `${permission}.Delete`)}
    />
  );
}

interface WorkspaceProps {
  kind: CommunicationSettingKind;
  title: string;
  description: string;
  canAdd: boolean;
  canDelete: boolean;
}

const statusOptions: { label: string; value: Exclude<CommunicationSettingStatus, 'all'> }[] = [
  { label: 'Active', value: 'active' },
  { label: 'Archived', value: 'archived' },
];

function CommunicationSettingWorkspace({
  kind,
  title,
  description,
  canAdd,
  canDelete,
}: WorkspaceProps) {
  const [criteria, setCriteria] = useState({
    status: 'all' as CommunicationSettingStatus,
    search: '',
    page: 1,
    pageSize: 10,
  });
  const [editor, setEditor] = useState<CommunicationSetting | 'new' | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const list = useGetCommunicationSettingListQuery(
    {
      kind,
      search: criteria.search,
      status: criteria.status,
      skipCount: (criteria.page - 1) * criteria.pageSize,
      maxResultCount: criteria.pageSize,
    },
    { refetchOnMountOrArgChange: true }
  );
  const [create] = useCreateCommunicationSettingMutation();
  const [update] = useUpdateCommunicationSettingMutation();
  const { refetch } = list;
  const statusOption = statusOptions.find((option) => option.value === criteria.status);
  const filters: IParams['filters'] = statusOption
    ? [
        {
          column: 'isActive',
          type: 'equals',
          value: statusOption.value,
          valueType: 'enum',
          label: 'Status',
          displayValue: statusOption.label,
        },
      ]
    : [];

  useEffect(() => {
    if (!list.currentData) return;
    const lastPage = Math.max(1, Math.ceil(list.currentData.totalCount / criteria.pageSize));
    if (lastPage < criteria.page) {
      setCriteria((current) => ({ ...current, page: lastPage }));
    }
  }, [criteria.page, criteria.pageSize, list.currentData]);

  const addButton = () => (
    <Button
      size="small"
      variant="contained"
      aria-label={`Add ${title}`}
      startIcon={<Iconify icon={GlobalIcons.addIcon} />}
      onClick={() => setEditor('new')}
    >
      {title}
    </Button>
  );

  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Name',
      rowHeader: true,
      isFilter: false,
      minWidth: 160,
      render: (name, rawRow) => {
        const row = rawRow as CommunicationSetting;
        return (
          <Stack direction="row" spacing={1} alignItems="center">
            <TableOverflowText>{name}</TableOverflowText>
            {row.isActive && row.isDefault && (
              <DefaultIndicator label={`Default ${title.toLowerCase()}`} />
            )}
          </Stack>
        );
      },
    },
    {
      id: 'description',
      label: 'Description',
      minWidth: 180,
      isFilter: false,
      render: (value) => <TableOverflowText lines={2}>{value || '—'}</TableOverflowText>,
    },
  ];
  columns.push({
    id: 'isActive',
    label: 'Status',
    width: 155,
    sticky: true,
    stickyPosition: 'right',
    isFilter: true,
    filterType: 'enum',
    enumOptions: statusOptions,
    render: (_value, rawRow) => {
      const row = rawRow as CommunicationSetting;
      const action = row.isActive ? 'archive' : 'restore';

      return (
        <Stack direction="row" spacing={1} alignItems="center">
          <Label variant="soft" color={row.isActive ? 'success' : 'default'}>
            {row.isActive ? 'Active' : 'Archived'}
          </Label>
          <CustomTooltip title={actionLabels[action]} arrow>
            <Box component="span" sx={{ display: 'inline-flex' }}>
              <Switch
                size="small"
                checked={row.isActive}
                disabled={!canAdd}
                slotProps={{ input: { 'aria-label': `${actionLabels[action]} ${row.name}` } }}
                onChange={() => setDecision({ action, row })}
              />
            </Box>
          </CustomTooltip>
        </Stack>
      );
    },
  });

  if (canAdd || canDelete)
    columns.push({
      id: 'actions',
      label: 'Actions',
      width: 140,
      isFilter: false,
      isSort: false,
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_value, rawRow) => {
        const row = rawRow as CommunicationSetting;
        const actions: AdaptiveThreeDotsAction[] = [];
        if (canAdd) {
          actions.push({
            id: 'edit',
            label: 'Edit',
            ariaLabel: `Edit ${row.name}`,
            icon: GlobalIcons.edit,
            onClick: () => setEditor(row),
          });
        }
        if (canDelete)
          actions.push({
            id: 'delete',
            label: actionLabels.delete,
            ariaLabel: `Delete ${row.name}`,
            icon: GlobalIcons.delete,
            color: 'error.main',
            disabled: !row.canDelete,
            tooltip: row.canDelete
              ? undefined
              : row.deleteBlockedReason || 'This entry has been used and can only be archived.',
            onClick: () => setDecision({ action: 'delete', row }),
          });
        if (canAdd) {
          actions.push({
            id: 'set-default',
            label: actionLabels.default,
            ariaLabel: `Set ${row.name} as default`,
            icon: 'mdi:star-outline',
            disabled: !row.isActive || row.isDefault,
            tooltip: row.isDefault
              ? 'This is the current default.'
              : !row.isActive
                ? 'Restore this type before setting it as the default.'
                : undefined,
            onClick: () => setDecision({ action: 'default', row }),
          });
        }
        return <AdaptiveThreeDotsActions actions={actions} moreLabel={`Actions for ${row.name}`} />;
      },
    });

  const save = useCallback(
    async (data: CommunicationSettingInput) => {
      if (!editor || !canAdd) return;
      if (editor === 'new') await create({ kind, data }).unwrap();
      else await update({ kind, id: editor.id, data }).unwrap();
      shikshaMitraToast.success({ message: `${title} saved successfully.` });
      setEditor(null);
      refetch();
    },
    [canAdd, create, editor, kind, refetch, title, update]
  );

  return (
    <Box sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '1px' }}>
      <SetupGuideManagerHeader
        editorOpen={Boolean(editor || decision)}
        heading={title}
        description={description}
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Settings' },
          { name: title },
        ]}
        action={canAdd && addButton()}
        sx={{ px: 1 }}
      />
      <CustomizableTable
        tableId={`communication-settings-${kind}`}
        tableTitle={title}
        columns={columns}
        data={list.currentData?.items ?? []}
        rowsPerPage={criteria.pageSize}
        rowsPerPageOptions={[10, 25, 50]}
        page={criteria.page - 1}
        totalCount={list.currentData?.totalCount}
        searchTerm={criteria.search}
        serverSidePagination
        serverSideSearch
        serverSideFilter
        filters={filters}
        isPagination
        isSearch
        showExport={false}
        isLoading={list.isLoading || (!list.currentData && list.isFetching)}
        isRefreshing={Boolean(list.currentData && list.isFetching)}
        error={list.isError ? list.error : undefined}
        onRetry={list.refetch}
        onServerSearch={(search) => setCriteria((previous) => ({ ...previous, search, page: 1 }))}
        onServerPagination={(page, pageSize) =>
          setCriteria((previous) => ({ ...previous, page, pageSize }))
        }
        onServerFilter={(next) => {
          const value = next.at(-1)?.value;
          const status = statusOptions.find((option) => option.value === value)?.value ?? 'all';
          setCriteria((previous) => ({ ...previous, status, page: 1 }));
        }}
        onClearCriteria={() =>
          setCriteria((previous) => ({ ...previous, search: '', status: 'all', page: 1 }))
        }
      />
      {canAdd && editor && (
        <CommunicationSettingForm
          key={editor === 'new' ? 'new' : editor.id}
          title={title}
          row={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}
      {decision && (decision.action === 'delete' ? canDelete : canAdd) && (
        <CommunicationSettingDecision
          kind={kind}
          decision={decision}
          title={title}
          canChooseReplacement={canAdd}
          onClose={() => setDecision(null)}
          onSuccess={() => {
            setDecision(null);
            setEditor(null);
            refetch();
          }}
          onFailure={() => list.refetch()}
        />
      )}
    </Box>
  );
}
