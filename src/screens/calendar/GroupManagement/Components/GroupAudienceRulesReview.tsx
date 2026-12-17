import type { GroupAudienceInput } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Stack, Divider, Typography } from '@mui/material';

import { AcademicScopeSummary } from './AcademicScopeSummary';
import { IN_OPERATOR, getRuleOperator } from './AdditionalFilters';

import type { TreeNodeData } from './type';
import type { ApiFilterField } from './AdditionalFilters';

type Selection = GroupAudienceInput['ruleBased'];

interface GroupAudienceRulesReviewProps {
  exclusions: number;
  selection: Selection;
  academicTree: TreeNodeData[];
  roleNames: Map<string, string>;
  ruleFields: {
    student: { fields: ApiFilterField[] };
    employee: { fields: ApiFilterField[] };
  };
}

function RuleList({
  title,
  rules,
  fields,
}: {
  title: string;
  rules: Selection['studentFilters'];
  fields: ApiFilterField[];
}) {
  if (rules.length === 0) return null;

  return (
    <Stack spacing={1}>
      <Typography component="h4" variant="subtitle2">
        {title}
      </Typography>
      <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {rules.map(({ field, operator, value }, index) => {
          const metadata = fields.find((item) => item.fieldValue === field);
          const operatorName = metadata?.operators.find((item) => item.value === operator)?.name;
          const { symbol, name } = getRuleOperator(operator, operatorName);
          const labels = (operator === IN_OPERATOR ? value.split(',') : [value]).map((part) => {
            const storedValue = part.trim();
            return (
              metadata?.options?.find((option) => option.value === storedValue)?.label ??
              storedValue
            );
          });

          return (
            <Stack
              component="li"
              key={`${field}-${operator}-${index}`}
              direction="row"
              alignItems="baseline"
              flexWrap="wrap"
              gap={1}
              sx={{ px: 1.5, py: 1, borderRadius: 1, bgcolor: 'background.neutral' }}
            >
              <Typography component="span" variant="body2" fontWeight={600}>
                {metadata?.name ?? `Field ${field}`}
              </Typography>
              <Box
                component="span"
                sx={{
                  position: 'absolute',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                  clipPath: 'inset(50%)',
                  whiteSpace: 'nowrap',
                }}
              >
                {name}
              </Box>
              <Box component="span" title={name} aria-hidden sx={{ color: 'text.secondary' }}>
                {symbol}
              </Box>
              <Typography
                component="span"
                variant="body2"
                sx={{ overflowWrap: 'anywhere', minWidth: 0 }}
              >
                {labels.join(', ')}
              </Typography>
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}

export function GroupAudienceRulesReview({
  selection,
  academicTree,
  roleNames,
  ruleFields,
  exclusions,
}: GroupAudienceRulesReviewProps) {
  const { divisionIds, roleIds, studentFilters, employeeFilters } = selection;
  const count = roleIds.length + studentFilters.length + employeeFilters.length + exclusions;
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
      }}
    >
      <FormSectionCard
        title="Academic Filters"
        aria-label="Academic Filters"
        icon={GlobalIcons.admissionInterest}
        descriptionTooltip="Complete selections are grouped under their board, medium, stage, or class."
      >
        {divisionIds.length > 0 ? (
          <AcademicScopeSummary tree={academicTree} divisionIds={divisionIds} />
        ) : (
          <Typography variant="body2" color="text.secondary">
            No academic filters selected.
          </Typography>
        )}
      </FormSectionCard>
      <FormSectionCard
        title="Applied Audience Rules"
        aria-label="Applied Audience Rules"
        icon={GlobalIcons.applyFilter}
        descriptionTooltip="Review employee roles, student and employee conditions, and member exclusions."
      >
        {count === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No audience rules applied.
          </Typography>
        ) : (
          <Stack spacing={2} divider={<Divider flexItem />}>
            {roleIds.length > 0 && (
              <Stack spacing={1}>
                <Typography component="h4" variant="subtitle2">
                  Roles
                </Typography>
                <Stack direction="row" gap={1} flexWrap="wrap">
                  {roleIds.map((id) => (
                    <Label key={id} variant="soft" sx={{ whiteSpace: 'normal', height: 'auto', lineHeight: 1.3, py: 0.5 }}>
                      {roleNames.get(id) ?? id}
                    </Label>
                  ))}
                </Stack>
              </Stack>
            )}
            {studentFilters.length > 0 && (
              <RuleList
                title="Student Rules"
                rules={studentFilters}
                fields={ruleFields.student.fields}
              />
            )}
            {employeeFilters.length > 0 && (
              <RuleList
                title="Employee Rules"
                rules={employeeFilters}
                fields={ruleFields.employee.fields}
              />
            )}
            {exclusions > 0 && (
              <Typography variant="body2" color="text.secondary">
                {exclusions} {exclusions === 1 ? 'member excluded' : 'members excluded'}
              </Typography>
            )}
          </Stack>
        )}
      </FormSectionCard>
    </Box>
  );
}
