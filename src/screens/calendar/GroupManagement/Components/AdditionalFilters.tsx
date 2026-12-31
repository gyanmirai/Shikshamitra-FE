import { RuleConjunction } from 'src/enums/rule-conjunction';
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
  conjunction?: RuleConjunction;
}

export function formatRuleValue(rule: FilterRow, field?: ApiFilterField) {
  return (rule.operator === IN_OPERATOR ? (rule.value ?? '').split(',') : [rule.value ?? ''])
    .map((part) => {
      const value = part.trim();
      return field?.options?.find((option) => option.value === value)?.label ?? value;
    })
    .join(', ');
}

export const isConfiguredFilter = (
  row: FilterRow
): row is FilterRow & { field: number; operator: number; value: string } =>
  row.field != null && row.operator != null && Boolean(row.value?.trim());

export const isIncompleteFilter = (row: FilterRow): boolean => !isConfiguredFilter(row);

export function getRuleFieldErrors(row: FilterRow) {
  if (row.field == null) return { field: 'Choose a field.' };
  if (row.operator == null) return { operator: 'Choose an operator.' };
  if (!row.value?.trim()) return { value: 'Choose or enter a value.' };
  return undefined;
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

const clauseGrid = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
  gap: 1,
  alignItems: 'start',
  '@container (min-width: 680px)': {
    gridTemplateColumns: '80px 100px minmax(0, 1fr)',
  },
} as const;

const fieldGrid = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 1.25,
  alignItems: 'start',
  '@container (min-width: 680px)': {
    gridTemplateColumns: 'minmax(0, 1.2fr) minmax(100px, 0.7fr) minmax(0, 1.6fr)',
  },
  '& > *': { minWidth: 0 },
} as const;

export default function AdditionalFilters({
  group,
  basePath,
  values,
  setFieldValue,
  ruleFields,
  academicYearId,
  showErrors = false,
}: AdditionalFiltersProps) {
  const isStudent = group === 'student';
  const title = isStudent ? 'Student Rules' : 'Employee Rules';
  const key = isStudent ? 'studentFilters' : 'employeeFilters';
  const filters = values[key] || [];
  const { fields, isLoading } = ruleFields[group];
  const configuredCount = filters.filter(isConfiguredFilter).length;
  const fieldOptions = fields
    .map((field) => ({
      label: field.name,
      value: field.fieldValue,
      category: field.category ?? 'Profile',
    }))
    .sort((left, right) => left.category.localeCompare(right.category));

  const updateFilters = (rows: FilterRow[]) =>
    setFieldValue(
      `${basePath}.${key}`,
      rows.map((row, index) =>
        index === 0 && row.conjunction === RuleConjunction.Or
          ? { ...row, conjunction: RuleConjunction.And }
          : row
      )
    );

  const addClause = (afterIndex = filters.length - 1) => {
    const next = [...filters];
    next.splice(afterIndex + 1, 0, { id: crypto.randomUUID(), conjunction: RuleConjunction.And });
    updateFilters(next);
  };

  const updateClause = (index: number, rule: FilterRow) =>
    updateFilters(filters.map((row, rowIndex) => (rowIndex === index ? rule : row)));

  const removeClause = (index: number) =>
    updateFilters(filters.filter((_, rowIndex) => rowIndex !== index));

  return (
    <FormSectionCard
      aria-label={title}
      title={title}
      icon={isStudent ? GlobalIcons.admissionStudent : GlobalIcons.assigned}
      descriptionTooltip="Combine conditions with And or Or. And conditions are evaluated together before Or conditions, within the selected academic filters or roles."
      action={
        <Stack direction="row" alignItems="center" spacing={1}>
          <Label variant="soft">
            {configuredCount} {configuredCount === 1 ? 'rule' : 'rules'}
          </Label>
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.addIcon} />}
            aria-label={`Add ${group} rule`}
            onClick={() => addClause()}
            disabled={isLoading}
          >
            Rule
          </Button>
        </Stack>
      }
      sx={{ minWidth: 0 }}
      contentSpacing={1.5}
    >
      {isLoading ? (
        <Typography role="status" variant="body2" color="text.secondary">
          Loading {group} fields…
        </Typography>
      ) : (
        <Box sx={{ containerType: 'inline-size', minWidth: 0 }}>
          {filters.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No {group} rules added.
            </Typography>
          ) : (
            <>
              <Box
                sx={{
                  ...clauseGrid,
                  display: 'none',
                  '@container (min-width: 680px)': {
                    ...clauseGrid['@container (min-width: 680px)'],
                    display: 'grid',
                  },
                  px: 1,
                  py: 0.75,
                  bgcolor: 'background.neutral',
                  borderRadius: 1,
                }}
              >
                <Box />
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  And/Or
                </Typography>
                <Box sx={fieldGrid}>
                  {['Field', 'Operator', 'Value'].map((label) => (
                    <Typography
                      key={label}
                      variant="caption"
                      color="text.secondary"
                      fontWeight={600}
                    >
                      {label}
                    </Typography>
                  ))}
                </Box>
              </Box>

              {filters.map((rule, index) => {
                const metadata = fields.find((item) => item.fieldValue === rule.field);
                const errors = showErrors ? getRuleFieldErrors(rule) : undefined;
                const operators =
                  metadata?.operators.map((item) => {
                    const { symbol, name } = getRuleOperator(item.value, item.name);
                    return { label: symbol, accessibleLabel: name, value: item.value };
                  }) ?? [];
                const unavailableField =
                  rule.field != null && !metadata
                    ? { label: `Field ${rule.field}`, value: rule.field, category: 'Unavailable' }
                    : undefined;
                const selectedField =
                  fieldOptions.find((option) => option.value === rule.field) ??
                  unavailableField ??
                  null;
                const selectedOperator = operators.find((item) => item.value === rule.operator);
                const unavailableOperator =
                  rule.operator != null && !selectedOperator
                    ? {
                        label: getRuleOperator(rule.operator).symbol,
                        accessibleLabel: getRuleOperator(rule.operator).name,
                        value: rule.operator,
                      }
                    : undefined;
                const path = `${basePath}.${key}[${index}]`;
                return (
                  <Box
                    key={rule.id ?? index}
                    role="group"
                    aria-label={`${group} rule ${index + 1}`}
                    sx={{
                      ...clauseGrid,
                      py: 1.25,
                      px: { xs: 0, sm: 1 },
                      borderBottom: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={0.25}>
                      <Tooltip title="Insert clause below">
                        <IconButton
                          size="small"
                          color="success"
                          aria-label={`Insert clause below row ${index + 1}`}
                          onClick={() => addClause(index)}
                        >
                          <Iconify icon={GlobalIcons.addIcon} width={22} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Remove clause">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={`Delete ${group} rule ${index + 1}`}
                          onClick={() => removeClause(index)}
                        >
                          <Iconify icon={GlobalIcons.cancel} width={22} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                    <Box sx={{ minWidth: 0 }}>
                      {index > 0 && (
                        <Autocomplete
                          size="small"
                          fullWidth
                          disableClearable
                          options={[RuleConjunction.And, RuleConjunction.Or]}
                          value={rule.conjunction ?? RuleConjunction.And}
                          getOptionLabel={(option) => (option === RuleConjunction.Or ? 'Or' : 'And')}
                          onChange={(_, conjunction) =>
                            updateClause(index, { ...rule, conjunction: conjunction ?? RuleConjunction.And })
                          }
                          renderInput={(params) => (
                            <TextField
                              {...params}
                              label="And/Or"
                              name={`${path}.conjunction`}
                              inputProps={{
                                ...params.inputProps,
                                'aria-label': `And/Or clause ${index + 1}`,
                              }}
                            />
                          )}
                        />
                      )}
                    </Box>
                    <Box
                      sx={{
                        ...fieldGrid,
                        gridColumn: '1 / -1',
                        '@container (min-width: 680px)': {
                          ...fieldGrid['@container (min-width: 680px)'],
                          gridColumn: 'auto',
                        },
                      }}
                    >
                      <Autocomplete
                        size="small"
                        fullWidth
                        options={
                          unavailableField ? [...fieldOptions, unavailableField] : fieldOptions
                        }
                        groupBy={(option) => option.category}
                        filterOptions={createFilterOptions({
                          stringify: (option) => [option.category, option.label].join(' '),
                        })}
                        value={selectedField}
                        isOptionEqualToValue={(option, selected) => option.value === selected.value}
                        onChange={(_, selected) =>
                          updateClause(index, {
                            ...rule,
                            field: selected?.value,
                            operator: undefined,
                            value: '',
                          })
                        }
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            label="Field"
                            name={`${path}.field`}
                            error={Boolean(errors?.field)}
                            helperText={errors?.field}
                          />
                        )}
                      />
                      <Autocomplete
                        size="small"
                        disableClearable={Boolean(selectedOperator)}
                        disabled={!metadata}
                        options={
                          unavailableOperator ? [...operators, unavailableOperator] : operators
                        }
                        value={selectedOperator ?? unavailableOperator ?? null}
                        isOptionEqualToValue={(option, selected) => option.value === selected.value}
                        filterOptions={createFilterOptions({
                          stringify: (option) => [option.label, option.accessibleLabel].join(' '),
                        })}
                        onChange={(_, selected) =>
                          updateClause(index, {
                            ...rule,
                            operator: selected?.value,
                            ...((rule.operator === IN_OPERATOR) !==
                              (selected?.value === IN_OPERATOR) && { value: '' }),
                          })
                        }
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
                            label="Operator"
                            name={`${path}.operator`}
                            title={selectedOperator?.accessibleLabel}
                            error={Boolean(errors?.operator)}
                            helperText={errors?.operator}
                          />
                        )}
                        slotProps={{ popper: { sx: { minWidth: 220 } } }}
                      />
                      {metadata && rule.operator != null ? (
                        <RuleValueAutocomplete
                          key={rule.field}
                          field={metadata}
                          operator={rule.operator}
                          value={rule.value ?? ''}
                          name={`${path}.value`}
                          errorMessage={errors?.value}
                          academicYearId={academicYearId}
                          memberType={isStudent ? 0 : 1}
                          onChange={(value) => updateClause(index, { ...rule, value })}
                        />
                      ) : unavailableField ? (
                        <TextField
                          fullWidth
                          size="small"
                          label="Value"
                          value={rule.value ?? ''}
                          disabled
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
                  </Box>
                );
              })}
            </>
          )}
          <Button
            type="button"
            color="inherit"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.addIcon} sx={{ color: 'success.main' }} />}
            onClick={() => addClause()}
            sx={{ mt: 1 }}
          >
            Add new clause
          </Button>
        </Box>
      )}
    </FormSectionCard>
  );
}
