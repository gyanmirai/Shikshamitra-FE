import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentNotificationCatalogueState } from 'src/redux/student/notifications/api';
import type { AcademicNotificationRuleRow } from 'src/redux/academic-notifications/response-adapters';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Alert, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useStudentNotificationRulesQuery } from 'src/redux/student/notifications/api';
import { notificationRuleRows, notificationQueuePauseMessage } from 'src/redux/academic-notifications/response-adapters';

import { studentNotificationEvent } from './notification-events';
import { NotificationRuleDialog } from './notification-rule-dialog';
import { useStudentNotificationScope } from './use-notification-scope';

import type { StudentNotificationAccess } from './use-notification-access';

const columns: IColumn[] = [
  { id: 'name', label: 'Event', minWidth: 175, rowHeader: true, isFilter: false },
  { id: 'category', label: 'Area', minWidth: 100, isFilter: false },
  { id: 'recipient', label: 'Recipient', minWidth: 130, isSort: false, isFilter: false },
  { id: 'channel', label: 'Channel', minWidth: 100, isSort: false, isFilter: false },
  { id: 'status', label: 'Rule status', minWidth: 145, isFilter: false,
    render: (value, row) => (
      <Label color={row.event.availability.isAvailable && row.state === 'enabled' ? 'success' : 'default'}>{value}</Label>
    ) },
];

export function StudentNotificationRules({ access, catalogue }: {
  access: StudentNotificationAccess;
  catalogue: StudentNotificationCatalogueState;
}) {
  const scope = useStudentNotificationScope(access.identity, catalogue.currentData?.canAccessWholeSchoolScope);
  const [scopeKey, setScopeKey] = useState('');
  const [editor, setEditor] = useState<{ contextKey: string; row: AcademicNotificationRuleRow }>();
  const selection = scope.options.find(({ value }) => value === scopeKey) ??
    scope.options.find(({ value }) => value.startsWith('medium:')) ??
    scope.options.find(({ value }) => value !== 'school') ?? scope.options[0];
  const contextKey = JSON.stringify(selection?.scope);
  const rule = access.canManage && editor && editor.contextKey === contextKey ? editor.row : undefined;
  const query = useStudentNotificationRulesQuery({
    ...access.identity, scope: selection?.scope ?? {}, skipCount: 0, maxResultCount: 20,
  }, { skip: !selection || scope.isLoading || Boolean(scope.error), refetchOnMountOrArgChange: true, refetchOnFocus: true });
  const rows = catalogue.currentData && query.currentData
    ? notificationRuleRows(catalogue.currentData, query.currentData).flatMap((row) => {
      const event = studentNotificationEvent(row.id);
      return event ? [{
        ...row, name: event.label, category: event.category, recipient: event.recipient, channel: 'In-app',
        status: row.event.availability.isAvailable ? row.status : 'Unavailable',
      }] : [];
    })
    : [];
  const loading = (!catalogue.currentData && catalogue.isFetching) || (!query.currentData && query.isFetching);
  const refreshing = !loading && (catalogue.isFetching || query.isFetching);
  const pauseMessage = notificationQueuePauseMessage(catalogue.currentData);

  const actionColumn: IColumn = {
    id: 'actions', label: 'Actions', width: 92, sticky: true, stickyPosition: 'right',
    isFilter: false, isSort: false, excludeFromExport: true,
    render: (_, row) => (
      <AdaptiveThreeDotsActions directActionLimit={2} sx={{ justifyContent: 'flex-end' }} actions={[{
        id: 'configure', label: `Configure ${row.name}`, icon: GlobalIcons.academicFieldSettings,
        disabled: refreshing || Boolean(catalogue.error || query.error),
        onClick: () => setEditor({ contextKey, row: row as AcademicNotificationRuleRow }),
      }]} />
    ),
  };

  if (scope.error) return (
    <Alert severity="error" sx={{ mx: 1 }} action={<Button size="small" onClick={scope.retry}>Retry</Button>}>
      Academic scope could not be loaded.
    </Alert>
  );
  if (!selection && !scope.isLoading && !catalogue.isFetching && !catalogue.isError) return (
    <Alert severity="info" sx={{ mx: 1 }}>Select an academic year, board, and medium you can access.</Alert>
  );

  return (
    <>
      {selection && (
        <Box sx={{ mx: 1, width: { sm: 260 } }}>
          <CustomSelect label="Rule scope" size="small" value={selection.value}
            options={scope.options.map(({ value, label }) => ({ value, label }))}
            disabled={Boolean(rule)} onChange={(value) => setScopeKey(String(value))} />
        </Box>
      )}
      {pauseMessage && <Alert severity="warning" sx={{ mx: 1 }}>{pauseMessage}</Alert>}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="student-notification-rules" tableTitle="Student notification rules"
          columns={access.canManage ? [...columns, actionColumn] : columns} data={rows}
          isLoading={scope.isLoading || loading} isRefreshing={refreshing}
          error={catalogue.error ?? query.error}
          onRetry={() => {
            if (catalogue.error) catalogue.refetch();
            if (query.error) query.refetch();
          }}
          isSearch={false} isPagination={false} showExport={false}
          noDataText="No notification rules are available for this scope."
          wrapperProps={{ sx: { height: 1, minHeight: 0 } }}
          tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
        />
      </Box>
      {rule && selection && (
        <NotificationRuleDialog row={rule} identity={access.identity} scopeLabel={selection.label}
          onClose={() => setEditor(undefined)} />
      )}
    </>
  );
}
