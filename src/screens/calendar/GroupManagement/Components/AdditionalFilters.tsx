import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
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
  DialogActions,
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

export const isIncompleteFilter = (row: FilterRow): boolean =>
  !isConfiguredFilter(row) &&
  (row.field != null || row.operator != null || Boolean(row.value?.trim()));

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
}: AdditionalFiltersProps) {
  const isStudent = group === 'student';
  const title = isStudent ? 'Student Rules' : 'Employee Rules';
  const key = isStudent ? 'studentFilters' : 'employeeFilters';
  const filters = values[key] || [];
  const { fields, isLoading } = ruleFields[group];
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<FilterRow>({});
  const [showErrors, setShowErrors] = useState(false);
  const fieldOptions = fields
    .map((field) => ({
      label: field.name,
      value: field.fieldValue,
      category: field.category ?? 'Profile',
    }))
    .sort((left, right) => left.category.localeCompare(right.category));
  const metadata = fields.find((item) => item.fieldValue === draft.field);
  const errors = showErrors ? getRuleFieldErrors(draft) : undefined;
  const operators =
    metadata?.operators.map((item) => {
      const { symbol, name } = getRuleOperator(item.value, item.name);
      return { label: symbol, accessibleLabel: name, value: item.value };
    }) ?? [];
  const selectedOperator = operators.find((item) => item.value === draft.operator);
  const updateFilters = (rows: FilterRow[]) => setFieldValue(`${basePath}.${key}`, rows);

  const openNewRule = () => {
    setEditingIndex(null);
    setDraft({});
    setShowErrors(false);
    setDialogOpen(true);
  };
  const openEditRule = (index: number) => {
    setEditingIndex(index);
    setDraft({ ...filters[index] });
    setShowErrors(false);
    setDialogOpen(true);
  };
  const saveRule = () => {
    const nextErrors = getRuleFieldErrors(draft);
    if (nextErrors) {
      setShowErrors(true);
      return;
    }
    const next = [...filters];
    if (editingIndex == null) next.push({ ...draft, id: crypto.randomUUID() });
    else next[editingIndex] = { ...next[editingIndex], ...draft };
    updateFilters(next);
    setDialogOpen(false);
  };

  return (
    <>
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
          <Stack direction="row" alignItems="center" spacing={1}>
            <Label variant="soft">
              {filters.length} {filters.length === 1 ? 'rule' : 'rules'}
            </Label>
            <Button
              type="button"
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              aria-label={`Add ${group} rule`}
              onClick={openNewRule}
              disabled={isLoading}
              sx={{
                color: 'common.white',
                bgcolor: 'common.black',
                '&:hover': { bgcolor: 'grey.900' },
              }}
            >
              Rule
            </Button>
          </Stack>
        }
        sx={{ minWidth: 0, height: { xs: 320, md: 340 }, display: 'flex', flexDirection: 'column' }}
        contentSx={{ minHeight: 0, height: 1 }}
      >
        <Scrollbar sx={{ minHeight: 0, flex: 1, pr: 0.5 }}>
          {isLoading ? (
            <Typography role="status" variant="body2" color="text.secondary">
              Loading {group} fields…
            </Typography>
          ) : filters.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No {group} rules added.
            </Typography>
          ) : (
            <Stack spacing={1}>
              {filters.map((rule, index) => {
                const ruleField = fields.find((item) => item.fieldValue === rule.field);
                const operator = getRuleOperator(
                  rule.operator ?? -1,
                  ruleField?.operators.find((item) => item.value === rule.operator)?.name
                );
                return (
                  <Stack
                    key={rule.id ?? `${rule.field}-${rule.operator}-${index}`}
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    sx={{ p: 1.25, borderRadius: 1, bgcolor: 'background.neutral', minWidth: 0 }}
                  >
                    <Typography
                      variant="body2"
                      sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}
                    >
                      <Box component="span" fontWeight={600}>
                        {ruleField?.name ?? `Field ${rule.field}`}
                      </Box>
                      <Box
                        component="span"
                        aria-label={operator.name}
                        sx={{ mx: 0.75, color: 'text.secondary' }}
                      >
                        {operator.symbol}
                      </Box>
                      <Box component="span">{formatRuleValue(rule, ruleField)}</Box>
                    </Typography>
                    <Tooltip title={`Edit ${group} rule`}>
                      <IconButton
                        size="small"
                        aria-label={`Edit ${group} rule ${index + 1}`}
                        onClick={() => openEditRule(index)}
                      >
                        <Iconify icon={GlobalIcons.edit} width={18} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={`Delete ${group} rule`}>
                      <IconButton
                        size="small"
                        color="error"
                        aria-label={`Delete ${group} rule ${index + 1}`}
                        onClick={() =>
                          updateFilters(filters.filter((_, rowIndex) => rowIndex !== index))
                        }
                      >
                        <Iconify icon={GlobalIcons.delete} width={18} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                );
              })}
            </Stack>
          )}
        </Scrollbar>
      </FormSectionCard>

      <CustomDialog
        open={dialogOpen}
        title={`${editingIndex == null ? 'Add' : 'Edit'} ${isStudent ? 'Student' : 'Employee'} Rule`}
        titleInfo="Choose a field, comparison and value to define who matches this rule."
        maxWidth="sm"
        fullWidth
        hasForm={false}
        handleClose={() => setDialogOpen(false)}
        closeButtonLabel="Close rule dialog"
      >
        <DialogScrollContent>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'minmax(0, 1.2fr) minmax(104px, 0.65fr) minmax(0, 1.2fr)',
              },
              alignItems: 'start',
              '& > *': { minWidth: 0 },
            }}
          >
            <Autocomplete
              size="small"
              options={fieldOptions}
              groupBy={(option) => option.category}
              filterOptions={createFilterOptions({
                stringify: (option) => [option.category, option.label].join(' '),
              })}
              value={fieldOptions.find((option) => option.value === draft.field) ?? null}
              onChange={(_, selected) => {
                setDraft({ field: selected?.value, value: '' });
                setShowErrors(false);
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Field"
                  error={Boolean(errors?.field)}
                  helperText={errors?.field}
                />
              )}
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
                setDraft((current) => ({
                  ...current,
                  operator: selected?.value,
                  ...((current.operator === IN_OPERATOR) !== (selected?.value === IN_OPERATOR) && {
                    value: '',
                  }),
                }));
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
                  label="Operator"
                  title={selectedOperator?.accessibleLabel}
                  error={Boolean(errors?.operator)}
                  helperText={errors?.operator}
                />
              )}
              slotProps={{ popper: { sx: { minWidth: 220 } } }}
            />
            {metadata && draft.operator != null ? (
              <RuleValueAutocomplete
                key={draft.field}
                field={metadata}
                operator={draft.operator}
                value={draft.value ?? ''}
                name={`${key}.rule-value`}
                errorMessage={errors?.value}
                academicYearId={academicYearId}
                memberType={isStudent ? 0 : 1}
                onChange={(value) => setDraft((current) => ({ ...current, value }))}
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
        </DialogScrollContent>
        <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
            onClick={() => setDialogOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
            onClick={saveRule}
          >
            Save
          </Button>
        </DialogActions>
      </CustomDialog>
    </>
  );
}
