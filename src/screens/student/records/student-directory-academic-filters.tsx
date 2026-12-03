import type { StudentDirectoryOptions } from 'src/redux/student/records/student-records-types';

import { Box, InputAdornment } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

import { studentAcademicFilterRowSx } from '../student-academic-filter-layout';

import type { DirectoryAcademicScope } from './student-directory-scope';

const ALL = 'all';

type Props = {
  scope: DirectoryAcademicScope;
  options?: StudentDirectoryOptions;
  isLoading: boolean;
  disabled: boolean;
  onChange: (changes: Record<string, string | undefined>) => void;
};

export default function StudentDirectoryAcademicFilters({
  scope,
  options,
  isLoading,
  disabled,
  onChange,
}: Props) {
  const mediums = options?.mediums.filter((item) => item.parentId === scope.board) ?? [];
  const classes = options?.standards.filter((item) => item.parentId === scope.medium) ?? [];
  const hasSingleClass = scope.classes.length === 1;
  const divisions = (options?.divisions ?? []).filter(
    (item) => hasSingleClass && item.parentId === scope.classes[0]
  );
  const showDivisionHelp = !disabled && !isLoading && scope.ready && !hasSingleClass;
  return (
    <Box sx={studentAcademicFilterRowSx}>
      <CustomSelect
        label="Board"
        value={scope.board}
        options={options?.boards ?? []}
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled}
        onChange={(value) =>
          onChange({
            board: String(value),
            medium: undefined,
            class: undefined,
            division: undefined,
          })
        }
      />
      <CustomSelect
        label="Medium"
        value={scope.medium}
        options={mediums}
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled || !scope.board}
        onChange={(value) =>
          onChange({ medium: String(value), class: undefined, division: undefined })
        }
      />
      <CustomSelect
        label="Class"
        value={hasSingleClass ? scope.classes[0] : ALL}
        options={[{ id: ALL, name: 'All Classes' }, ...classes]}
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled || !scope.medium}
        onChange={(value) =>
          onChange({ class: value === ALL ? undefined : String(value), division: undefined })
        }
      />
      <CustomSelect
        label="Division"
        value={scope.divisions.length === 1 ? scope.divisions[0] : ALL}
        options={[{ id: ALL, name: 'All Divisions' }, ...divisions]}
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled || !scope.medium || !hasSingleClass}
        endAdornment={
          showDivisionHelp ? (
            <InputAdornment position="end" sx={{ mr: 2.5 }}>
              <InfoTooltipIcon
                label="Division filter help"
                title="Select one class to filter by division."
              />
            </InputAdornment>
          ) : undefined
        }
        onChange={(value) => onChange({ division: value === ALL ? undefined : String(value) })}
      />
    </Box>
  );
}
