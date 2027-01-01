'use client';

import { Iconify } from 'src/components/iconify';
import { hrPaths } from 'src/constants/hr-menus';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import {
  Box,
  Chip,
  Stack,
  Button,
  Select,
  Collapse,
  MenuItem,
  TextField,
  IconButton,
  InputLabel,
  Typography,
  FormControl,
} from '@mui/material';

import { STATUS_OPTIONS } from './attendance-register-model';
import { getEmployeeOptionLabel } from './use-attendance-register';
import { useAttendanceAdjustments } from './use-attendance-adjustments';
import { PAYROLL_STATES, getDefaultFilters, EXCEPTION_FILTERS } from './register-filters';

import type { RegisterEmployeeOption } from './use-attendance-register';

const REGISTER_TABLE_MIN_WIDTH = 1080;
const AttendanceTrackingScreen = () => {
  const { register, queryLocked, openBulk, columns, renderAdjustmentDialog } =
    useAttendanceAdjustments();
  const {
    selectedRows,
    filters,
    shiftMonth,
    setPeriod,
    resetFilters,
    advancedFiltersOpen,
    appliedFilters,
    tableError,
    isFetching,
    data,
    missingYear,
    waitingForYear,
    periodError,
    setFilter,
    changingYear,
    skipRegister,
    isLoading,
  } = register;
  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 0,
      }}
    >
      <CustomBreadcrumbs
        layout="inline"
        action={
          register.canAdjust && (
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon="solar:pen-2-bold" />}
              disabled={!register.canEditRows || !selectedRows.some((row) => row.canEdit)}
              onClick={() => openBulk(selectedRows)}
            >
              Bulk adjust{selectedRows.length ? ` (${selectedRows.length})` : ''}
            </Button>
          )
        }
        heading="Attendance Register"
        description="Review staff attendance and resolve exceptions for the selected period."
        links={[
          { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
          { name: 'Attendance Register' },
        ]}
      />

      <Stack spacing={1} sx={{ px: 1, pb: 1, flexShrink: 0 }}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Stack
            direction="row"
            spacing={0.5}
            alignItems="center"
            role="group"
            aria-label="Register period navigation"
            sx={{ width: { xs: 1, sm: 'auto' }, minWidth: 0 }}
          >
            <CustomTooltip title="Previous month">
              <IconButton
                size="small"
                aria-label="Previous month"
                disabled={queryLocked}
                onClick={() => shiftMonth(-1)}
              >
                <Iconify icon="solar:alt-arrow-left-linear" />
              </IconButton>
            </CustomTooltip>
            <Box sx={{ flex: { xs: 1, sm: '0 0 256px' }, minWidth: 0 }}>
              <CustomDateRangePicker
                label="Register period"
                title="Register Period"
                value={[filters.startDate, filters.endDate]}
                dateFormat="DD-MM-YYYY"
                disabled={queryLocked}
                onChange={setPeriod}
              />
            </Box>
            <CustomTooltip title="Next month">
              <IconButton
                size="small"
                aria-label="Next month"
                disabled={queryLocked}
                onClick={() => shiftMonth(1)}
              >
                <Iconify icon="solar:alt-arrow-right-linear" />
              </IconButton>
            </CustomTooltip>
          </Stack>
          <Button
            size="small"
            color="inherit"
            disabled={queryLocked}
            onClick={() => {
              const defaults = getDefaultFilters();
              setPeriod([defaults.startDate, defaults.endDate]);
            }}
          >
            This month
          </Button>
          <Button
            size="small"
            color="inherit"
            variant={advancedFiltersOpen ? 'soft' : 'outlined'}
            startIcon={<Iconify icon="solar:filter-linear" />}
            aria-expanded={advancedFiltersOpen}
            aria-controls="attendance-register-filters"
            onClick={() => register.setAdvancedFiltersOpen((prev) => !prev)}
          >
            Filters{appliedFilters.length ? ` (${appliedFilters.length})` : ''}
          </Button>
          {!!appliedFilters.length && (
            <Button size="small" color="inherit" disabled={queryLocked} onClick={resetFilters}>
              Reset filters
            </Button>
          )}
          <Typography
            variant="caption"
            role="status"
            aria-live="polite"
            color="text.secondary"
            sx={{ ml: 'auto' }}
          >
            {tableError
              ? 'Attendance could not be loaded'
              : isFetching
                ? data
                  ? 'Refreshing attendance…'
                  : 'Loading attendance…'
                : data
                  ? `${data.totalCount} staff found`
                  : missingYear
                    ? 'Select an academic year'
                    : 'Loading attendance…'}
          </Typography>
        </Stack>
        {periodError && (
          <Typography role="alert" variant="caption" color="error">
            {periodError}
          </Typography>
        )}
        <Collapse in={advancedFiltersOpen} timeout="auto" unmountOnExit>
          <Box
            id="attendance-register-filters"
            role="region"
            aria-label="Attendance register filters"
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
              gap: 1.5,
              py: 0.5,
            }}
          >
            <CustomSelect
              multiple
              isSearch
              size="small"
              fullWidth
              label="Divisions"
              disabled={queryLocked}
              isLoading={register.stagesLoading}
              value={filters.educationMediumStageIds}
              options={register.stages.map((stage) => ({
                value: stage.id,
                label: stage.label,
              }))}
              onChange={(value) =>
                setFilter(
                  'educationMediumStageIds',
                  value.filter((id): id is string => typeof id === 'string')
                )
              }
              renderValue={(value) => (value.length ? `${value.length} selected` : 'All divisions')}
              helperText="All divisions, or any selected academic organization assignment."
            />
            <PaginatedSearchSelect<RegisterEmployeeOption>
              size="small"
              fullWidth
              label="Staff"
              disabled={queryLocked}
              value={register.selectedEmployeeOption}
              fetchOptions={register.fetchStaffOptions}
              getOptionLabel={getEmployeeOptionLabel}
              getOptionKey={(option) => option.id}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              filterOptions={(options) => options}
              onChange={(_event, value) => {
                register.setSelectedEmployeeOption(value);
                setFilter('employeeId', value?.id || '');
              }}
            />

            <FormControl size="small" fullWidth disabled={queryLocked}>
              <InputLabel id="register-group-label">Staff group</InputLabel>
              <Select
                label="Staff group"
                labelId="register-group-label"
                value={filters.employeeGroup}
                onChange={(event) => setFilter('employeeGroup', event.target.value)}
              >
                <MenuItem value="all">All groups</MenuItem>
                <MenuItem value="Teaching">Teaching</MenuItem>
                <MenuItem value="NonTeaching">Non teaching</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth disabled={queryLocked}>
              <InputLabel id="register-status-label">Attendance status</InputLabel>
              <Select
                label="Attendance status"
                labelId="register-status-label"
                value={filters.status}
                onChange={(event) => setFilter('status', event.target.value)}
              >
                <MenuItem value="all">All statuses</MenuItem>
                {STATUS_OPTIONS.map((item) => (
                  <MenuItem key={item.value} value={item.value}>
                    {item.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth disabled={queryLocked}>
              <InputLabel id="register-payroll-label">Payroll state</InputLabel>
              <Select
                label="Payroll state"
                labelId="register-payroll-label"
                value={filters.payrollState}
                onChange={(event) => setFilter('payrollState', event.target.value)}
              >
                {PAYROLL_STATES.map((item) => (
                  <MenuItem key={item.value} value={item.value}>
                    {item.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="Department contains"
              value={register.departmentInput}
              disabled={queryLocked}
              onChange={(event) => register.setDepartmentInput(event.target.value)}
            />
            <CustomSelect
              size="small"
              fullWidth
              label="Staff with exceptions"
              disabled={queryLocked}
              value={filters.exceptionFilter}
              options={EXCEPTION_FILTERS}
              onChange={(value) => {
                const match = EXCEPTION_FILTERS.find((option) => option.value === value);
                if (match) setFilter('exceptionFilter', match.value);
              }}
            />
          </Box>
          <Typography variant="caption" color="text.secondary">
            Criteria combine with search across all pages. Attendance status and payroll state
            narrow the days and totals shown; exceptions match staff within those days. Export
            includes all matching staff.
          </Typography>
        </Collapse>
        {appliedFilters.length > 0 && (
          <Stack
            direction="row"
            gap={0.75}
            flexWrap="wrap"
            useFlexGap
            aria-label="Applied register filters"
          >
            {appliedFilters.map((filter) => (
              <Chip
                key={filter.key}
                size="small"
                label={filter.label}
                onDelete={queryLocked ? undefined : filter.clear}
              />
            ))}
          </Stack>
        )}
      </Stack>

      <CustomizableTable
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        tableId="hr-attendance-register"
        tableTitle="Attendance register"
        onExport={register.exportTable}
        error={tableError}
        onRetry={register.retryTable}
        columns={columns}
        data={register.rows}
        getRowKey={(row) => row.employeeId}
        isLoading={
          waitingForYear ||
          changingYear ||
          (!skipRegister && !tableError && (isLoading || (isFetching && !data)))
        }
        isRefreshing={isFetching && !!data}
        {...register.tableProps}
        serverSide
        serverSidePagination
        totalCount={data?.totalCount || 0}
        serverSideSearch
        searchTerm={filters.search}
        searchFieldProps={{ disabled: queryLocked }}
        paginationDisabled={queryLocked}
        onServerSearch={(search) => setFilter('search', search)}
        page={register.page - 1}
        rowsPerPage={register.pageSize}
        onServerPagination={(nextPage, nextPageSize) => {
          if (queryLocked) return;
          register.setPage(nextPage);
          register.setPageSize(nextPageSize);
          register.setSelectedIds([]);
        }}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{
          sx: {
            // Size expanded day tables against the visible register, even when staff columns overflow.
            containerType: 'inline-size',
            height: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'auto',
            '& .simplebar-content-wrapper': {
              overflowX: 'auto !important',
              overflowY: 'auto !important',
            },
            '& .simplebar-content': {
              minWidth: '100%',
            },
            '& .MuiTableHead-root .MuiTableRow-root > .MuiTableCell-root:first-of-type': {
              width: 44,
              minWidth: 44,
              px: 0.5,
              textAlign: 'center',
            },
            '& .MuiTableBody-root .MuiTableRow-root > .MuiTableCell-root:first-of-type': {
              width: 44,
              minWidth: 44,
              px: 0.5,
              textAlign: 'center',
            },
            '& .MuiTableBody-root .MuiTableCell-root[colspan]': {
              px: 0,
              py: 0,
            },
            '& .MuiTableBody-root .MuiTableCell-root[colspan] .MuiCollapse-root > .MuiBox-root': {
              m: 0,
            },
            '& .MuiTable-root': {
              minWidth: REGISTER_TABLE_MIN_WIDTH,
              width: '100%',
              tableLayout: 'auto',
            },
          },
        }}
        noDataText={
          missingYear ? (
            'Select an academic year to view attendance.'
          ) : (
            <Stack spacing={1} alignItems="center">
              <Typography>No staff attendance matches this period and filters.</Typography>
              <Button size="small" onClick={resetFilters}>
                Reset filters
              </Button>
            </Stack>
          )
        }
      />

      {(queryLocked || (register.canAdjust && register.selectableDayRows.length > 0)) && (
        <>
          {renderAdjustmentDialog(false)}
          {renderAdjustmentDialog(true)}
        </>
      )}
    </Box>
  );
};

export default AttendanceTrackingScreen;
