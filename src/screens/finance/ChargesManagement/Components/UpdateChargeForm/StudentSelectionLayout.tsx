'use client';

import { Iconify } from 'src/components/iconify';
import React, { useId, useMemo, useCallback } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import {
  Box,
  List,
  Stack,
  Paper,
  Checkbox,
  ListItem,
  Skeleton,
  Typography,
  TablePagination,
  FormControlLabel,
} from '@mui/material';

import { toggleFilteredStudents } from './studentFilters';

interface IStudentOption {
  id: string;
  label: string;
  rollNumber?: number;
  grNumber?: string;
  divisionName?: string;
}

interface StudentSelectionLayoutProps {
  students: IStudentOption[];
  selectedStudentIds: string[];
  onSelectionChange: (selectedIds: string[]) => void;
  isLoading?: boolean;
  totalCount?: number;
  matchingStudentIds?: string[];
  page?: number;
  onPageChange?: (page: number) => void;
  disabled?: boolean;
  emptyMessage?: string;
}

/**
 * Student Selection Layout Component
 * Displays the matching students with checkboxes
 * Select All affects every filtered result and preserves other selections
 */
export const StudentSelectionLayout: React.FC<StudentSelectionLayoutProps> = ({
  students,
  selectedStudentIds,
  onSelectionChange,
  isLoading = false,
  totalCount = students.length,
  matchingStudentIds = students.map((student) => student.id),
  page = 0,
  onPageChange,
  disabled = false,
  emptyMessage,
}) => {
  const matchingCountId = useId();
  // Handle individual student selection
  const handleStudentToggle = useCallback(
    (studentId: string) => {
      const isSelected = selectedStudentIds.includes(studentId);
      const newSelection = isSelected
        ? selectedStudentIds.filter((id) => id !== studentId)
        : [...selectedStudentIds, studentId];

      onSelectionChange(newSelection);
    },
    [selectedStudentIds, onSelectionChange]
  );

  // Handle select all toggle
  const handleSelectAllToggle = useCallback(() => {
    onSelectionChange(toggleFilteredStudents(selectedStudentIds, matchingStudentIds));
  }, [matchingStudentIds, selectedStudentIds, onSelectionChange]);

  const selectAllChecked = useMemo(
    () =>
      matchingStudentIds.length > 0 &&
      matchingStudentIds.every((id) => selectedStudentIds.includes(id)),
    [matchingStudentIds, selectedStudentIds]
  );

  const selectAllIndeterminate =
    !selectAllChecked && matchingStudentIds.some((id) => selectedStudentIds.includes(id));

  const currentPage = Math.min(page, Math.max(0, Math.ceil(totalCount / 25) - 1));

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minWidth: 0,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        sx={{ px: 1, borderBottom: 1, borderColor: 'divider' }}
      >
        <FormControlLabel
          sx={{
            m: 0,
            '& .MuiFormControlLabel-label.Mui-disabled': { color: 'text.primary' },
          }}
          label="Select all results"
          control={
            <Checkbox
              size="small"
              checked={selectAllChecked}
              indeterminate={selectAllIndeterminate}
              onChange={handleSelectAllToggle}
              disabled={disabled || isLoading || matchingStudentIds.length === 0}
              slotProps={{ input: { 'aria-describedby': matchingCountId } }}
            />
          }
        />
        <Typography id={matchingCountId} variant="caption" color="text.secondary" align="right">
          {isLoading
            ? 'Loading students…'
            : `${totalCount} matching ${totalCount === 1 ? 'result' : 'results'}`}
        </Typography>
      </Stack>

      <Scrollbar ariaLabel="Available students" sx={{ flex: 1, minHeight: 0 }}>
        {isLoading ? (
          <Stack spacing={1} sx={{ p: 1 }}>
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} variant="rectangular" height={56} sx={{ borderRadius: 1 }} />
            ))}
          </Stack>
        ) : students.length === 0 ? (
          <Box sx={{ py: 3, textAlign: 'center' }}>
            <Iconify icon="solar:user-search-line-duotone" sx={{ fontSize: 40, mb: 1 }} />
            <Typography variant="body2" color="text.secondary">
              {emptyMessage || 'No students available'}
            </Typography>
          </Box>
        ) : (
          <List disablePadding>
            {students.map((student, index) => (
              <ListItem key={student.id} disablePadding divider={index < students.length - 1}>
                <FormControlLabel
                  sx={{
                    m: 0,
                    py: 1,
                    px: 1,
                    width: 1,
                    gap: 1,
                    '&:not(.Mui-disabled):hover': { bgcolor: 'action.hover' },
                    '& .MuiFormControlLabel-label.Mui-disabled': { color: 'text.primary' },
                  }}
                  control={
                    <Checkbox
                      size="small"
                      checked={selectedStudentIds.includes(student.id)}
                      onChange={() => handleStudentToggle(student.id)}
                      disabled={disabled}
                    />
                  }
                  label={
                    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography variant="body2" fontWeight={500}>
                        {student.label}
                      </Typography>
                      <Typography component="div" variant="caption" color="text.secondary">
                        {[
                          student.grNumber && `GR #${student.grNumber}`,
                          student.rollNumber != null && `Roll #${student.rollNumber}`,
                          student.divisionName,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </Typography>
                    </Box>
                  }
                  disableTypography
                />
              </ListItem>
            ))}
          </List>
        )}
      </Scrollbar>
      {totalCount > 25 && (
        <TablePagination
          component="div"
          count={totalCount}
          page={currentPage}
          rowsPerPage={25}
          rowsPerPageOptions={[25]}
          onPageChange={(_event, next) => onPageChange?.(next)}
        />
      )}
    </Paper>
  );
};

export default StudentSelectionLayout;
