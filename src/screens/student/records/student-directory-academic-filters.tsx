import type { ReactNode } from 'react';
import type { StudentDirectoryOptions } from 'src/redux/student/records/student-records-types';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, IconButton, InputAdornment } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

import { studentAcademicFilterRowSx } from '../student-academic-filter-layout';

import type { DirectoryAcademicScope } from './student-directory-scope';

const ALL = 'all';

type Props = {
  scope: DirectoryAcademicScope;
  options?: StudentDirectoryOptions;
  isLoading: boolean;
  disabled: boolean;
  allowAllScope?: boolean;
  includeAllClasses?: boolean;
  includeAllDivisions?: boolean;
  children?: ReactNode;
  onChange: (changes: Record<string, string | undefined>) => void;
};

function ClearFilterAdornment({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <InputAdornment position="end" sx={{ mr: 2.5 }}>
      <CustomTooltip title={label} describeChild>
        <IconButton
          size="small"
          aria-label={label}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={onClick}
        >
          <Iconify icon={GlobalIcons.cancel} width={16} />
        </IconButton>
      </CustomTooltip>
    </InputAdornment>
  );
}

export default function StudentDirectoryAcademicFilters({
  scope,
  options,
  isLoading,
  disabled,
  allowAllScope = false,
  includeAllClasses = true,
  includeAllDivisions = true,
  children,
  onChange,
}: Props) {
  const mediums =
    options?.mediums.filter(
      (item) => (allowAllScope && !scope.board) || item.parentId === scope.board
    ) ?? [];
  const classes =
    options?.standards.filter(
      (item) =>
        item.parentId === scope.medium ||
        (allowAllScope && !scope.medium && mediums.some((medium) => medium.id === item.parentId))
    ) ?? [];
  const hasSingleClass = scope.classes.length === 1;
  const selectedClass = hasSingleClass ? scope.classes[0] : '';
  const divisions = (options?.divisions ?? []).filter(
    (item) => hasSingleClass && item.parentId === scope.classes[0]
  );
  const showAvailability = Boolean(options) && !disabled && !isLoading;
  const noClasses = showAvailability && Boolean(scope.medium) && classes.length === 0;
  const noDivisions = showAvailability && hasSingleClass && divisions.length === 0;
  const showDivisionHelp = !disabled && !isLoading && scope.ready && !hasSingleClass;
  const selectedDivision = scope.divisions.length === 1 ? scope.divisions[0] : '';
  return (
    <Box sx={studentAcademicFilterRowSx}>
      <CustomSelect
        label="Board"
        value={scope.board || (allowAllScope ? ALL : '')}
        options={
          allowAllScope
            ? [{ id: ALL, name: 'All boards' }, ...(options?.boards ?? [])]
            : (options?.boards ?? [])
        }
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled}
        onChange={(value) =>
          onChange({
            board: value === ALL ? undefined : String(value),
            medium: undefined,
            class: undefined,
            division: undefined,
          })
        }
      />
      <CustomSelect
        label="Medium"
        value={scope.medium || (allowAllScope ? ALL : '')}
        options={allowAllScope ? [{ id: ALL, name: 'All mediums' }, ...mediums] : mediums}
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled || (!allowAllScope && !scope.board)}
        onChange={(value) =>
          onChange({
            medium: value === ALL ? undefined : String(value),
            class: undefined,
            division: undefined,
          })
        }
      />
      <CustomSelect
        label="Class"
        value={selectedClass || (includeAllClasses && !noClasses ? ALL : '')}
        options={
          includeAllClasses && !noClasses ? [{ id: ALL, name: 'All Classes' }, ...classes] : classes
        }
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled || (!allowAllScope && !scope.medium) || noClasses}
        helperText={noClasses ? 'No classes are configured for this medium.' : undefined}
        endAdornment={
          showAvailability && !includeAllClasses && selectedClass ? (
            <ClearFilterAdornment
              label="Clear class filter"
              onClick={() => onChange({ class: undefined, division: undefined })}
            />
          ) : undefined
        }
        onChange={(value) =>
          onChange({ class: value === ALL ? undefined : String(value), division: undefined })
        }
      />
      <CustomSelect
        label="Division"
        value={selectedDivision || (includeAllDivisions && !noDivisions ? ALL : '')}
        options={
          includeAllDivisions && !noDivisions
            ? [{ id: ALL, name: 'All Divisions' }, ...divisions]
            : divisions
        }
        noOptionsMessage="No divisions available"
        labelKey="name"
        valueKey="id"
        isLoading={isLoading}
        disabled={disabled || (!allowAllScope && !scope.medium) || !hasSingleClass || noDivisions}
        helperText={noDivisions ? 'No divisions are configured for this class.' : undefined}
        endAdornment={
          showDivisionHelp ? (
            <InputAdornment position="end" sx={{ mr: 2 }}>
              <InfoTooltipIcon
                label="Division filter help"
                title="Select one class to filter by division."
              />
            </InputAdornment>
          ) : showAvailability && !includeAllDivisions && selectedDivision ? (
            <ClearFilterAdornment
              label="Clear division filter"
              onClick={() => onChange({ division: undefined })}
            />
          ) : undefined
        }
        onChange={(value) => onChange({ division: value === ALL ? undefined : String(value) })}
      />
      {children}
    </Box>
  );
}
