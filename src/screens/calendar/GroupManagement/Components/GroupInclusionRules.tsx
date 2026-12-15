import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';
import { Alert, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';
import {
  useGetStudentRuleFieldsQuery,
  useGetEmployeeRuleFieldsQuery,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import HierarchyTextView from './HorizonatalTreeView';
import { transformApiToTree } from './TransformApiToTree';
import { pruneTreeBySelectedIds } from './academicTreeUtils';

import type { AudienceRuleLabels } from './GroupAudienceTable';
import type { IGroup, IFilter, IRuleBased, TreeNodeData, IAcademicSelection } from './type';

type RuleField = {
  fieldValue: number;
  name: string;
  operators: { value: number; name: string }[];
  options: { value: string; intValue?: number; label: string }[] | null;
};

type Condition = { id: string; fieldLabel?: string; description: string };
type Conditions = { students: Condition[]; employees: Condition[] };
const LIST_OPERATOR = 9;

function describeRules(
  rules: IFilter[] | undefined,
  fields: RuleField[] | undefined,
  unavailableLabel: string
): Condition[] {
  return (rules ?? []).map((rule, index) => {
    const id = rule.id || String(index);
    const field = fields?.find((item) => item.fieldValue === rule.field);
    const operator = field?.operators.find((item) => item.value === rule.operator);
    if (!field || !operator) return { id, description: unavailableLabel };

    const values = rule.operator === LIST_OPERATOR ? rule.value.split(',') : [rule.value];
    const formattedValues = values.map((item) => {
      const key = item.trim();
      return field.options?.find((option) => option.value === key || option.intValue === Number(key))?.label ?? key;
    });
    const operatorLabel = operator.name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
    return {
      id,
      fieldLabel: field.name,
      description: [field.name, operatorLabel, formattedValues.join(', ')].join(' '),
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
      students: describeRules(ruleBased?.studentFilters, students.currentData, 'Configured student condition'),
      employees: describeRules(ruleBased?.employeeFilters, employees.currentData, 'Configured employee condition'),
    };
    const directConditions = {
      students: describeRules(nameBased?.studentFilters, students.currentData, 'Configured student condition'),
      employees: describeRules(nameBased?.employeeFilters, employees.currentData, 'Configured employee condition'),
    };
    // A non-direct roster member satisfies the saved rules for their member type.
    // A single named condition can be shown as a source without choosing among multiple conditions.
    const ruleLabels: AudienceRuleLabels = {
      0: ruleConditions.students.length === 1 ? ruleConditions.students[0].fieldLabel : undefined,
      1: ruleConditions.employees.length === 1 ? ruleConditions.employees[0].fieldLabel : undefined,
    };
    return {
      ruleConditions,
      directConditions,
      ruleLabels,
      isLoading: students.isLoading || employees.isLoading,
    };
  }, [ruleBased, nameBased, students.currentData, students.isLoading, employees.currentData, employees.isLoading]);
}

function academicIds(selection?: IAcademicSelection | null) {
  return [
    ...(selection?.boards ?? []),
    ...(selection?.mediums ?? []),
    ...(selection?.stages ?? []),
    ...(selection?.classes ?? []),
    ...(selection?.divisions ?? []),
  ];
}

function hasScope(selection: IRuleBased | null, academicSelection: string[]) {
  return Boolean(
    academicSelection.length || selection?.roles?.length || selection?.roleIds?.length ||
    selection?.studentFilters?.length || selection?.employeeFilters?.length
  );
}

function ScopeDetails({
  title,
  selection,
  conditions,
  selectedAcademicIds,
  tree,
  academicLoading,
}: {
  title: string;
  selection: IRuleBased | null;
  conditions: Conditions;
  selectedAcademicIds: string[];
  tree: TreeNodeData[];
  academicLoading: boolean;
}) {
  const selectedTree = selectedAcademicIds.length
    ? pruneTreeBySelectedIds(tree, new Set(selectedAcademicIds))
    : [];
  const roles = selection?.roles ?? [];

  return (
    <Stack spacing={0.75}>
      <Typography component="h4" variant="subtitle2">{title}</Typography>
      {!!conditions.students.length && (
        <Stack spacing={0.25}>
          <Typography color="text.secondary" variant="caption">Student conditions</Typography>
          {conditions.students.map((condition) => (
            <Typography variant="body2" key={condition.id}>{condition.description}</Typography>
          ))}
        </Stack>
      )}
      {!!conditions.employees.length && (
        <Stack spacing={0.25}>
          <Typography color="text.secondary" variant="caption">Employee conditions</Typography>
          {conditions.employees.map((condition) => (
            <Typography variant="body2" key={condition.id}>{condition.description}</Typography>
          ))}
        </Stack>
      )}
      {!!(roles.length || selection?.roleIds?.length) && (
        <Stack spacing={0.25}>
          <Typography color="text.secondary" variant="caption">Employee roles</Typography>
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {roles.map((role) => <Label variant="soft" key={role.id}>{role.name || 'Unavailable role'}</Label>)}
            {!roles.length && <Typography variant="body2">Role names unavailable</Typography>}
          </Stack>
        </Stack>
      )}
      {!!selectedAcademicIds.length && (
        <Stack spacing={0.25}>
          <Typography color="text.secondary" variant="caption">Academic selection</Typography>
          {academicLoading && <Skeleton width="65%" />}
          {!academicLoading && (selectedTree.length ? (
            <HierarchyTextView data={selectedTree} isShowDelete={false} />
          ) : (
            <Typography variant="body2">Academic selection details are unavailable.</Typography>
          ))}
        </Stack>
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
  const [expanded, setExpanded] = useState(false);
  const ruleIds = academicIds(group.ruleBased?.academicSelection);
  const directIds = academicIds(group.nameBased?.academicSelection);
  const ruleScope = hasScope(group.ruleBased, ruleIds);
  const directScope = hasScope(group.nameBased, directIds);
  const headline = [...ruleConditions.students, ...ruleConditions.employees];
  const showDetails = headline.length > 1 || directScope || Boolean(
    ruleIds.length || group.ruleBased?.roles?.length || group.ruleBased?.roleIds?.length
  );
  const hierarchy = useGetAcademicHierarchyQuery(
    (expanded && (ruleIds.length || directIds.length) && group.academicYearId) || skipToken
  );
  const tree = useMemo(
    () => transformApiToTree(hierarchy.currentData?.items ?? []),
    [hierarchy.currentData]
  );

  return (
    <FormSectionCard
      title="Inclusion Rules"
      titleTypographyProps={{ component: 'h3' }}
      icon={GlobalIcons.applyFilter}
      iconSize={16}
      iconContainerSize={28}
      descriptionTooltip="Review the saved conditions, academic selections, and employee roles used to build the audience."
      contentSpacing={1}
      action={
        showDetails ? (
          <Button
            type="button"
            size="small"
            color="inherit"
            aria-controls="group-inclusion-details"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Hide rule details' : 'Show rule details'}
          </Button>
        ) : undefined
      }
    >
      {isLoading && <Skeleton width="55%" />}
      {!isLoading && (headline.length ? (
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          <Label color="success" variant="soft" sx={{ height: 'auto', whiteSpace: 'normal', py: 0.25 }}>
            {headline[0].description}
          </Label>
          {headline.length > 1 && (
            <Typography variant="caption" color="text.secondary" alignSelf="center">
              +{headline.length - 1} {headline.length === 2 ? 'condition' : 'conditions'}
            </Typography>
          )}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {ruleScope ? 'Membership is based on academic selections or employee roles.' : 'No inclusion rules are configured.'}
        </Typography>
      ))}
      <Stack id="group-inclusion-details" spacing={1.25} sx={{ display: expanded ? 'flex' : 'none' }}>
        <Divider />
        {expanded && ruleScope && (
          <ScopeDetails
            title="Rule-based Selection"
            selection={group.ruleBased}
            conditions={ruleConditions}
            selectedAcademicIds={ruleIds}
            tree={tree}
            academicLoading={hierarchy.isFetching}
          />
        )}
        {expanded && directScope && (
          <ScopeDetails
            title="Direct Selection Filters"
            selection={group.nameBased}
            conditions={directConditions}
            selectedAcademicIds={directIds}
            tree={tree}
            academicLoading={hierarchy.isFetching}
          />
        )}
        {expanded && hierarchy.isError && (
          <Alert
            severity="warning"
            action={<Button color="inherit" size="small" onClick={hierarchy.refetch}>Retry</Button>}
          >
            Unable to load the academic hierarchy.
          </Alert>
        )}
      </Stack>
    </FormSectionCard>
  );
}
