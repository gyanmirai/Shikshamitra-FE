import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import type { RootState } from 'src/redux/store';
import type { CheckboxProps } from '@mui/material/Checkbox';
import type { IData, IParams } from 'src/components/customizabaleTable/types';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { Stack, Alert, Paper, Button, Checkbox, Typography } from '@mui/material';
import { useAssignmentStudentsQuery } from 'src/redux/finance/studentFeeAssignment';
import FinanceClassDivisionFilter from 'src/screens/finance/components/FinanceClassDivisionFilter';
import FinanceAcademicContextFilter from 'src/screens/finance/components/FinanceAcademicContextFilter';
import {
  serializeFinanceTableFilters,
  unassignedFeeStructureFilter,
} from 'src/screens/finance/components/financeTableQuery';
import {
  ALL_CLASS_OPTION,
  ALL_DIVISION_OPTION,
  useFinanceAcademicFilters,
} from 'src/screens/finance/hooks/useFinanceAcademicFilters';

import { assignmentSelectionGroup, assignmentSelectionBlocker } from './assignmentSelection';

import type { IFeeStructureData, IFeeStructureTableProps } from './type';

function SelectionCheckbox({ reason, ...props }: CheckboxProps & { reason?: string }) {
  if (!reason) return <Checkbox {...props} />;
  return (
    <CustomTooltip title={reason} describeChild arrow>
      <span
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Disabled inputs cannot receive focus; this anchor exposes their tooltip to keyboard users.
        tabIndex={0}
        role="group"
        aria-label={`Selection unavailable: ${reason}`}
        style={{ display: 'inline-flex' }}
      >
        <Checkbox {...props} inputProps={{ ...props.inputProps, 'aria-description': reason }} />
      </span>
    </CustomTooltip>
  );
}

export default function FeeStructureAssignTable({
  onAssignStructure,
  onEdit,
  onHistory,
  onBulkAssign,
  feeHeadId,
  unassignedOnly,
}: IFeeStructureTableProps & { feeHeadId?: string; unassignedOnly?: boolean }) {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canView = hasGrantedPermission(
    permissions,
    `${financePermissions.fees.structureAssign}.View`
  );
  const canAssign = hasGrantedPermission(
    permissions,
    `${financePermissions.fees.structureAssign}.Add`
  );
  const canStopOptionalService = hasGrantedPermission(
    permissions,
    `${financePermissions.fees.structureAssign}.StopOptionalService`
  );
  const canEdit = hasGrantedPermission(
    permissions,
    `${financePermissions.fees.structureAssign}.OverridePolicies`
  );
  const canChangeVariableFees =
    canAssign &&
    hasGrantedPermission(
      permissions,
      financePermissions.policies.prorationPolicyActions.overrideChargePeriod
    );
  const context = useFinanceAcademicFilters();
  const [pagination, setPagination] = useState({ page: 1, scope: '' });
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<IParams['filters']>([]);
  const [sorts, setSorts] = useState<IParams['sorts']>([]);
  const [selected, setSelected] = useState<IFeeStructureData[]>([]);
  const standardId =
    context.selectedStandardId === ALL_CLASS_OPTION.id
      ? undefined
      : context.selectedStandardId || undefined;
  const divisionId =
    context.selectedDivisionId === ALL_DIVISION_OPTION.id
      ? undefined
      : context.selectedDivisionId || undefined;
  const scope = JSON.stringify([
    currentYear?.id,
    feeHeadId,
    unassignedOnly,
    standardId,
    divisionId,
    context.selectedBoard,
    context.selectedMedium,
    search,
    filters,
    sorts,
  ]);
  const page = pagination.scope === scope ? pagination.page : 1;
  const query = useAssignmentStudentsQuery(
    {
      academicYearId: currentYear?.id ?? '',
      feeHeadId,
      standardId,
      divisionId,
      boardId: context.selectedBoard,
      educationMediumId: context.selectedMedium,
      search,
      filters: serializeFinanceTableFilters([
        ...filters,
        ...(unassignedOnly ? [unassignedFeeStructureFilter] : []),
      ]),
      sortBy: sorts[0]?.column,
      sortOrder: sorts[0]?.direction,
      skipCount: (page - 1) * pageSize,
      maxResultCount: pageSize,
    },
    { skip: !currentYear?.id || !canView || !context.isReady, refetchOnMountOrArgChange: true }
  );
  useEffect(() => {
    setPagination({ page: 1, scope });
    setSelected([]);
  }, [scope]);
  useEffect(() => {
    if (!query.currentData) return;
    const eligibleGroups = new Map(
      query.currentData.items.map(
        (student) => [student.studentId, assignmentSelectionGroup(student)] as const
      )
    );
    setSelected((previous) => {
      const next = previous.filter((student) => {
        const latestGroup = eligibleGroups.get(student.studentId);
        return latestGroup !== undefined && latestGroup === assignmentSelectionGroup(student);
      });
      return next.length === previous.length ? previous : next;
    });
  }, [query.currentData]);
  const rows = (query.currentData?.items ?? []).map((student) => ({
    ...student,
    id: student.enrollmentId,
  }));
  const assignmentMetrics = [
    ['Matching students', query.currentData?.totalCount],
    ['Assigned on this page', query.currentData?.items.filter((student) => student.isFeeStructureAssigned).length],
    ['Unassigned on this page', query.currentData?.items.filter((student) => !student.isFeeStructureAssigned).length],
  ] as const;
  const selectionGroup = selected[0] ? assignmentSelectionGroup(selected[0]) : undefined;
  const eligible = rows.filter((row) => {
    const group = assignmentSelectionGroup(row);
    return group && (!selectionGroup || group === selectionGroup);
  });
  const bulkEditing = selectionGroup != null && selectionGroup !== 'unassigned';
  // Always derive the action payload from the latest enrollment state. A refresh
  // can mark a previously selected student assigned before effect cleanup runs.
  const selectedEligible = eligible.filter((row) =>
    selected.some(
      (student) =>
        student.studentId === row.studentId &&
        assignmentSelectionGroup(student) === assignmentSelectionGroup(row)
    )
  );
  return (
    <Stack sx={{ flex: 1, minHeight: 0, gap: 1 }}>
      {canView && (
        <FinanceInsights
          inHeader
          title="Structure Assignment Insights"
          description="Matching students reflect the active filters. Assignment coverage is for students on the current page."
          guidance={!currentYear?.id || !context.isReady ? 'Select an academic year, board and medium to view assignment insights.' : undefined}
          loading={query.isFetching && !query.currentData}
          error={query.isError}
          onRetry={query.refetch}
          counts={assignmentMetrics}
          comparison={{ title: 'Assignment Coverage on This Page', counts: assignmentMetrics.slice(1) }}
        />
      )}
      {unassignedOnly && (
        <Alert
          severity="info"
          action={
            <Button component={Link} size="small" color="inherit" href={financePaths.fees.structureAssign}>
              Clear filter
            </Button>
          }
        >
          Showing students without a fee structure
        </Alert>
      )}
      {feeHeadId && (
        <Alert
          severity="info"
          action={
            <Button size="small" href={financePaths.fees.structureAssign}>
              Clear fee head filter
            </Button>
          }
        >
          Showing students assigned this fee head in the selected academic year and scope. Open an
          assignment to review its fee breakdown.
        </Alert>
      )}
      <Paper variant="outlined" sx={{ p: 1, borderRadius: 2, flexShrink: 0 }}>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
          <FinanceAcademicContextFilter
            boards={context.boards}
            mediums={context.mediums}
            selectedBoard={context.selectedBoard}
            selectedMedium={context.selectedMedium}
            onBoardChange={context.setSelectedBoard}
            onMediumChange={context.setSelectedMedium}
            isLoading={context.academicOptionsLoading}
            selectSx={{ width: { xs: 'calc(50% - 4px)', sm: '100%' }, maxWidth: 180 }}
          />
          <FinanceClassDivisionFilter
            classOptions={context.classOptions}
            divisionOptions={context.divisionOptions}
            selectedStandardId={context.selectedStandardId}
            selectedDivisionId={context.selectedDivisionId}
            isDivisionDisabled={context.isDivisionDisabled}
            onClassChange={context.setSelectedStandardId}
            onDivisionChange={context.setSelectedDivisionId}
            classesLoading={context.classesLoading}
            selectSx={{ width: { xs: 'calc(50% - 4px)', sm: '100%' }, maxWidth: 180 }}
          />
        </Stack>
      </Paper>
      {selectedEligible.length > 0 && canAssign && standardId && (
        <Paper variant="outlined" sx={{ p: 1, borderRadius: 2, flexShrink: 0 }}>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="flex-end"
            useFlexGap
            flexWrap="wrap"
          >
            <Typography variant="body2" color="text.secondary" aria-live="polite">
              {selectedEligible.length} student{selectedEligible.length === 1 ? '' : 's'} selected
            </Typography>
            <Button
              size="small"
              startIcon={
                <Iconify
                  icon={bulkEditing ? GlobalIcons.edit : 'mdi:account-multiple-plus-outline'}
                />
              }
              variant="contained"
              disabled={query.isFetching}
              onClick={() => onBulkAssign?.(selectedEligible, standardId ?? '')}
            >
              {bulkEditing ? 'Edit fee structures' : 'Assign structure'}
            </Button>
            <Button size="small" onClick={() => setSelected([])}>
              Clear selection
            </Button>
          </Stack>
        </Paper>
      )}
      <CustomizableTable
        tableId="fee-structure-assignment"
        tableTitle="Student fee structure assignments"
        isLoading={query.isFetching && !query.currentData}
        data={rows}
        rowProps={(row) => ({
          'data-assignment-status': row.isFeeStructureAssigned ? 'assigned' : 'unassigned',
        })}
        noDataText="No enrolled students in this academic context"
        errorContent={
          query.isError ? (
            <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
              Student assignments could not be loaded. Try again or clear the filters.
            </Alert>
          ) : undefined
        }
        wrapperProps={{ sx: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } }}
        tableContainerProps={{
          sx: { height: '100%', '& .MuiTableCell-body': { verticalAlign: 'middle' } },
          'aria-label': 'Student fee structure assignments',
        }}
        serverSidePagination
        maxServerRowsPerPage={100}
        page={page - 1}
        rowsPerPage={pageSize}
        totalCount={query.currentData?.totalCount ?? 0}
        onServerPagination={(nextPage, size) => {
          setPagination({ page: nextPage, scope });
          setPageSize(size);
          setSelected([]);
        }}
        serverSideSearch
        searchTerm={search}
        serverSideFilter
        serverSideSort
        serverSideSortMode="single"
        filters={filters}
        sorts={sorts}
        onServerFilter={setFilters}
        onServerSort={(_column, nextSorts) => setSorts(nextSorts)}
        searchFieldProps={{
          placeholder: 'Search',
          label: '',
          inputProps: { 'aria-label': 'Search students by name, roll number or GR number' },
        }}
        onServerSearch={(value) => setSearch(value)}
        columns={[
          ...(canAssign
            ? [
                {
                  id: 'select',
                  label: '',
                  width: 64,
                  sticky: true,
                  stickyPosition: 'left' as const,
                  isSort: false,
                  isFilter: false,
                  excludeFromExport: true,
                  renderColumn: () => (
                    <SelectionCheckbox
                      reason={
                        query.isFetching
                          ? 'Student information is refreshing.'
                          : !standardId
                            ? 'Select a class before selecting students.'
                            : !eligible.length
                              ? 'No eligible students are available on this page.'
                              : undefined
                      }
                      inputProps={{
                        'aria-label': 'Select eligible students on this page',
                        'aria-checked':
                          selectedEligible.length > 0 && selectedEligible.length < eligible.length
                            ? 'mixed'
                            : eligible.length > 0 && selectedEligible.length === eligible.length,
                      }}
                      checked={eligible.length > 0 && selectedEligible.length === eligible.length}
                      indeterminate={
                        selectedEligible.length > 0 && selectedEligible.length < eligible.length
                      }
                      disabled={!standardId || query.isFetching || eligible.length === 0}
                      onChange={(_, checked) => {
                        const group = selectionGroup ?? assignmentSelectionGroup(eligible[0]);
                        setSelected(
                          checked
                            ? eligible.filter((row) => assignmentSelectionGroup(row) === group)
                            : []
                        );
                      }}
                    />
                  ),
                  render: (_value: unknown, rawRow: IData) => {
                    const row = rawRow as IFeeStructureData & { isActive?: boolean };
                    return (
                      <SelectionCheckbox
                        reason={
                          query.isFetching
                            ? 'Student information is refreshing.'
                            : !standardId
                              ? 'Select a class before selecting students.'
                              : assignmentSelectionBlocker(row, selectionGroup)
                        }
                        inputProps={{
                          'aria-label': `Select ${row.studentName}`,
                          ...(row.isFeeStructureAssigned && {
                            'aria-description': row.canEditStructure
                              ? 'Unpaid fee assignment; select students with the same structure and revision.'
                              : row.structureEditBlocker || 'Fees already assigned',
                          }),
                        }}
                        checked={selectedEligible.some((s) => s.studentId === row.studentId)}
                        disabled={
                          !standardId ||
                          query.isFetching ||
                          !eligible.some((student) => student.studentId === row.studentId)
                        }
                        onChange={(_, checked) => {
                          if (
                            !standardId ||
                            query.isFetching ||
                            !eligible.some((student) => student.studentId === row.studentId)
                          )
                            return;
                          setSelected((previous) =>
                            checked
                              ? [...previous.filter((s) => s.studentId !== row.studentId), row]
                              : previous.filter((s) => s.studentId !== row.studentId)
                          );
                        }}
                      />
                    );
                  },
                },
              ]
            : []),
          {
            id: 'studentName',
            label: 'Student (GR No.)',
            width: 220,
            minWidth: 180,
            align: 'left',
            sticky: true,
            stickyPosition: 'left',
            stickyOnMobile: false,
            isSort: true,
            isFilter: true,
            filterType: 'string',
            render: (value: unknown, rawRow: IData) => (
              <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {value ? String(value) : '—'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  GR No.: {rawRow.grNumber ? String(rawRow.grNumber) : '—'}
                </Typography>
              </Stack>
            ),
          },
          {
            id: 'grNumber',
            label: 'GR No.',
            defaultHidden: true,
            width: 140,
            minWidth: 130,
            align: 'left',
            isFilter: true,
            isSort: true,
            filterType: 'string',
            render: (value: unknown) => (value ? String(value) : '—'),
          },
          {
            id: 'standardDivision',
            label: 'Class/Division',
            width: 150,
            minWidth: 140,
            align: 'left',
            isFilter: true,
            isSort: true,
            filterType: 'string',
            render: (value: unknown) => (value ? String(value) : '—'),
          },
          {
            id: 'rollNumber',
            label: 'Roll No.',
            width: 130,
            minWidth: 120,
            align: 'left',
            cellSx: { textAlign: 'left', verticalAlign: 'middle' },
            isFilter: true,
            isSort: true,
            filterType: 'number',
            render: (value: unknown) => (value == null ? '—' : String(value)),
          },
          ...[
            { id: 'boardName', label: 'Board' },
            { id: 'mediumName', label: 'Medium' },
            { id: 'stageName', label: 'Academic Stage' },
            { id: 'className', label: 'Class' },
            { id: 'divisionName', label: 'Division' },
          ].map(({ id, label }) => ({
            id,
            label,
            width: 170,
            minWidth: 150,
            align: 'left' as const,
            isFilter: true,
            isSort: true,
            filterType: 'string' as const,
            defaultHidden: true,
            render: (value: unknown) => (value ? String(value) : '—'),
          })),
          {
            id: 'isActive',
            label: 'Enrollment',
            width: 150,
            minWidth: 140,
            align: 'left',
            isSort: true,
            isFilter: true,
            filterType: 'enum',
            enumOptions: [
              { label: 'Active', value: 0 },
              { label: 'Inactive', value: 1 },
            ],
            render: (value: unknown) => (
              <Label color={value ? 'success' : 'warning'}>{value ? 'Active' : 'Inactive'}</Label>
            ),
          },
          {
            id: 'isFeeStructureAssigned',
            label: 'Assignment',
            width: 160,
            minWidth: 140,
            align: 'left',
            sticky: true,
            stickyPosition: 'right',
            stickyOnMobile: false,
            isSort: true,
            isFilter: true,
            filterType: 'enum',
            enumOptions: [
              { label: 'Assigned', value: 0 },
              { label: 'Unassigned', value: 1 },
            ],
            render: (value: unknown, rawRow: IData) => {
              const row = rawRow as IFeeStructureData;
              const state = row.assignmentState;
              return (
                <Stack spacing={0.5} alignItems="flex-start">
                  <Label
                    color={value ? 'success' : state === 'NeedsAttention' ? 'warning' : 'default'}
                  >
                    {value
                      ? 'Assigned'
                      : state === 'Prepared'
                        ? 'Prepared in admission'
                        : state === 'NeedsAttention'
                          ? 'Needs attention'
                          : state === 'Selected'
                            ? 'Pending finance'
                            : 'Unassigned'}
                  </Label>
                  {Boolean(value) && row.assignmentSource && (
                    <Typography variant="caption" color="text.secondary">
                      {row.assignmentSource === 'Admission' ? 'From admission' : 'From Finance'}
                    </Typography>
                  )}
                </Stack>
              );
            },
          },
          {
            id: 'action',
            label: 'Actions',
            width: 180,
            minWidth: 180,
            align: 'left',
            cellSx: { textAlign: 'left', verticalAlign: 'middle' },
            isSort: false,
            isFilter: false,
            excludeFromExport: true,
            sticky: true,
            stickyPosition: 'right',
            render: (_value: unknown, rawRow: IData) => {
              const row = rawRow as IFeeStructureData & { isActive?: boolean };
              if (['Prepared', 'NeedsAttention'].includes(row.assignmentState ?? '') && canView)
                return (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    disabled={query.isFetching}
                    aria-label={
                      row.assignmentState === 'Prepared'
                        ? `Review prepared fees for ${row.studentName}`
                        : `Review fee assignment issue for ${row.studentName}`
                    }
                    onClick={() => onAssignStructure(row)}
                  >
                    {row.assignmentState === 'Prepared' ? 'Review prepared fees' : 'Review issue'}
                  </Button>
                );
              if (!row.isFeeStructureAssigned && canAssign) {
                const hasAdmissionSelection = row.assignmentState === 'Selected';
                return (
                  <AdaptiveThreeDotsActions
                    directActionLimit={2}
                    actions={[
                      {
                        id: hasAdmissionSelection ? 'edit-admission-selection' : 'assign',
                        icon: hasAdmissionSelection
                          ? GlobalIcons.edit
                          : GlobalIcons.assignFeeStructure,
                        label: hasAdmissionSelection
                          ? 'Edit admission fee selection'
                          : 'Assign fee structure',
                        ariaLabel: hasAdmissionSelection
                          ? `Edit admission fee selection for ${row.studentName}`
                          : `Assign fee structure to ${row.studentName}`,
                        disabled: query.isFetching || !row.isActive,
                        onClick: () => onAssignStructure(row),
                      },
                    ]}
                    sx={{ justifyContent: 'flex-start' }}
                  />
                );
              }
              return row.isFeeStructureAssigned && canView ? (
                <AdaptiveThreeDotsActions
                  directActionLimit={3}
                  mobileDirectActionLimit={2}
                  collapseOnOverflow={false}
                  actions={[
                    {
                      id: 'view',
                      icon: GlobalIcons.eye,
                      label: `View fee structure for ${row.studentName || 'student'}`,
                      disabled: query.isFetching,
                      onClick: () => onAssignStructure(row),
                    },
                    ...((canEdit ||
                      (row.isActive &&
                        (canStopOptionalService ||
                          (canAssign && row.canEditStructure) ||
                          (canChangeVariableFees && row.canChangeVariableFees)))) &&
                    onEdit
                      ? [
                          {
                            id: 'edit',
                            icon: GlobalIcons.edit,
                            label: 'Edit fee structure assignment',
                            ariaLabel: `Edit fee structure assignment for ${row.studentName || 'student'}`,
                            disabled: query.isFetching,
                            onClick: () => onEdit(row),
                          },
                        ]
                      : []),
                    ...(onHistory
                      ? [
                          {
                            id: 'history',
                            icon: GlobalIcons.history,
                            label: `View assignment history for ${row.studentName || 'student'}`,
                            disabled: query.isFetching,
                            onClick: () => onHistory(row),
                          },
                        ]
                      : []),
                  ]}
                  sx={{ justifyContent: 'flex-start' }}
                />
              ) : null;
            },
          },
        ]}
      />
    </Stack>
  );
}
