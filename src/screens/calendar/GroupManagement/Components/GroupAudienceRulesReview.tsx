import type { ReactNode } from 'react';
import type { GroupAudienceInput } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { GlobalIcons } from 'src/utils/icons';
import { RuleConjunction } from 'src/enums/rule-conjunction';
import { Label } from 'src/components/label';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Box,
  Chip,
  Stack,
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableContainer,
  Typography,
} from '@mui/material';

import { AcademicScopeSummary } from './AcademicScopeSummary';
import { getRuleOperator, formatRuleValue } from './AdditionalFilters';

import type { TreeNodeData } from './type';
import type { ApiFilterField, FilterRow } from './AdditionalFilters';

type Selection = GroupAudienceInput['ruleBased'];

export interface GroupAudienceRulesReviewProps {
  layout?: 'compact' | 'paired' | 'linear' | 'columns';
  excludedStudentCount: number;
  excludedEmployeeCount: number;
  selection: Selection;
  academicTree: TreeNodeData[];
  roleNames: Map<string, string>;
  ruleFields: {
    student: { fields: ApiFilterField[] };
    employee: { fields: ApiFilterField[] };
  };
}

interface ConditionRow {
  id: string;
  conjunction: string;
  field: string;
  operator: string;
  operatorLabel?: string;
  value: string;
}

const conditionTableSx = {
  width: '100%',
  tableLayout: 'fixed',
  '& .MuiTableCell-root': {
    px: 1,
    py: 0.75,
    verticalAlign: 'top',
    overflowWrap: 'anywhere',
  },
  '& .MuiTableCell-head': {
    color: 'text.secondary',
    bgcolor: 'background.neutral',
    fontWeight: 600,
  },
} as const;

function mapRules(
  rules: FilterRow[],
  fields: ApiFilterField[],
  audience: 'Students' | 'Employees'
): ConditionRow[] {
  return rules.map(({ field, operator, value, conjunction }, index) => {
    const metadata = fields.find((item) => item.fieldValue === field);
    const operatorName = metadata?.operators.find((item) => item.value === operator)?.name;
    const operatorDescription =
      operator == null ? undefined : getRuleOperator(operator, operatorName);
    return {
      id: `${audience}-${field}-${operator}-${index}`,
      conjunction: index === 0 ? '—' : conjunction === RuleConjunction.Or ? 'Or' : 'And',
      field: metadata?.name ?? `Field ${field ?? '—'}`,
      operator: operatorDescription?.symbol ?? '—',
      operatorLabel: operatorDescription?.name,
      value: formatRuleValue({ field, operator, value }, metadata) || '—',
    };
  });
}

export function GroupAudienceRulesReview({
  selection,
  academicTree,
  roleNames,
  ruleFields,
  excludedStudentCount,
  excludedEmployeeCount,
  layout = 'paired',
}: GroupAudienceRulesReviewProps) {
  const { divisionIds, roleIds, studentFilters, employeeFilters } = selection;
  const employeeRows = mapRules(employeeFilters, ruleFields.employee.fields, 'Employees');
  const studentRows = mapRules(studentFilters, ruleFields.student.fields, 'Students');
  const compact = layout === 'compact';
  const cardProps = compact
    ? {
        sx: { height: 200 },
        contentSx: {
          height: '100%',
          minHeight: 0,
          '& > :first-child': { flexShrink: 0 },
        },
      }
    : {};

  const renderCardContent = (title: string, children: ReactNode) =>
    compact ? (
      <Box
        role="region"
        aria-label={`${title} content`}
        tabIndex={0}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          scrollbarGutter: 'stable',
          overscrollBehaviorY: 'contain',
        }}
      >
        <Stack spacing={2}>{children}</Stack>
      </Box>
    ) : (
      children
    );

  const renderConditions = (rows: ConditionRow[], label: string) =>
    rows.length === 0 ? (
      <Typography variant="body2" color="text.secondary">
        No {label.toLowerCase()} rules applied.
      </Typography>
    ) : (
      <TableContainer>
        <Table size="small" aria-label={`${label} conditions`} sx={conditionTableSx}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: '20%' }}>And/Or</TableCell>
              <TableCell sx={{ width: '31%' }}>Field</TableCell>
              <TableCell sx={{ width: '20%' }}>Operator</TableCell>
              <TableCell>Value</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.conjunction}</TableCell>
                <TableCell component="th" scope="row">
                  {row.field}
                </TableCell>
                <TableCell title={row.operatorLabel} aria-label={row.operatorLabel ?? row.operator}>
                  {row.operator}
                </TableCell>
                <TableCell>{row.value}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );

  const renderExclusions = (count: number, audience: 'student' | 'employee') =>
    count > 0 && (
      <Typography variant="caption" color="text.secondary">
        {count} {audience}
        {count === 1 ? '' : 's'} excluded
      </Typography>
    );

  const academic = (
    <FormSectionCard
      {...cardProps}
      title="Academic Filters"
      aria-label="Academic Filters"
      icon={GlobalIcons.admissionInterest}
      descriptionTooltip="Complete selections are grouped under their board, medium, stage, or class."
    >
      {renderCardContent(
        'Academic Filters',
        divisionIds.length > 0 ? (
          <AcademicScopeSummary tree={academicTree} divisionIds={divisionIds} />
        ) : (
          <Typography variant="body2" color="text.secondary">
            No academic filters selected.
          </Typography>
        )
      )}
    </FormSectionCard>
  );
  const students = (
    <FormSectionCard
      {...cardProps}
      title="Student Rules"
      aria-label="Student Rules"
      icon={GlobalIcons.admissionStudent}
      descriptionTooltip="Review the student conditions applied to this audience."
      action={
        studentRows.length > 0 && (
          <Label variant="soft">
            {studentRows.length} {studentRows.length === 1 ? 'rule' : 'rules'}
          </Label>
        )
      }
    >
      {renderCardContent(
        'Student Rules',
        <>
          {renderConditions(studentRows, 'Student')}
          {renderExclusions(excludedStudentCount, 'student')}
        </>
      )}
    </FormSectionCard>
  );
  const roles = (
    <FormSectionCard
      {...cardProps}
      title="Roles"
      aria-label="Roles"
      icon={GlobalIcons.family}
      descriptionTooltip="Review the employee roles selected in the Audience Builder."
      action={roleIds.length > 0 && <Label variant="soft">{roleIds.length} selected</Label>}
    >
      {renderCardContent(
        'Roles',
        roleIds.length > 0 ? (
          <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
            {roleIds.map((id) => (
              <Chip
                key={id}
                size="small"
                variant="outlined"
                label={roleNames.get(id) ?? id}
                sx={{
                  maxWidth: '100%',
                  height: 'auto',
                  '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
                }}
              />
            ))}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No roles selected.
          </Typography>
        )
      )}
    </FormSectionCard>
  );
  const employees = (
    <FormSectionCard
      {...cardProps}
      title="Employee Rules"
      aria-label="Employee Rules"
      icon={GlobalIcons.assigned}
      descriptionTooltip="Review the employee conditions applied to this audience."
      action={
        employeeRows.length > 0 && (
          <Label variant="soft">
            {employeeRows.length} {employeeRows.length === 1 ? 'rule' : 'rules'}
          </Label>
        )
      }
    >
      {renderCardContent(
        'Employee Rules',
        <>
          {renderConditions(employeeRows, 'Employee')}
          {renderExclusions(excludedEmployeeCount, 'employee')}
        </>
      )}
    </FormSectionCard>
  );

  const grid = {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: 2,
    alignItems: 'start',
    ...(layout !== 'linear' && {
      '@container (min-width: 700px)': {
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      },
    }),
  };

  return (
    <Box sx={{ containerType: 'inline-size', minWidth: 0 }}>
      <Box sx={grid}>
        {compact ? (
          <>
            {academic}
            {roles}
            {students}
            {employees}
          </>
        ) : layout === 'columns' ? (
          <>
            <Stack spacing={2} sx={{ minWidth: 0 }}>
              {academic}
              {students}
            </Stack>
            <Stack spacing={2} sx={{ minWidth: 0 }}>
              {roles}
              {employees}
            </Stack>
          </>
        ) : (
          <>
            {academic}
            {students}
            {roles}
            {employees}
          </>
        )}
      </Box>
    </Box>
  );
}
