import { useMemo } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { RuleConjunction } from 'src/enums/rule-conjunction';
import { skipToken } from '@reduxjs/toolkit/query';
import { Iconify } from 'src/components/iconify';
import { DetailSection } from 'src/components/detail-view';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';
import {
  useGetStudentRuleFieldsQuery,
  useGetEmployeeRuleFieldsQuery,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';
import {
  Alert,
  Stack,
  Table,
  Button,
  Skeleton,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  TableContainer,
} from '@mui/material';

import { IN_OPERATOR, getRuleOperator } from './AdditionalFilters';
import { transformApiToTree } from './TransformApiToTree';
import { flattenTree, extractAllRuleIds, pruneTreeBySelectedIds } from './academicTreeUtils';

import type { IGroup, IFilter, IRuleBased, TreeNodeData } from './type';

type RuleField = {
  fieldValue: number;
  name: string;
  operators: { value: number; name: string }[];
  options: { value: string; intValue?: number; label: string }[] | null;
};

type Condition = {
  id: string;
  conjunction: string;
  field?: string;
  operator: string;
  operatorLabel?: string;
  value: string;
};
type Conditions = { students: Condition[]; employees: Condition[] };

const compactTableSx = {
  '& .MuiTableCell-root': { px: 1.25, py: 0.75, verticalAlign: 'top', overflowWrap: 'anywhere' },
  '& .MuiTableCell-head': { color: 'text.secondary', bgcolor: 'background.neutral' },
  '& .MuiTableBody-root th': { fontWeight: 600 },
} as const;

function describeRules(rules: IFilter[] | undefined, fields: RuleField[] | undefined): Condition[] {
  return (rules ?? []).map((rule, index) => {
    const id = rule.id || String(index);
    const conjunction = index === 0 ? '—' : rule.conjunction === RuleConjunction.Or ? 'Or' : 'And';
    const field = fields?.find((item) => item.fieldValue === rule.field);
    const operator = field?.operators.find((item) => item.value === rule.operator);
    if (!field || !operator) return { id, conjunction, operator: '—', value: '—' };
    const values = rule.operator === IN_OPERATOR ? rule.value.split(',') : [rule.value];
    const formattedValues = values.map((item) => {
      const key = item.trim();
      return (
        field.options?.find((option) => option.value === key || option.intValue === Number(key))
          ?.label ?? key
      );
    });

    return {
      id,
      conjunction,
      field: field.name,
      operator: getRuleOperator(rule.operator, operator.name).symbol,
      operatorLabel: getRuleOperator(rule.operator, operator.name).name,
      value: formattedValues.join(', ') || '—',
    };
  });
}

export function useGroupInclusionConditions(group: IGroup) {
  const { ruleBased, nameBased } = group;
  const students = useGetStudentRuleFieldsQuery(undefined, {
    skip: !ruleBased?.studentFilters?.length && !nameBased?.studentFilters?.length,
  });
  const employees = useGetEmployeeRuleFieldsQuery(undefined, {
    skip: !ruleBased?.employeeFilters?.length && !nameBased?.employeeFilters?.length,
  });

  return useMemo(() => {
    const ruleConditions = {
      students: describeRules(ruleBased?.studentFilters, students.currentData),
      employees: describeRules(ruleBased?.employeeFilters, employees.currentData),
    };
    const directConditions = {
      students: describeRules(nameBased?.studentFilters, students.currentData),
      employees: describeRules(nameBased?.employeeFilters, employees.currentData),
    };
    return {
      ruleConditions,
      directConditions,
      isLoading: students.isLoading || employees.isLoading,
    };
  }, [
    ruleBased,
    nameBased,
    students.currentData,
    students.isLoading,
    employees.currentData,
    employees.isLoading,
  ]);
}

function ConditionsTable({
  label,
  conditions,
  selection,
}: {
  label: string;
  conditions: Conditions;
  selection: IRuleBased | null;
}) {
  const roles = selection?.roles ?? [];
  const rolesById = new Map(roles.map((role) => [role.id, role.name]));
  const roleIds = new Set([...(selection?.roleIds ?? []), ...rolesById.keys()]);
  const roleConditions: Condition[] = [...roleIds].map((id) => ({
    id: `role-${id}`,
    field: 'Employee role',
    conjunction: '—',
    operator: '—',
    value: rolesById.get(id) || 'Unavailable role',
  }));
  const rows = [
    {
      audience: 'Students',
      unavailableField: 'Configured student condition',
      conditions: conditions.students,
    },
    {
      audience: 'Employees',
      unavailableField: 'Configured employee condition',
      conditions: [...conditions.employees, ...roleConditions],
    },
  ];

  return (
    <TableContainer>
      <Table size="small" aria-label={label} sx={{ ...compactTableSx, tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '20%' }}>Applies to</TableCell>
            <TableCell sx={{ width: '15%' }}>And/Or</TableCell>
            <TableCell sx={{ width: '25%' }}>Field</TableCell>
            <TableCell sx={{ width: '17%' }}>Operator</TableCell>
            <TableCell>Value</TableCell>
          </TableRow>
        </TableHead>
        {rows
          .filter((row) => row.conditions.length > 0)
          .map((row) => (
            <TableBody key={row.audience}>
              {row.conditions.map(
                ({ id, conjunction, field, operator, operatorLabel, value }, index) => (
                  <TableRow key={id}>
                    {index === 0 && (
                      <TableCell component="th" scope="rowgroup" rowSpan={row.conditions.length}>
                        {row.audience}
                      </TableCell>
                    )}
                    <TableCell>{conjunction}</TableCell>
                    <TableCell>{field ?? row.unavailableField}</TableCell>
                    <TableCell title={operatorLabel} aria-label={operatorLabel}>
                      {operator}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{value}</TableCell>
                  </TableRow>
                )
              )}
            </TableBody>
          ))}
      </Table>
    </TableContainer>
  );
}

function AcademicSelectionTables({
  tree,
  selectedIds,
}: {
  tree: TreeNodeData[];
  selectedIds: Set<string>;
}) {
  const selectedTree = pruneTreeBySelectedIds(tree, selectedIds);
  const resolvedIds = new Set(flattenTree(selectedTree).map((node) => node.id));
  const hasUnavailableSelection = [...selectedIds].some((id) => !resolvedIds.has(id));

  return (
    <Stack spacing={1.25}>
      {selectedTree.map((board) =>
        board.children?.length ? (
          board.children.map((medium) => {
            const label = [board.name, medium.name].join(' · ');
            return (
              <Stack key={medium.id} spacing={0.5}>
                <Typography variant="body2" color="text.secondary">
                  {label}
                </Typography>
                {!!medium.children?.length && (
                  <TableContainer>
                    <Table
                      size="small"
                      aria-label={`Academic selection for ${label}`}
                      sx={compactTableSx}
                    >
                      <TableHead>
                        <TableRow>
                          <TableCell>Level</TableCell>
                          <TableCell>Class</TableCell>
                          <TableCell>Sections</TableCell>
                        </TableRow>
                      </TableHead>
                      {medium.children.map((level) => {
                        const classes = level.children?.length ? level.children : [undefined];
                        return (
                          <TableBody key={level.id}>
                            {classes.map((classNode, index) => (
                              <TableRow key={classNode?.id ?? level.id}>
                                {index === 0 && (
                                  <TableCell
                                    component="th"
                                    scope="rowgroup"
                                    rowSpan={classes.length}
                                  >
                                    {level.name}
                                  </TableCell>
                                )}
                                <TableCell>{classNode?.name ?? '—'}</TableCell>
                                <TableCell>
                                  {classNode?.children
                                    ?.map((division) => division.name)
                                    .join(', ') || '—'}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        );
                      })}
                    </Table>
                  </TableContainer>
                )}
              </Stack>
            );
          })
        ) : (
          <Typography key={board.id} variant="body2" color="text.secondary">
            {board.name}
          </Typography>
        )
      )}
      {hasUnavailableSelection && (
        <Typography variant="body2" color="text.secondary">
          {selectedTree.length
            ? 'Some academic selection details are unavailable.'
            : 'Academic selection details are unavailable.'}
        </Typography>
      )}
    </Stack>
  );
}

export function GroupInclusionRules({
  group,
  ruleConditions,
  directConditions,
  isLoading,
}: {
  group: IGroup;
  ruleConditions: Conditions;
  directConditions: Conditions;
  isLoading: boolean;
}) {
  const scopes = [
    { label: 'Rule-based Selection', selection: group.ruleBased, conditions: ruleConditions },
    { label: 'Direct Selection Filters', selection: group.nameBased, conditions: directConditions },
  ];
  const conditionScopes = scopes.filter(
    ({ selection, conditions }) =>
      conditions.students.length ||
      conditions.employees.length ||
      selection?.roles?.length ||
      selection?.roleIds?.length
  );
  const academicScopes = scopes
    .map((scope) => ({
      ...scope,
      selectedIds: extractAllRuleIds(scope.selection?.academicSelection),
    }))
    .filter(({ selectedIds }) => selectedIds.size);
  const hierarchy = useGetAcademicHierarchyQuery(
    (academicScopes.length && group.academicYearId) || skipToken
  );
  const tree = useMemo(
    () => transformApiToTree(hierarchy.currentData?.items ?? []),
    [hierarchy.currentData]
  );

  if (!conditionScopes.length && !academicScopes.length) {
    return (
      <DetailSection
        title="Conditions"
        icon={GlobalIcons.applyFilter}
        helpText="Saved student and employee conditions and role selections for this group."
      >
        <Typography variant="body2" color="text.secondary">
          No inclusion rules are configured.
        </Typography>
      </DetailSection>
    );
  }

  return (
    <Stack spacing={1.5}>
      {!!academicScopes.length && (
        <DetailSection
          title="Academic Selection"
          icon={GlobalIcons.notebook}
          helpText="The saved boards, mediums, levels, classes, and sections used to select group members."
        >
          {hierarchy.isFetching && !hierarchy.currentData ? (
            <Skeleton variant="rounded" height={98} />
          ) : hierarchy.isError && !hierarchy.currentData ? (
            <Alert
              severity="warning"
              action={
                <Button
                  color="inherit"
                  size="small"
                  startIcon={<Iconify icon={GlobalIcons.refresh} />}
                  onClick={hierarchy.refetch}
                >
                  Retry
                </Button>
              }
            >
              Unable to load the academic hierarchy.
            </Alert>
          ) : (
            academicScopes.map(({ label, selection, selectedIds }) => (
              <Stack key={label} spacing={0.75}>
                {(academicScopes.length > 1 || selection === group.nameBased) && (
                  <Typography variant="subtitle2">{label}</Typography>
                )}
                <AcademicSelectionTables tree={tree} selectedIds={selectedIds} />
              </Stack>
            ))
          )}
        </DetailSection>
      )}
      {!!conditionScopes.length && (
        <DetailSection
          title="Conditions"
          icon={GlobalIcons.applyFilter}
          helpText="Saved student and employee conditions and role selections for this group."
        >
          {isLoading ? (
            <Skeleton variant="rounded" height={98} />
          ) : (
            conditionScopes.map(({ label, conditions, selection }) => (
              <Stack key={label} spacing={0.75}>
                {(conditionScopes.length > 1 || selection === group.nameBased) && (
                  <Typography variant="subtitle2">{label}</Typography>
                )}
                <ConditionsTable
                  label={`${label} conditions`}
                  conditions={conditions}
                  selection={selection}
                />
              </Stack>
            ))
          )}
        </DetailSection>
      )}
    </Stack>
  );
}
