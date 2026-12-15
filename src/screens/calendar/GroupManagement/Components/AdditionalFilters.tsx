import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Stack, Button, Tooltip, TextField, Typography, IconButton } from '@mui/material';
import {
  useGetStudentRuleFieldsQuery,
  useGetEmployeeRuleFieldsQuery,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

interface ApiFilterField {
  fieldValue: number;
  name: string;
  category?: string;
  type: 'Enum' | 'String' | 'Number' | 'Date' | 'Boolean';
  operators: { name: string; value: number }[];
  options: { value: string; label: string }[] | null;
}

const IN_OPERATOR = 9;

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

interface AdditionalFiltersProps {
  basePath: 'ruleBased' | 'nameBased';
  values: { studentFilters: FilterRow[]; employeeFilters: FilterRow[] };
  setFieldValue: (field: string, value: FilterRow[]) => void;
}

export default function AdditionalFilters({
  basePath,
  values,
  setFieldValue,
}: AdditionalFiltersProps) {
  const { data: studentFields, isLoading: isStudentLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetStudentRuleFieldsQuery,
    options: { refetchOnMountOrArgChange: false },
  });
  const { data: employeeFields, isLoading: isEmployeeLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetEmployeeRuleFieldsQuery,
    options: { refetchOnMountOrArgChange: false },
  });

  const renderRules = (
    group: 'student' | 'employee',
    fields: ApiFilterField[],
    isLoading: boolean
  ) => {
    const isStudent = group === 'student';
    const title = isStudent ? 'Student Rules' : 'Employee Rules';
    const key = isStudent ? 'studentFilters' : 'employeeFilters';
    const filters = values[key] || [];
    const fieldOptions = fields.map((field) => ({
      label: field.name,
      value: field.fieldValue,
      category: field.category ?? 'Profile',
    }));
    const count = filters.filter(isConfiguredFilter).length;
    const updateFilters = (rows: FilterRow[]) => setFieldValue(`${basePath}.${key}`, rows);
    const updateRow = (index: number, changes: Partial<FilterRow>) =>
      updateFilters(filters.map((filter, i) => (i === index ? { ...filter, ...changes } : filter)));

    return (
      <FormSectionCard
        aria-label={title}
        title={title}
        icon={isStudent ? GlobalIcons.admissionStudent : GlobalIcons.assigned}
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
            const metadata = fields.find((item) => item.fieldValue === field);
            const operators =
              metadata?.operators.map((item) => ({
                label: item.name.replace(/([A-Z])/g, ' $1').trim(),
                value: item.value,
              })) ?? [];
            const removeLabel = `Remove ${group} rule ${index + 1}`;

            return (
              <Box
                key={id || index}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr)) auto',
                  gridTemplateAreas: '"field operator operator" "value value remove"',
                  alignItems: 'center',
                  gap: 1,
                  p: 1.5,
                  bgcolor: 'background.neutral',
                  borderRadius: 1,
                  '@container (min-width: 416px)': {
                    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr) auto',
                    gridTemplateAreas: '"field operator value remove"',
                  },
                }}
              >
                <Box sx={{ gridArea: 'field', minWidth: 0 }}>
                  <CustomSelect
                    label="Field"
                    size="small"
                    fullWidth
                    options={fieldOptions}
                    isSearch
                    groupKey="category"
                    value={field ?? ''}
                    onChange={(selected) =>
                      updateRow(index, {
                        field: Number(selected),
                        operator: undefined,
                        value: '',
                      })
                    }
                  />
                </Box>
                <Box sx={{ gridArea: 'operator', minWidth: 0 }}>
                  <CustomSelect
                    label="Operator"
                    size="small"
                    fullWidth
                    options={operators}
                    value={operator ?? ''}
                    disabled={field == null}
                    onChange={(selected) => {
                      const nextOperator = Number(selected);
                      updateRow(index, {
                        operator: nextOperator,
                        ...((operator === IN_OPERATOR) !== (nextOperator === IN_OPERATOR) && {
                          value: '',
                        }),
                      });
                    }}
                  />
                </Box>
                <Box sx={{ gridArea: 'value', minWidth: 0 }}>
                  {metadata?.type === 'Enum' && operator === IN_OPERATOR ? (
                    <CustomSelect
                      label="Value"
                      size="small"
                      fullWidth
                      multiple
                      options={metadata.options ?? []}
                      value={value?.split(',').filter(Boolean) ?? []}
                      onChange={(selected) => updateRow(index, { value: selected.join(',') })}
                    />
                  ) : metadata?.type === 'Enum' || metadata?.type === 'Boolean' ? (
                    <CustomSelect
                      label="Value"
                      size="small"
                      fullWidth
                      options={metadata.options ?? []}
                      value={value ?? ''}
                      onChange={(selected) => updateRow(index, { value: String(selected) })}
                    />
                  ) : (
                    <TextField
                      label="Value"
                      size="small"
                      fullWidth
                      type={
                        metadata?.type === 'Number'
                          ? 'number'
                          : metadata?.type === 'Date'
                            ? 'date'
                            : 'text'
                      }
                      slotProps={{
                        inputLabel: metadata?.type === 'Date' ? { shrink: true } : undefined,
                        htmlInput:
                          metadata?.type === 'Number' ? { min: 0, step: 'any' } : undefined,
                      }}
                      value={value ?? ''}
                      disabled={field == null}
                      onChange={(event) => updateRow(index, { value: event.target.value })}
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
                    sx={{ gridArea: 'remove' }}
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

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
        gap: '2px',
      }}
    >
      {renderRules('student', studentFields ?? [], Boolean(isStudentLoading))}
      {renderRules('employee', employeeFields ?? [], Boolean(isEmployeeLoading))}
    </Box>
  );
}
