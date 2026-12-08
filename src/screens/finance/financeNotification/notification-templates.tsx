import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';
import type { FinanceNotificationIdentity, useFinanceNotificationCatalogueQuery } from 'src/redux/finance/notifications/api';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Alert, Stack, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import { useStudentNotificationScope } from 'src/screens/student/attendance/notification/use-notification-scope';
import { useFinanceNotificationTemplatesQuery, useAddFinanceNotificationStarterMutation } from 'src/redux/finance/notifications/api';

import { FinanceNotificationTemplateDialog } from './notification-template-dialog';
import { FinanceNotificationTemplateVersions } from './notification-template-versions';
import { FinanceNotificationTemplateConfirmation } from './notification-template-confirmation';
import { financeNotificationHref, financeNotificationUsesStaff, financeNotificationTemplateName, financeNotificationFilterFieldSx } from './notification-workspace';

import type { financeNotificationEventOptions } from './notification-workspace';

const columns: IColumn[] = [
  { id: 'templateName', label: 'Template', rowHeader: true, minWidth: 180, isFilter: false, isSort: false },
  { id: 'subject', label: 'Subject', minWidth: 175, isFilter: false, isSort: false },
  { id: 'revision', label: 'Version', minWidth: 80, isFilter: false, isSort: false },
  { id: 'status', label: 'Status', minWidth: 105, isFilter: false, isSort: false, sticky: true, stickyPosition: 'right',
    render: (value) => <Label color={value === 'Published' ? 'success' : 'default'}>{value}</Label> },
];

export function FinanceNotificationTemplates({ identity, eventKey, canManage, canRemove, catalogue, actionSlot, eventOptions }: {
  identity: FinanceNotificationIdentity; eventKey: string; canManage: boolean; canRemove: boolean;
  catalogue: ReturnType<typeof useFinanceNotificationCatalogueQuery>;
  actionSlot: HTMLElement | null;
  eventOptions: ReturnType<typeof financeNotificationEventOptions>;
}) {
  const router = useRouter();
  const selected = eventKey || eventOptions[0]?.value || '';
  const schoolScope = catalogue.currentData?.canAccessWholeSchoolScope;
  const events: readonly AcademicNotificationEvent[] = catalogue.currentData?.events ?? [];
  const variableKeys = events.find(({ definition }) => definition.eventKey === selected)
    ?.definition.variables.map(({ key }) => key) ?? [];
  const scopes = useStudentNotificationScope(identity, schoolScope);
  const [scope, setScope] = useState('');
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<AcademicNotificationTemplate | 'new'>();
  const [versions, setVersions] = useState<AcademicNotificationTemplate>();
  const [command, setCommand] = useState<{ row: AcademicNotificationTemplate; action: 'publish' | 'delete' }>();
  const [error, setError] = useState('');
  const [starter, adding] = useAddFinanceNotificationStarterMutation();
  const busy = adding.isLoading;
  const scopeOptions = [
    ...(schoolScope ? [{ label: 'Whole school', value: 'school' }] : []),
    ...scopes.mediums,
  ];
  const selectedScope = scopeOptions.find(({ value }) => value === scope) ?? scopeOptions[0];
  const mediumId = selectedScope?.value === 'school' ? undefined : selectedScope?.value;
  const scopeError = catalogue.error ?? scopes.error;
  const scopeLoading = catalogue.isLoading || scopes.isLoading;
  const canWriteScope = (id?: string | null) => id
    ? scopes.mediums.some((item) => item.value === id && item.canManage)
    : schoolScope === true;
  const manageable = Boolean(selected && selectedScope && !scopeError && canManage && canWriteScope(mediumId));
  const list = useFinanceNotificationTemplatesQuery({ ...identity, eventKey: selected, academicMediumId: mediumId, skipCount: page * 20 },
    { skip: !selected || !selectedScope || Boolean(scopeError) });

  async function addStarter() {
    setError('');
    try {
      const count = await starter({ ...identity, eventKey: selected }).unwrap();
      shikshaMitraToast.success({ message: count ? 'Starter draft added.' : 'A starter draft already exists.' });
    } catch (failure) {
      setError(parseApiProblemDetail(failure).detail);
    }
  }

  const actions: IColumn = {
    id: 'actions', label: 'Actions', width: 122, isSort: false, isFilter: false, sticky: true, stickyPosition: 'right',
    render: (_, data) => {
      const row = data.template as AcademicNotificationTemplate;
      const canWrite = canWriteScope(row.academicMediumId);
      const canEdit = canWrite && canManage && !row.isRetired;
      const items: AdaptiveThreeDotsAction[] = [];
      if (canEdit) items.push({
        id: 'edit', label: row.isPublished ? 'New draft' : 'Edit draft',
        icon: row.isPublished ? GlobalIcons.draftIcon : GlobalIcons.edit, disabled: busy, onClick: () => setEditor(row),
      });
      items.push({ id: 'versions', label: 'Versions', icon: GlobalIcons.history, onClick: () => setVersions(row) });
      if (canEdit && !row.isPublished) items.push({
        id: 'publish', label: 'Publish', icon: GlobalIcons.publish, disabled: busy,
        onClick: () => setCommand({ row, action: 'publish' }),
      });
      if (canWrite && canRemove && !row.isPublished) items.push({
        id: 'delete', label: 'Delete draft', icon: GlobalIcons.delete, color: 'error.main', disabled: busy,
        onClick: () => setCommand({ row, action: 'delete' }),
      });
      return <AdaptiveThreeDotsActions actions={items} directActionLimit={2} collapseOnOverflow={false}
        moreLabel={`More actions for ${data.templateName}`} />;
    },
  };
  const rows = (list.currentData?.items ?? []).map((row) => ({
    ...row, id: row.templateId, templateName: financeNotificationTemplateName(row.templateName, row.eventKey || selected),
    status: row.isPublished ? 'Published' : 'Draft', template: row,
  }));
  const published = rows.filter((row) => row.isPublished).length;
  const statusCounts = [['Published', published], ['Draft', rows.length - published]] as const;

  return (
    <>
      {selectedScope && selected && (
        <FinanceInsights
          inHeader
          title="Notification Template Insights"
          description="Template status for the current page, event, and scope."
          counts={[[ 'Matching templates', list.currentData?.totalCount ], ...statusCounts]}
          comparison={{ title: 'Templates by Status on This Page', counts: statusCounts }}
          loading={scopeLoading || (list.isFetching && !list.currentData)}
          error={Boolean(scopeError ?? list.error)}
        />
      )}
      {manageable && actionSlot && createPortal(
        <Stack direction="row" useFlexGap spacing={1} sx={{ p: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {!mediumId && <Button size="small" variant="outlined" color="inherit" loading={adding.isLoading} disabled={busy}
            startIcon={<Iconify icon={GlobalIcons.draftIcon} />} onClick={() => addStarter()}>Add starter draft</Button>}
          <Button size="small" variant="contained" disabled={busy} startIcon={<Iconify icon={GlobalIcons.addIcon} />}
            onClick={() => setEditor('new')}>New template</Button>
        </Stack>, actionSlot)}
      {error && <Alert severity="error">{error}</Alert>}
      <FinanceListFilterRow aria-label="Template filters" sx={{ mb: 0 }}>
        <CustomSelect label="Event" size="small" fullWidth value={selected}
          formControlProps={{ sx: financeNotificationFilterFieldSx }}
          options={eventOptions} disabled={!selected}
          onChange={(value) => { setPage(0); router.replace(financeNotificationHref('templates', String(value))); }} />
        <CustomSelect label="Template scope" size="small" fullWidth value={selectedScope?.value ?? ''}
          formControlProps={{ sx: financeNotificationFilterFieldSx }}
          options={scopeOptions.map(({ label, value }) => ({ label, value }))} isLoading={scopeLoading}
          disabled={!selectedScope || Boolean(scopeError)} onChange={(value) => { setPage(0); setScope(String(value)); }} />
      </FinanceListFilterRow>
      <CustomizableTable tableId="finance-notification-templates" tableTitle="Finance notification templates"
        columns={[...columns, actions]} data={rows} isLoading={scopeLoading || (list.isFetching && !list.currentData)}
        isRefreshing={list.isFetching && Boolean(list.currentData)} error={scopeError ?? list.error}
        onRetry={() => { if (scopeError) { scopes.retry(); if (catalogue.error) catalogue.refetch(); } else if (list.error) list.refetch(); }}
        isSearch={false} showExport={false} serverSidePagination page={page} rowsPerPage={20} rowsPerPageOptions={[20]}
        isPagination={Boolean(list.data?.totalCount)}
        totalCount={list.data?.totalCount ?? 0} paginationDisabled={list.isFetching}
        onServerPagination={(next) => setPage(next - 1)}
        noDataText={selectedScope ? 'No templates are available for this event and scope.' : 'You do not have access to a template scope.'}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, overflow: 'hidden' } }} tableContainerProps={{ sx: { height: 1 } }} />
      {editor && <FinanceNotificationTemplateDialog identity={identity} eventKey={selected} mediumId={mediumId}
        variableKeys={variableKeys} staffEvent={financeNotificationUsesStaff(events, selected)}
        template={editor === 'new' ? undefined : editor} onClose={() => setEditor(undefined)} />}
      {versions && <FinanceNotificationTemplateVersions identity={identity} template={versions} onClose={() => setVersions(undefined)} />}
      {command && <FinanceNotificationTemplateConfirmation identity={identity} template={command.row}
        action={command.action} onClose={() => setCommand(undefined)} />}
    </>
  );
}
