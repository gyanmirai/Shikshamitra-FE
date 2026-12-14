import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentNotificationCatalogueState } from 'src/redux/student/notifications/api';
import type { AcademicNotificationRuleRow } from 'src/redux/academic-notifications/response-adapters';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Alert, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { useRouter, useSearchParams } from 'next/navigation';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useStudentNotificationRulesQuery } from 'src/redux/student/notifications/api';
import { notificationRuleRows } from 'src/redux/academic-notifications/response-adapters';

import { NotificationRuleDialog } from './notification-rule-dialog';
import { useStudentNotificationScope } from './use-notification-scope';
import { notificationFilterFieldSx, StudentNotificationFilters } from './notification-filters';
import { absenceUpdatedEvent, absenceRecordedEvent, studentNotificationHref, studentNotificationEvent, studentNotificationEventLabel } from './notification-events';

import type { StudentNotificationAccess } from './use-notification-access';

const columns: IColumn[] = [
  { id: 'name', label: 'Event', minWidth: 175, rowHeader: true, isFilter: false },
  { id: 'category', label: 'Area', minWidth: 100, isFilter: false },
  { id: 'recipient', label: 'Recipient', minWidth: 130, isSort: false, isFilter: false },
  { id: 'channel', label: 'Channel', minWidth: 100, isSort: false, isFilter: false },
  { id: 'status', label: 'Rule status', minWidth: 145, isFilter: false,
    render: (value, row) => (
      <Label color={row.status === 'Unavailable' ? 'warning' : row.state === 'enabled' ? 'success' : 'default'}>{value}</Label>
    ) },
];

export function StudentNotificationRules({ access, catalogue }: {
  access: StudentNotificationAccess;
  catalogue: StudentNotificationCatalogueState;
}) {
  const scope = useStudentNotificationScope(access.identity, catalogue.currentData?.canAccessWholeSchoolScope);
  const params = useSearchParams();
  const router = useRouter();
  const scopeKey = params.get('ruleScope');
  const eventKey = studentNotificationEvent(params.get('ruleEvent'))?.key;
  const [editor, setEditor] = useState<{ contextKey: string; row: AcademicNotificationRuleRow }>();
  const selection = scope.options.find(({ value }) => value === scopeKey) ??
    scope.options.find(({ value }) => value.startsWith('medium:')) ??
    scope.options.find(({ value }) => value !== 'school') ?? scope.options[0];
  const contextKey = JSON.stringify(selection?.scope);
  const rule = access.canManage && editor && editor.contextKey === contextKey ? editor.row : undefined;
  const query = useStudentNotificationRulesQuery({
    ...access.identity, scope: selection?.scope ?? {}, eventKey, skipCount: 0, maxResultCount: 20,
  }, { skip: !selection || scope.isLoading || Boolean(scope.error), refetchOnMountOrArgChange: true, refetchOnFocus: true });
  const correction = useStudentNotificationRulesQuery({
    ...access.identity, scope: rule?.item.requestedScope ?? {}, eventKey: absenceUpdatedEvent, skipCount: 0, maxResultCount: 1,
  }, { skip: rule?.id !== absenceRecordedEvent, refetchOnMountOrArgChange: true, refetchOnFocus: true });
  const correctionRule = catalogue.currentData && correction.currentData
    ? notificationRuleRows(catalogue.currentData, correction.currentData).find(({ id }) => id === absenceUpdatedEvent)
    : undefined;
  const rows = catalogue.currentData && query.currentData
    ? notificationRuleRows(catalogue.currentData, query.currentData).flatMap((row) => {
      if (eventKey && row.id !== eventKey) return [];
      const event = studentNotificationEvent(row.id);
      return event ? [{
        ...row, name: event.label, category: event.category, recipient: event.recipient, channel: 'In-app',
        status: row.event.availability.isAvailable ? row.status : 'Unavailable',
      }] : [];
    })
    : [];
  const loading = (!catalogue.currentData && catalogue.isFetching) || (!query.currentData && query.isFetching);
  const refreshing = !loading && (catalogue.isFetching || query.isFetching);
  const events = (catalogue.currentData?.events ?? []).flatMap(({ definition }) => {
    const event = studentNotificationEvent(definition.eventKey);
    return event ? [{ value: event.key, label: event.label }] : [];
  });
  function changeFilter(key: 'ruleScope' | 'ruleEvent', value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('view');
    router.push(studentNotificationHref('rules', Object.fromEntries(next)), { scroll: false });
  }

  const actionColumn: IColumn = {
    id: 'actions', label: 'Actions', width: 92, sticky: true, stickyPosition: 'right',
    isFilter: false, isSort: false, excludeFromExport: true,
    render: (_, row) => (
      <AdaptiveThreeDotsActions directActionLimit={3} sx={{ justifyContent: 'flex-end' }} actions={[{
        id: 'configure', label: `Configure ${row.name}`, icon: GlobalIcons.academicFieldSettings,
        disabled: refreshing || Boolean(catalogue.error || query.error),
        onClick: () => setEditor({ contextKey, row: row as AcademicNotificationRuleRow }),
      }]} />
    ),
  };

  if (scope.error) return (
    <Alert severity="error" sx={{ mx: 1 }} action={<Button size="small" variant="outlined" color="inherit" onClick={scope.retry}>Retry</Button>}>
      Academic scope could not be loaded.
    </Alert>
  );
  if (!selection && !scope.isLoading && !catalogue.isFetching && !catalogue.isError) return (
    <Alert severity="info" sx={{ mx: 1 }}>Select an academic year, board, and medium you can access.</Alert>
  );

  return (
    <>
      <StudentNotificationFilters label="Rule filters">
        <Box sx={notificationFilterFieldSx}>
          <CustomSelect label="Rule scope" size="small" fullWidth value={selection?.value ?? ''}
            options={scope.options.map(({ value, label }) => ({ value, label }))}
            MenuProps={{
              anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
              transformOrigin: { vertical: 'top', horizontal: 'left' },
              PaperProps: {
                sx: {
                  maxWidth: { xs: 'calc(100vw - 32px)', sm: 248 },
                  '& .MuiMenu-list': {
                    scrollbarWidth: 'auto',
                    scrollbarColor: 'auto',
                    '& .MuiMenuItem-root': { whiteSpace: 'normal' },
                    '& .MuiListItemText-root': { minWidth: 0, overflowWrap: 'anywhere' },
                  },
                },
              },
            }}
            isLoading={scope.isLoading} disabled={!selection || Boolean(rule)}
            onChange={(value) => changeFilter('ruleScope', String(value))} />
        </Box>
        <Box sx={notificationFilterFieldSx}>
          <CustomSelect label="Notification event" size="small" fullWidth value={eventKey ?? 'all'}
            options={[{ value: 'all', label: 'All events' }, ...events]}
            isLoading={!catalogue.currentData && catalogue.isFetching} disabled={!events.length || Boolean(rule)}
            onChange={(value) => changeFilter('ruleEvent', value === 'all' ? '' : String(value))} />
        </Box>
      </StudentNotificationFilters>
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
          externalFiltersActive={Boolean(eventKey)}
          onClearCriteria={() => changeFilter('ruleEvent', '')}
          wrapperProps={{ sx: { height: 1, minHeight: 0 } }}
          tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
        />
      </Box>
      {rule && selection && (
        <NotificationRuleDialog key={rule.id} row={rule} identity={access.identity} scopeLabel={selection.label}
          correction={rule.id === absenceRecordedEvent ? {
            checking: correction.isFetching || correction.isUninitialized,
            rule: correction.isError ? undefined : correctionRule,
            retry: correction.refetch,
            configure: (nextRule) => setEditor({ contextKey, row: { ...nextRule, name: studentNotificationEventLabel(nextRule.id) } }),
          } : undefined}
          onClose={() => setEditor(undefined)} />
      )}
    </>
  );
}
