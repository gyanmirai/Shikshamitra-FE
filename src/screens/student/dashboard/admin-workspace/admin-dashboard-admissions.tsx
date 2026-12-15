import type { GrantedPermission } from 'src/utils/permissions';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { fNumber } from 'src/utils/format-number';
import CustomSelect from 'src/components/custom-select';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';

import { AdminDashboardPanel } from './admin-dashboard-panel';

import type { StudentSectionQuery } from '../hooks/use-student-dashboard-sections';

const columns: IColumn[] = [
  { id: 'label', label: 'Stage name', isSort: false, isFilter: false },
  {
    id: 'value',
    label: 'Students',
    align: 'right',
    headerAlign: 'right',
    isSort: false,
    isFilter: false,
    render: (value) => (
      <Typography variant="subtitle2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {fNumber(value)}
      </Typography>
    ),
  },
];

export function AdminDashboardAdmissions({
  query,
  permissions,
}: {
  query: StudentSectionQuery;
  permissions: GrantedPermission[];
}) {
  const [workflowId, setWorkflowId] = useState('');
  const data = query.isError ? undefined : query.currentData;
  const canViewStages = data?.metrics.some(
    (metric) => metric.id === 'pipeline' && hasGrantedPermission(permissions, metric.permission)
  );
  const workflows = canViewStages ? data?.admissionWorkflows : undefined;
  const selected = workflows?.find((workflow) => workflow.id === workflowId) ?? workflows?.[0];
  const stagesByName = new Map<string, { id: string; label: string; value: number }>();
  selected?.stages.forEach(({ id, label, value }) => {
    const name = label.trim().replace(/\s+/g, ' ');
    const key = name.toLowerCase();
    const existing = stagesByName.get(key);
    stagesByName.set(key, {
      id: existing?.id ?? id,
      label: existing?.label ?? name,
      value: (existing?.value ?? 0) + value,
    });
  });

  return (
    <AdminDashboardPanel
      title="Admission Stages"
      icon="mdi:layers-outline"
      description="Stages from Admission Settings and the number of students currently at each stage in the selected academic scope."
      query={query}
      actionFullWidthOnMobile
      action={
        selected &&
        workflows &&
        workflows.length > 1 && (
          <Box sx={{ width: { xs: '100%', sm: 220 }, maxWidth: '100%' }}>
            <CustomSelect
              label="Workflow"
              name="workflow"
              value={selected.id}
              multiple={false}
              options={workflows.map(({ id, name, version }) => ({
                id,
                name: workflows.some((workflow) => workflow.name === name && workflow.id !== id)
                  ? `${name} (v${version})`
                  : name,
              }))}
              labelKey="name"
              valueKey="id"
              onChange={(value) => setWorkflowId(String(value))}
            />
          </Box>
        )
      }
    >
      {workflows ? (
        <CustomizableTable
          variant="embedded"
          tableId="student-dashboard-admission-stages"
          tableTitle="Admission stages"
          columns={columns}
          data={Array.from(stagesByName.values())}
          getRowKey={(row) => row.id}
          isShowedDense={false}
          isSearch={false}
          isFilter={false}
          isPagination={false}
          showToolbar={false}
          showCheckbox={false}
          noDataText="No admission stages found for this scope."
          wrapperProps={{ sx: { boxShadow: 'none', maxHeight: 288 } }}
        />
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
          Admission stages are unavailable.
        </Typography>
      )}
    </AdminDashboardPanel>
  );
}
