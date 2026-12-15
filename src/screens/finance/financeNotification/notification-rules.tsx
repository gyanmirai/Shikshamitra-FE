import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AcademicNotificationRuleListItem } from 'src/redux/academic-notifications/types';
import type { FinanceNotificationIdentity, useFinanceNotificationCatalogueQuery } from 'src/redux/finance/notifications/api';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useFinanceNotificationRulesQuery } from 'src/redux/finance/notifications/api';
import FinanceListFilterRow from 'src/screens/finance/components/FinanceListFilterRow';
import { useStudentNotificationScope } from 'src/screens/student/attendance/notification/use-notification-scope';

import { FinanceNotificationRuleDialog } from './notification-rule-dialog';
import { notificationColumnFilter, notificationColumnFilterValue } from './notification-column-filters';
import { financeNotificationHref, financeNotificationUsesStaff, financeNotificationEventLabel, financeNotificationFilterFieldSx } from './notification-workspace';

import type { financeNotificationEventOptions } from './notification-workspace';

const columns: IColumn[] = [
  { id: 'name', label: 'Event', minWidth: 190, rowHeader: true, isFilter: true, filterType: 'enum',
    filterValue: (_, row) => row.id },
  { id: 'recipient', label: 'Recipient', minWidth: 140, isFilter: false, isSort: false },
  { id: 'channel', label: 'Channel', minWidth: 100, isFilter: false, isSort: false },
  { id: 'status', label: 'Rule status', minWidth: 155, isFilter: true, sticky: true, stickyPosition: 'right',
    filterType: 'enum', enumOptions: ['Unconfigured', 'Enabled', 'Disabled'].map((value) => ({ label: value, value })),
    filterValue: (_, row) => row.ruleState,
    render: (value, row) => <Label color={row.rule.effectiveRule?.enabled ? 'success' : 'default'}>{value}</Label> },
];

export function FinanceNotificationRules({ identity, catalogue, canManage, eventKey, eventOptions }: {
  identity: FinanceNotificationIdentity;
  catalogue: ReturnType<typeof useFinanceNotificationCatalogueQuery>;
  canManage: boolean;
  eventKey: string;
  eventOptions: ReturnType<typeof financeNotificationEventOptions>;
}) {
  const router = useRouter();
  const scope = useStudentNotificationScope(identity, catalogue.currentData?.canAccessWholeSchoolScope);
  const [scopeKey, setScopeKey] = useState('');
  const [status, setStatus] = useState('');
  const [editor, setEditor] = useState<AcademicNotificationRuleListItem>();
  const selected = scope.options.find(({ value }) => value === scopeKey) ?? scope.options[0];
  const rules = useFinanceNotificationRulesQuery({ ...identity, scope: selected?.scope ?? {} }, {
    skip: !selected || Boolean(scope.error), refetchOnMountOrArgChange: true, refetchOnFocus: true,
  });
  const items = rules.currentData?.items ?? [];
  const rows = items.map((rule) => {
    const ruleState = rule.effectiveRule ? (rule.effectiveRule.enabled ? 'Enabled' : 'Disabled') : 'Unconfigured';
    return {
      id: rule.eventKey, name: financeNotificationEventLabel(rule.eventKey),
      recipient: financeNotificationUsesStaff(catalogue.currentData?.events, rule.eventKey) ? 'Selected staff' : 'Primary guardian',
      channel: 'In-app',
      ruleState, status: `${ruleState}${rule.isInherited ? ' · Inherited' : ''}`, rule,
    };
  });
  const actions: IColumn = {
    id: 'actions', label: 'Actions', isSort: false, isFilter: false, width: 92, sticky: true, stickyPosition: 'right',
    render: (_, row) => <AdaptiveThreeDotsActions actions={[{
      id: 'configure', label: `Configure ${row.name}`, icon: GlobalIcons.academicFieldSettings,
      disabled: rules.isFetching || Boolean(rules.error),
      onClick: () => setEditor(row.rule),
    }]} directActionLimit={2} collapseOnOverflow={false} />,
  };

  return (
    <>
      <FinanceListFilterRow aria-label="Rule filters" sx={{ mb: 0 }}>
        <CustomSelect label="Rule scope" size="small" fullWidth value={selected?.value ?? ''}
          formControlProps={{ sx: financeNotificationFilterFieldSx }}
          options={scope.options.map(({ value, label }) => ({ value, label }))}
          isLoading={scope.isLoading || catalogue.isLoading} disabled={!selected || Boolean(scope.error || editor)}
          onChange={(value) => setScopeKey(String(value))} />
        <CustomSelect label="Event" size="small" fullWidth value={eventKey || 'all'} disabled={Boolean(editor)}
          formControlProps={{ sx: financeNotificationFilterFieldSx }}
          options={[{ value: 'all', label: 'All events' }, ...eventOptions]}
          onChange={(value) => router.replace(financeNotificationHref('rules', value === 'all' ? '' : String(value)))} />
      </FinanceListFilterRow>
      <CustomizableTable tableId="finance-notification-rules" tableTitle="Finance notification rules"
        columns={[...columns.map((column) => column.id === 'name' ? { ...column, enumOptions: eventOptions } : column),
          ...(canManage ? [actions] : [])]} data={rows}
        isLoading={scope.isLoading || (rules.isFetching && !rules.currentData) || catalogue.isLoading}
        isRefreshing={rules.isFetching && Boolean(rules.currentData)} error={scope.error ?? rules.error ?? catalogue.error}
        onRetry={() => { if (scope.error) scope.retry(); if (rules.error && selected && !scope.error) rules.refetch(); if (catalogue.error) catalogue.refetch(); }}
        isSearch={false} isPagination={false} showExport={false}
        filters={[
          ...notificationColumnFilter('name', 'Event', eventKey, financeNotificationEventLabel(eventKey)),
          ...notificationColumnFilter('status', 'Rule status', status),
        ]}
        onFiltersChange={(filters) => {
          const nextEvent = notificationColumnFilterValue(filters, 'name');
          setStatus(notificationColumnFilterValue(filters, 'status'));
          if (nextEvent !== eventKey) router.replace(financeNotificationHref('rules', nextEvent));
        }}
        noDataText={selected ? 'No rules are available for this scope.' : 'You do not have access to a rule scope.'}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }} />
      {editor && selected && <FinanceNotificationRuleDialog identity={identity}
        rule={editor} scopeLabel={selected.label} staffEvent={financeNotificationUsesStaff(catalogue.currentData?.events, editor.eventKey)}
        onClose={() => setEditor(undefined)} />}
    </>
  );
}
