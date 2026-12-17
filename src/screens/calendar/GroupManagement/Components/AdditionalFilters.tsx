import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  Box,
  Stack,
  Button,
  Tooltip,
  TextField,
  Typography,
  IconButton,
  Autocomplete,
  createFilterOptions,
} from '@mui/material';
import {
  useGetStudentRuleFieldsQuery,
  useGetEmployeeRuleFieldsQuery,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { RuleValueAutocomplete } from './RuleValueAutocomplete';

export interface ApiFilterField {
  field?: string;
  fieldValue: number;
  name: string;
  category?: string;
  type: 'Enum' | 'String' | 'Number' | 'Date' | 'Boolean';
  operators: { name: string; value: number }[];
  options: { value: string; label: string }[] | null;
}

export const IN_OPERATOR = 9;

// These IDs are shared by the student and employee rule APIs.
const ruleOperators: Record<number, { symbol: string; name: string }> = {
  0: { symbol: '=', name: 'Equals' },
  1: { symbol: '≠', name: 'Not equals' },
  2: { symbol: '∋', name: 'Contains' },
  3: { symbol: '^', name: 'Starts with' },
  4: { symbol: '$', name: 'Ends with' },
  5: { symbol: '>', name: 'Greater than' },
  6: { symbol: '<', name: 'Less than' },
  7: { symbol: '≥', name: 'Greater than or equal to' },
  8: { symbol: '≤', name: 'Less than or equal to' },
  9: { symbol: '∈', name: 'In' },
};

export function getRuleOperator(value: number, apiName?: string) {
  const name = apiName?.replace(/([a-z])([A-Z])/g, '$1 $2') ?? `Operator ${value}`;
  return ruleOperators[value] ?? { symbol: name, name };
}

export interface FilterRow {
  id?: string;
  field?: number;
  operator?: number;
  value?: string;
}

export const isConfiguredFilter = (
  row: FilterRow
): row is FilterRow & { field: number; operator: number; value: string } =>
  row.field != null && row.operator != null && Boolean(row.value?.trim());

export const isIncompleteFilter = (row: FilterRow): boolean =>
  !isConfiguredFilter(row) &&
  (row.field != null || row.operator != null || Boolean(row.value?.trim()));

export function getRuleFieldErrors(row: FilterRow) {
  if (!isIncompleteFilter(row)) return undefined;
  if (row.field == null) return { field: 'Choose a field.' };
  if (row.operator == null) return { operator: 'Choose an operator.' };
  return { value: 'Choose or enter a value.' };
}

interface AdditionalFiltersProps {
  group: 'student' | 'employee';
  basePath: 'ruleBased' | 'nameBased';
  values: { studentFilters: FilterRow[]; employeeFilters: FilterRow[] };
  setFieldValue: (field: string, value: FilterRow[]) => void;
  ruleFields: ReturnType<typeof useGroupRuleFields>;
  academicYearId: string;
  showErrors?: boolean;
}

export function useGroupRuleFields(skip: boolean) {
  const { data: studentFields, isLoading: isStudentLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetStudentRuleFieldsQuery,
    options: { skip, refetchOnMountOrArgChange: false },
  });
  const { data: employeeFields, isLoading: isEmployeeLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetEmployeeRuleFieldsQuery,
    options: { skip, refetchOnMountOrArgChange: false },
  });

  return {
    student: {
      fields: (studentFields ?? []) as ApiFilterField[],
      isLoading: Boolean(isStudentLoading),
    },
    employee: {
      fields: (employeeFields ?? []) as ApiFilterField[],
      isLoading: Boolean(isEmployeeLoading),
    },
  };
}

export default function AdditionalFilters({
  group,
  basePath,
  values,
  setFieldValue,
  ruleFields,
  academicYearId,
  showErrors,
}: AdditionalFiltersProps) {
  const renderRules = (
    group: 'student' | 'employee',
    fields: ApiFilterField[],
    isLoading: boolean
  ) => {
    const isStudent = group === 'student';
    const title = isStudent ? 'Student Rules' : 'Employee Rules';
    const key = isStudent ? 'studentFilters' : 'employeeFilters';
    const filters = values[key] || [];
    const fieldOptions = fields
      .map((field) => ({
        label: field.name,
        value: field.fieldValue,
        category: field.category ?? 'Profile',
      }))
      .sort((left, right) => left.category.localeCompare(right.category));
    const count = filters.filter(isConfiguredFilter).length;
    const updateFilters = (rows: FilterRow[]) => setFieldValue(`${basePath}.${key}`, rows);
    const updateRow = (index: number, changes: Partial<FilterRow>) =>
      updateFilters(filters.map((filter, i) => (i === index ? { ...filter, ...changes } : filter)));

    return (
      <FormSectionCard
        aria-label={title}
        title={title}
        icon={isStudent ? GlobalIcons.admissionStudent : GlobalIcons.assigned}
        descriptionTooltip={
          isStudent
            ? 'Apply student conditions within the selected academic filters.'
            : 'Apply employee conditions within the selected roles.'
        }
        action={
          <Label variant="soft">
            {count} {count === 1 ? 'rule' : 'rules'}
          </Label>
        }
        sx={{ minWidth: 0, containerType: 'inline-size' }}
      >
        {isLoading ? (
          <Typography role="status" variant="body2" color="text.secondary">
            Loading {group} fields…
          </Typography>
        ) : (
          filters.map(({ id, field, operator, value }, index) => {
            const fieldPath = `${basePath}.${key}[${index}]`;
            const errors = showErrors ? getRuleFieldErrors({ field, operator, value }) : undefined;
            const ruleLabel = `Rule ${index + 1}`;
            const metadata = fields.find((item) => item.fieldValue === field);
            const operators =
              metadata?.operators.map((item) => {
                const { symbol, name } = getRuleOperator(item.value, item.name);
                return { label: symbol, accessibleLabel: name, value: item.value };
              }) ?? [];
            const selectedOperator = operators.find((item) => item.value === operator);
            const removeLabel = `Remove ${group} rule ${index + 1}`;

            return (
              <Box
                key={id || index}
                role="group"
                aria-label={ruleLabel}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(104px, 0.65fr) minmax(0, 1fr) auto',
                  gridTemplateAreas: '"number number number" "field field field" "operator value remove"',
                  alignItems: 'start',
                  gap: 1,
                  p: 1.5,
                  bgcolor: 'background.neutral',
                  borderRadius: 1,
                  '@container (min-width: 496px)': {
                    gridTemplateColumns: 'minmax(120px, 1fr) 125px minmax(120px, 1.15fr) auto',
                    gridTemplateAreas: '"number number number number" "field operator value remove"',
                  },
                }}
              >
                <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ gridArea: 'number' }}>
                  {ruleLabel}
                </Typography>
                <Autocomplete
                  size="small"
                  options={fieldOptions}
                  groupBy={(option) => option.category}
                  filterOptions={createFilterOptions({
                    stringify: (option) => [option.category, option.label].join(' '),
                  })}
                  value={fieldOptions.find((option) => option.value === field) ?? null}
                  onChange={(_, selected) =>
                    updateRow(index, { field: selected?.value, operator: undefined, value: '' })
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      name={`${fieldPath}.field`}
                      label="Field"
                      error={Boolean(errors?.field)}
                      helperText={errors?.field}
                    />
                  )}
                  sx={{ gridArea: 'field', minWidth: 0 }}
                />
                <Autocomplete
                  size="small"
                  disableClearable={Boolean(selectedOperator)}
                  disabled={!metadata}
                  options={operators}
                  value={selectedOperator ?? null}
                  filterOptions={createFilterOptions({
                    stringify: (option) => [option.label, option.accessibleLabel].join(' '),
                  })}
                  onChange={(_, selected) => {
                    const nextOperator = selected?.value;
                    updateRow(index, {
                      operator: nextOperator,
                      ...((operator === IN_OPERATOR) !== (nextOperator === IN_OPERATOR) && {
                        value: '',
                      }),
                    });
                  }}
                  renderOption={({ key: optionKey, ...optionProps }, option) => (
                    <Box
                      component="li"
                      key={optionKey}
                      {...optionProps}
                      aria-label={option.accessibleLabel}
                      sx={{ gap: 1.25 }}
                    >
                      <Typography component="span" sx={{ minWidth: 16, fontWeight: 'bold' }}>
                        {option.label}
                      </Typography>
                      {option.accessibleLabel}
                    </Box>
                  )}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      name={`${fieldPath}.operator`}
                      label="Operator"
                      title={selectedOperator?.accessibleLabel}
                      error={Boolean(errors?.operator)}
                      helperText={errors?.operator}
                    />
                  )}
                  slotProps={{ popper: { sx: { minWidth: 220 } } }}
                  sx={{ gridArea: 'operator', minWidth: 0 }}
                />
                <Box sx={{ gridArea: 'value', minWidth: 0 }}>
                  {metadata && operator != null ? (
                    <RuleValueAutocomplete
                      key={field}
                      field={metadata}
                      operator={operator}
                      value={value ?? ''}
                      name={`${fieldPath}.value`}
                      errorMessage={errors?.value}
                      academicYearId={academicYearId}
                      memberType={isStudent ? 0 : 1}
                      onChange={(nextValue) => updateRow(index, { value: nextValue })}
                    />
                  ) : (
                    <Autocomplete
                      disabled
                      fullWidth
                      size="small"
                      options={[]}
                      renderInput={(params) => <TextField {...params} label="Value" />}
                    />
                  )}
                </Box>
                <Tooltip title={removeLabel}>
                  <IconButton
                    type="button"
                    size="small"
                    color="error"
                    aria-label={removeLabel}
                    onClick={() => updateFilters(filters.filter((_, i) => i !== index))}
                    sx={{ gridArea: 'remove', mt: 0.5 }}
                  >
                    <Iconify icon={GlobalIcons.delete} />
                  </IconButton>
                </Tooltip>
              </Box>
            );
          })
        )}
        <Stack direction="row">
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.addIcon} />}
            aria-label={`Add ${group} rule`}
            onClick={() => updateFilters([...filters, { value: '' }])}
            disabled={isLoading}
          >
            Add rule
          </Button>
        </Stack>
      </FormSectionCard>
    );
  };

  return renderRules(group, ruleFields[group].fields, ruleFields[group].isLoading);
}
