import type { Dispatch, SetStateAction } from 'react';
import type { AcademicOrganizationSelectOption } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';

import CustomSelect from 'src/components/custom-select';
import { EmployeeGroupTypeFilter } from 'src/enums/employee-group';
import { EmployeeStatusTypeOptions } from 'src/enums/employee-status-type';
import { Box, Card, Button, Select, MenuItem, InputLabel, FormControl } from '@mui/material';

import type { initialStaffDirectoryFilters } from './staff-directory-query';

const directoryFilterSx = {
  width: { xs: '100%', sm: 280 },
  flex: { md: '1 1 180px' },
  maxWidth: { xs: '100%', md: 280 },
};

type Filters = typeof initialStaffDirectoryFilters;

export function StaffDirectoryFilters({
  employeeParams,
  setEmployeeParams,
  organizationOptions,
  organizationOptionsLoading,
  onProbation,
}: {
  employeeParams: Filters;
  setEmployeeParams: Dispatch<SetStateAction<Filters>>;
  organizationOptions: AcademicOrganizationSelectOption[];
  organizationOptionsLoading: boolean;
  onProbation?: () => void;
}) {
  return (
    <Card
      data-testid="hr-employee-list-filters"
      sx={{
        p: 1,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
      }}
    >
      <Box sx={directoryFilterSx}>
        <CustomSelect
          fullWidth
          label="Organization"
          options={[{ id: 'All', name: 'All Organizations' }, ...organizationOptions]}
          value={employeeParams.mediumStageId || 'All'}
          valueKey="id"
          labelKey="name"
          isLoading={organizationOptionsLoading}
          onChange={(value) => {
            const nextValue = Array.isArray(value) ? value[0] : value;
            setEmployeeParams((pre) => ({
              ...pre,
              page: 1,
              mediumStageId: nextValue == null ? 'All' : String(nextValue),
            }));
          }}
        />
      </Box>
      <FormControl size="small" fullWidth sx={directoryFilterSx}>
        <InputLabel>Group</InputLabel>
        <Select
          label="Group"
          value={employeeParams.isTeaching || 'All'}
          onChange={(event) => {
            setEmployeeParams((pre) => ({
              ...pre,
              page: 1,
              isTeaching: event.target.value === 'All' ? 'All' : (event.target.value as string),
            }));
          }}
        >
          <MenuItem value="All">All Groups</MenuItem>
          {EmployeeGroupTypeFilter.map((option) => (
            <MenuItem key={option.label} value={String(option.value)}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <FormControl size="small" fullWidth sx={directoryFilterSx}>
        <InputLabel>Status</InputLabel>
        <Select
          label="Status"
          value={employeeParams.status || 'All'}
          onChange={(event) => {
            setEmployeeParams((pre) => ({
              ...pre,
              page: 1,
              status: event.target.value === 'All' ? 'All' : (event.target.value as string),
            }));
          }}
        >
          <MenuItem value="All">All Statuses</MenuItem>
          {EmployeeStatusTypeOptions.map((option) => (
            <MenuItem key={option.label} value={option.label}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {onProbation && (
        <Button size="small" variant="outlined" onClick={onProbation} sx={{ ml: 'auto' }}>
          Probation decisions
        </Button>
      )}
    </Card>
  );
}
