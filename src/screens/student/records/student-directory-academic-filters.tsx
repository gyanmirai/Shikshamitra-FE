import type { ReactNode } from 'react';
import type { StudentDirectoryOptions } from 'src/redux/student/records/student-records-types';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { Box, Tooltip, IconButton, InputAdornment } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

import { studentAcademicFilterRowSx } from '../student-academic-filter-layout';

import type { DirectoryAcademicScope } from './student-directory-scope';

const ALL = 'all';

type Props = {
  scope: DirectoryAcademicScope;
  options?: StudentDirectoryOptions;
  isLoading: boolean;
  disabled: boolean;
  includeAllDivisions?: boolean;
  children?: ReactNode;
  onChange: (changes: Record<string, string | undefined>) => void;
};

export default function StudentDirectoryAcademicFilters({
  scope,
  options,
  isLoading,
  disabled,
  includeAllDivisions = true,
  children,
  onChange,
}: Props) {
  const mediums = options?.mediums.filter((item) => item.parentId === scope.board) ?? [];
  const classes = options?.standards.filter((item) => item.parentId === scope.medium) ?? [];
  const hasSingleClass = scope.classes.length === 1;
  const divisions = (options?.divisions ?? []).filter(
    (item) => hasSingleClass && item.parentId === scope.classes[0]
  );
  const showDivisionHelp = !disabled && !isLoading && scope.ready && !hasSingleClass;
  const selectedDivision = scope.divisions.length === 1 ? scope.divisions[0] : '';
  const showClearDivision = !includeAllDivisions && Boolean(selectedDivision) && !disabled && !isLoading;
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
        value={selectedDivision || (includeAllDivisions ? ALL : '')}
        options={includeAllDivisions ? [{ id: ALL, name: 'All Divisions' }, ...divisions] : divisions}
        noOptionsMessage="No divisions available"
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
          ) : showClearDivision ? (
            <InputAdornment position="end" sx={{ mr: 2.5 }}>
              <Tooltip title="Clear division filter" describeChild>
                <IconButton
                  size="small"
                  aria-label="Clear division filter"
                  onMouseDown={(event) => event.stopPropagation()}
                  onClick={() => onChange({ division: undefined })}
                >
                  <Iconify icon={GlobalIcons.cancel} width={16} />
                </IconButton>
              </Tooltip>
            </InputAdornment>
          ) : undefined
        }
        onChange={(value) => onChange({ division: value === ALL ? undefined : String(value) })}
      />
      {children}
    </Box>
  );
}
