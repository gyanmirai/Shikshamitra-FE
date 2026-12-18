import type { IData, IColumn, IParams } from 'src/components/customizabaleTable/types';
import type {
  GroupAudienceInput,
  GroupAudienceRosterMember,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { useMemo, useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import { useBoolean } from 'src/hooks/use-boolean';
import { formatNumber } from 'src/utils/formate_number';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionHeader } from 'src/components/form-section-card';
import {
  Box,
  Alert,
  Stack,
  Avatar,
  Button,
  Typography,
  Checkbox,
  Tooltip,
  IconButton,
} from '@mui/material';
import { Iconify } from 'src/components/iconify';
import {
  useGetGroupAudienceRosterQuery,
  usePreviewGroupAudienceRosterQuery,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import GroupExtraMemberDialog from './GroupExtraMemberDialog';

import type { INameBased, ISelectedMember } from './type';

type AudienceType = 'all' | 'students' | 'employees';

const MEMBER_TYPES = { all: undefined, students: 0, employees: 1 } as const;
const TYPE_OPTIONS = [
  { value: 'all', label: 'All types' },
  { value: 'students', label: 'Students' },
  { value: 'employees', label: 'Employees' },
];

const getMemberKey = (row: IData) => [row.memberType, row.id].join(':');

const rosterClassDivisionColumn: IColumn = {
  id: 'classDivision',
  label: 'Class / division',
  minWidth: 180,
  filterType: 'string',
  isFilter: true,
  isSort: true,
  cellSx: { overflowWrap: 'anywhere' },
  searchValue: (_, row) => [row.standardName, row.divisionName].filter(Boolean).join(' '),
  render: (_, row) => [row.standardName, row.divisionName].filter(Boolean).join(' / ') || '—',
};

const rosterDesignationColumn: IColumn = {
  id: 'designation',
  label: 'Designation',
  minWidth: 180,
  filterType: 'string',
  isFilter: true,
  isSort: true,
  cellSx: { overflowWrap: 'anywhere' },
  render: (value: string | null | undefined) => value?.trim() || '—',
};

const placementColumn: IColumn = {
  id: 'placement',
  label: 'Class / division or designation',
  minWidth: 160,
  cellSx: { overflowWrap: 'anywhere' },
  render: (_, row) =>
    (row.memberType === 0
      ? [row.standardName, row.divisionName].filter(Boolean).join(' / ')
      : row.designation) || '—',
};

function getColumns(showMemberDetails = false): IColumn[] {
  return [
    {
      id: 'displayName',
      label: 'Name',
      rowHeader: true,
      minWidth: showMemberDetails ? 300 : 184,
      ...(showMemberDetails && { width: '40%' }),
      filterType: 'string',
      isFilter: true,
      isSort: true,
      searchValue: (name, row) =>
        [name, row.identifier, row.grNumber, row.rollNumber].filter(Boolean).join(' '),
      render: (name: string, row) => {
        const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
        const initials =
          parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.[0];
        const grNumber = row.grNumber || row.identifier;
        const identityDetail =
          row.memberType === 0
            ? [grNumber && `GR ${grNumber}`, row.rollNumber && `Roll ${row.rollNumber}`]
                .filter(Boolean)
                .join(' · ')
            : row.identifier
              ? `Code ${row.identifier}`
              : '';
        return (
          <Stack direction="row" alignItems="center" spacing={1}>
            <Avatar
              aria-hidden
              sx={{
                width: 30,
                height: 30,
                bgcolor: 'primary.lighter',
                color: 'primary.dark',
                typography: 'caption',
                flexShrink: 0,
              }}
            >
              {initials?.toUpperCase() || '—'}
            </Avatar>
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle2">{name || '—'}</Typography>
              {identityDetail && (
                <Typography variant="caption" color="text.secondary" component="div">
                  {identityDetail}
                </Typography>
              )}
            </Box>
          </Stack>
        );
      },
    },
    ...(showMemberDetails ? [rosterClassDivisionColumn, rosterDesignationColumn] : [placementColumn]),
    {
      id: 'isDirect',
      label: 'Included by',
      minWidth: showMemberDetails ? 168 : 132,
      filterType: 'enum',
      enumOptions: [
        { value: false, label: 'Rule-based' },
        { value: true, label: 'Direct member' },
      ],
      isFilter: true,
      isSort: true,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      render: (isDirect) => (
        <Label
          color={isDirect ? 'warning' : 'success'}
          variant="soft"
          sx={{ height: 'auto', minHeight: 22, lineHeight: 1.3, whiteSpace: 'normal', py: 0.25 }}
        >
          {isDirect ? 'Direct member' : 'Rule-based'}
        </Label>
      ),
    },
  ];
}

const audienceColumns = getColumns(true);

function AudienceHeading({
  title,
  help,
  count,
  totalLabel = false,
  action,
}: {
  title: string;
  help: string;
  count?: number;
  totalLabel?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <Box sx={{ px: 1.5, pt: 1.25 }}>
      <FormSectionHeader
        title={title}
        titleTypographyProps={{ component: 'h3' }}
        icon={GlobalIcons.family}
        iconContainerSize={28}
        iconSize={16}
        descriptionTooltip={help}
        action={
          <Stack direction="row" spacing={1} alignItems="center">
            {count !== undefined && (
              <Label
                role="status"
                color="primary"
                variant="soft"
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatNumber(count)} {totalLabel ? 'total ' : ''}
                {count === 1 ? 'member' : 'members'}
              </Label>
            )}
            {action}
          </Stack>
        }
      />
    </Box>
  );
}

export function GroupAudienceTable({ groupId, active }: { groupId: string; active: boolean }) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [audienceType, setAudienceType] = useState<AudienceType>('all');
  const [filters, setFilters] = useState<IParams['filters']>([]);
  const [sorts, setSorts] = useState<IParams['sorts']>([]);
  const sort = sorts[0];
  const searchPending = searchInput.trim() !== search;
  const { currentData, isFetching, error, refetch } = useGetGroupAudienceRosterQuery(
    {
      id: groupId,
      skipCount: page * rowsPerPage,
      maxResultCount: rowsPerPage,
      search: search || undefined,
      memberType: MEMBER_TYPES[audienceType],
      columnFilters: filters,
      sorting: sort ? `${sort.column} ${sort.direction}` : undefined,
    },
    { skip: !active || searchPending }
  );
  const audienceError = searchPending ? undefined : error;
  const isForbidden = audienceError && 'status' in audienceError && audienceError.status === 403;
  const result = searchPending || audienceError ? undefined : currentData;

  return (
    <CustomizableTable
      variant="embedded"
      tableId="group-audience-roster"
      tableTitle="All audience"
      headerContent={
        <AudienceHeading
          title="All Audience"
          help="Everyone currently included by the group's rules or added directly."
          count={result?.totalCount}
        />
      }
      data={result?.items ?? []}
      columns={audienceColumns}
      wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
      tableContainerProps={{ sx: { height: 1 } }}
      getRowKey={getMemberKey}
      isLoading={searchPending || (isFetching && !currentData)}
      isRefreshing={isFetching && Boolean(currentData)}
      errorContent={
        audienceError && (
          <Alert
            severity={isForbidden ? 'warning' : 'error'}
            action={
              isForbidden ? undefined : (
                <Button
                  color="inherit"
                  size="small"
                  startIcon={<Iconify icon={GlobalIcons.refresh} />}
                  onClick={refetch}
                >
                  Retry
                </Button>
              )
            }
          >
            {isForbidden
              ? 'You do not have access to this audience.'
              : 'Unable to load the audience.'}
          </Alert>
        )
      }
      noDataText="This group has no audience members."
      isFilter
      showColumns={false}
      showExport={false}
      showFullScreen={false}
      serverSideFilter
      filters={filters}
      onServerFilter={(nextFilters) => {
        setFilters(nextFilters);
        setPage(0);
      }}
      serverSideSort
      serverSideSortMode="single"
      sorts={sorts}
      onServerSort={(_, nextSorts) => {
        setSorts(nextSorts);
        setPage(0);
      }}
      searchFieldProps={{
        placeholder: 'Search by name or ID',
        inputProps: { 'aria-label': 'Search audience', maxLength: 150 },
        sx: { flex: '1 1 124px', minWidth: 0 },
      }}
      serverSideSearch
      searchTerm={searchInput}
      onSearchInputChange={setSearchInput}
      onServerSearch={(value) => {
        const term = value.trim();
        if (term === search) return;
        setSearch(term);
        setPage(0);
      }}
      toolbarFilters={
        <CustomSelect
          size="small"
          label="Audience type"
          value={audienceType}
          options={TYPE_OPTIONS}
          formControlProps={{ sx: { flex: '0 0 128px' } }}
          sx={{ typography: 'body2' }}
          onChange={(value) => {
            setAudienceType(value as AudienceType);
            setPage(0);
          }}
        />
      }
      externalFiltersActive={audienceType !== 'all'}
      onClearCriteria={() => {
        setAudienceType('all');
        setSearchInput('');
        setSearch('');
        setFilters([]);
        setPage(0);
      }}
      serverSidePagination
      page={page}
      rowsPerPage={rowsPerPage}
      rowsPerPageOptions={[10, 25, 50, 100]}
      maxServerRowsPerPage={100}
      totalCount={result?.totalCount}
      onServerPagination={(nextPage, nextRowsPerPage) => {
        setPage(nextPage - 1);
        setRowsPerPage(nextRowsPerPage);
      }}
    />
  );
}

const directColumns = getColumns();
export function GroupMatchingMembersTable({
  academicYearId,
  memberType,
  ruleBased,
  hasRules,
  hasIncompleteRules,
  excludedStudentIds,
  excludedEmployeeIds,
  directMembers,
  onChangeMembership,
  onChangeMembershipBatch,
  onAddMembers,
  onRemoveMember,
}: {
  academicYearId: string;
  memberType: 0 | 1;
  ruleBased: GroupAudienceInput['ruleBased'];
  hasRules: boolean;
  hasIncompleteRules: boolean;
  excludedStudentIds: string[];
  excludedEmployeeIds: string[];
  directMembers: ISelectedMember[];
  onChangeMembership: (id: string, memberType: 0 | 1, included: boolean) => void;
  onChangeMembershipBatch: (ids: string[], memberType: 0 | 1, included: boolean) => void;
  onAddMembers: (members: GroupAudienceRosterMember[]) => void;
  onRemoveMember: (id: string, memberType: 0 | 1, isDirect: boolean) => void;
}) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [ready, setReady] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const extraMember = useBoolean();
  const memberLabel = memberType === 0 ? 'students' : 'employees';
  const visibleExcludedIds = memberType === 0 ? excludedStudentIds : excludedEmployeeIds;

  const directRows: GroupAudienceRosterMember[] = directMembers
    .filter((member) => member.memberType === memberType)
    .map((member) => ({
      id: member.memberId,
      memberType,
      displayName:
        member.displayName || (memberType === 0 ? 'Unavailable student' : 'Unavailable employee'),
      identifier: member.identifier || member.employeeCode,
      rollNumber: member.rollNumber,
      standardName: member.standardName,
      divisionName: member.divisionName,
      designation: member.designation || member.roleName,
      isDirect: true,
    }));
  const searchTerms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matchingExtraCount = directRows.filter((row) => {
    const text = [row.displayName, row.identifier, row.rollNumber]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return searchTerms.every((term) => text.includes(term));
  }).length;
  // Direct members stay in their own table. This query contains only rule matches.
  const offset = page * rowsPerPage;
  const searchPending = searchInput.trim() !== search;
  const canPreview = hasRules && !hasIncompleteRules;
  useEffect(() => {
    if (!canPreview) return undefined;
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, [canPreview]);

  const { currentData, isFetching, error, refetch } = usePreviewGroupAudienceRosterQuery(
    {
      academicYearId,
      ruleBased,
      memberType,
      skipCount: offset,
      maxResultCount: rowsPerPage,
      search: search || undefined,
      // The roster displays excluded rule matches so their checkboxes can be reselected.
      // Direct members are listed in a separate table and should not appear here.
      excludedStudentIds: directRows.filter((row) => row.memberType === 0).map(({ id }) => id),
      excludedEmployeeIds: directRows.filter((row) => row.memberType === 1).map(({ id }) => id),
    },
    { skip: !canPreview || !ready || searchPending }
  );
  const result = canPreview && !error && !searchPending ? currentData : undefined;
  const matchingCount = canPreview && !result ? undefined : (result?.totalCount ?? 0);
  const total = matchingCount === undefined ? undefined : matchingCount + matchingExtraCount;
  const rows = searchPending ? [] : (result?.items ?? []);
  const forbidden = error && 'status' in error && error.status === 403;
  const includedVisibleCount = rows.filter((row) => !visibleExcludedIds.includes(row.id)).length;
  const allVisibleIncluded = rows.length > 0 && includedVisibleCount === rows.length;
  const someVisibleIncluded = includedVisibleCount > 0 && includedVisibleCount < rows.length;
  const selectVisibleRows = (included: boolean) => {
    onChangeMembershipBatch(
      rows.map(({ id }) => id),
      memberType,
      included
    );
  };
  const nameColumn: IColumn = {
    id: 'displayName',
    label: 'Name',
    rowHeader: true,
    minWidth: 190,
    searchValue: (name, row) =>
      [name, row.identifier, row.grNumber, row.rollNumber].filter(Boolean).join(' '),
    render: (name: string, row) => {
      const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
      const initials = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.[0];
      const identityDetail =
        memberType === 0
          ? [
              (row.grNumber || row.identifier) && `GR ${row.grNumber || row.identifier}`,
              row.rollNumber && `Roll ${row.rollNumber}`,
            ]
              .filter(Boolean)
              .join(' · ')
          : row.identifier
            ? `Code ${row.identifier}`
            : '';
      return (
        <Stack direction="row" alignItems="center" spacing={1}>
          <Avatar
            aria-hidden
            sx={{
              width: 30,
              height: 30,
              bgcolor: 'primary.lighter',
              color: 'primary.dark',
              typography: 'caption',
            }}
          >
            {initials?.toUpperCase() || '—'}
          </Avatar>
          <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle2">{name || '—'}</Typography>
            {identityDetail && (
              <Typography variant="caption" color="text.secondary" component="div">
                {identityDetail}
              </Typography>
            )}
          </Box>
        </Stack>
      );
    },
  };
  const classDivisionColumn: IColumn = {
    id: 'classDivision',
    label: 'Class / Division',
    minWidth: 130,
    searchValue: (_, row) => [row.standardName, row.divisionName].filter(Boolean).join(' '),
    render: (_, row) => [row.standardName, row.divisionName].filter(Boolean).join(' / ') || '—',
  };
  const designationColumn: IColumn = {
    id: 'designation',
    label: 'Designation',
    minWidth: 130,
    render: (value: string | null | undefined) => value || '—',
  };
  const matchingColumns: IColumn[] = [
    {
      id: 'include',
      label: '',
      width: 56,
      isSort: false,
      isFilter: false,
      renderColumn: () => (
        <Checkbox
          size="small"
          checked={allVisibleIncluded}
          indeterminate={someVisibleIncluded}
          disabled={rows.length === 0}
          inputProps={{ 'aria-label': `Select all visible ${memberLabel}` }}
          onChange={(_, included) => selectVisibleRows(included)}
        />
      ),
      render: (_value, row) => (
        <Checkbox
          size="small"
          checked={!visibleExcludedIds.includes(row.id)}
          inputProps={{ 'aria-label': `Include ${row.displayName}` }}
          onChange={(_, included) => onChangeMembership(row.id, memberType, included)}
        />
      ),
    },
    nameColumn,
    ...(memberType === 0 ? [classDivisionColumn] : [designationColumn]),
  ];
  const extraColumns: IColumn[] = [
    nameColumn,
    ...(memberType === 0 ? [classDivisionColumn] : [designationColumn]),
    {
      id: 'action',
      label: 'Actions',
      align: 'left',
      width: 76,
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      render: (_, row) => (
        <Tooltip title="Remove extra member">
          <IconButton
            size="small"
            color="error"
            aria-label={`Remove ${row.displayName} from extra members`}
            sx={{ width: 32, height: 32 }}
            onClick={() => onRemoveMember(row.id, memberType, true)}
          >
            <Iconify icon={GlobalIcons.delete} width={18} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <CustomizableTable
          variant="embedded"
          tableId={`group-matching-members-${memberType}`}
          tableTitle="Matching members"
          headerContent={
            <AudienceHeading
              title={`Matching ${memberType === 0 ? 'Students' : 'Employees'}`}
              help={`Total includes rule matches and extra ${memberLabel}. This table lists rule matches; the header checkbox selects the visible rows.`}
              count={total}
              totalLabel
            />
          }
          wrapperProps={{ sx: { height: { xs: 380, lg: 440 }, minHeight: 0 } }}
          data={rows}
          columns={matchingColumns}
          getRowKey={getMemberKey}
          isLoading={
            rows.length === 0 &&
            (searchPending || (canPreview && (!ready || (isFetching && !currentData))))
          }
          isRefreshing={canPreview && isFetching && rows.length > 0}
          errorContent={
            error && (
              <Alert
                severity={forbidden ? 'warning' : 'error'}
                action={
                  forbidden ? undefined : (
                    <Button
                      color="inherit"
                      size="small"
                      startIcon={<Iconify icon={GlobalIcons.refresh} />}
                      onClick={refetch}
                    >
                      Retry
                    </Button>
                  )
                }
              >
                {forbidden
                  ? 'You do not have access to these audience results.'
                  : 'Unable to load matching members.'}
              </Alert>
            )
          }
          noDataText={
            hasIncompleteRules
              ? 'Complete or remove unfinished rules to see matching members.'
              : search
                ? 'No members match your search.'
                : canPreview
                  ? 'No members match the current filters.'
                  : `Choose criteria to see matching ${memberLabel}.`
          }
          showColumns={false}
          showExport={false}
          showFullScreen={false}
          isFilter={false}
          isSearch
          searchFieldProps={{
            placeholder: 'Search by name or ID',
            disabled: !canPreview,
            inputProps: { 'aria-label': 'Search matching members', maxLength: 150 },
          }}
          serverSideSearch
          searchTerm={searchInput}
          onSearchInputChange={setSearchInput}
          onServerSearch={(value) => {
            const term = value.trim();
            if (term !== search) {
              setSearch(term);
              setPage(0);
            }
          }}
          isPagination={canPreview && (matchingCount ?? 0) > rowsPerPage}
          serverSidePagination
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10, 25, 50]}
          maxServerRowsPerPage={50}
          totalCount={matchingCount}
          onServerPagination={(nextPage, nextRowsPerPage) => {
            setPage(nextPage - 1);
            setRowsPerPage(nextRowsPerPage);
          }}
        />
        <CustomizableTable
          variant="embedded"
          tableId={`group-extra-members-${memberType}`}
          tableTitle={`Extra ${memberType === 0 ? 'students' : 'employees'}`}
          headerContent={
            <AudienceHeading
              title={`Extra ${memberType === 0 ? 'Students' : 'Employees'}`}
              help="People added individually to this group. Remove extra members from this table."
              count={directRows.length}
              action={
                <Button
                  size="small"
                  variant="contained"
                  color="inherit"
                  onClick={extraMember.onTrue}
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  sx={{
                    color: 'common.white',
                    bgcolor: 'common.black',
                    '&:hover': { bgcolor: 'grey.900' },
                  }}
                >
                  Extra member
                </Button>
              }
            />
          }
          wrapperProps={{ sx: { height: { xs: 380, lg: 440 }, minHeight: 0 } }}
          data={directRows}
          columns={extraColumns}
          getRowKey={getMemberKey}
          noDataText={`No extra ${memberLabel} added.`}
          isFilter={false}
          isSearch={false}
          showToolbar={false}
          showColumns={false}
          showExport={false}
          showFullScreen={false}
          isPagination={directRows.length > 10}
          isShowedDense={false}
        />
      </Box>
      {extraMember.value && (
        <GroupExtraMemberDialog
          academicYearId={academicYearId}
          memberType={memberType}
          onClose={extraMember.onFalse}
          onSave={(members) => {
            onAddMembers(members);
            setPage(0);
            setSearchInput('');
            setSearch('');
            extraMember.onFalse();
          }}
        />
      )}
    </>
  );
}

export function GroupDirectMembersTable({ selection }: { selection: INameBased | null }) {
  const rows = useMemo(() => {
    const members: GroupAudienceRosterMember[] = [
      ...(selection?.students ?? []).map((student): GroupAudienceRosterMember => ({
        id: student.id,
        memberType: 0,
        displayName:
          student.studentName || [student.firstName, student.lastName].filter(Boolean).join(' '),
        identifier: student.grNo == null ? undefined : String(student.grNo),
        standardName: student.standardName,
        divisionName: student.divisionName,
        isDirect: true,
      })),
      ...(selection?.employees ?? []).map((employee): GroupAudienceRosterMember => ({
        id: employee.id,
        memberType: 1,
        displayName:
          employee.employeeName ||
          [employee.firstName, employee.lastName].filter(Boolean).join(' '),
        identifier: employee.employeeCode,
        designation: employee.designation || employee.roleName,
        isDirect: true,
      })),
    ];
    const byId = new Map(members.map((member) => [getMemberKey(member), member]));
    selection?.selectedMembers?.forEach((member) => {
      const { memberType, memberId } = member;
      if (memberType !== 0 && memberType !== 1) return;
      const key = getMemberKey({ memberType, id: memberId });
      if (!byId.has(key)) {
        byId.set(key, {
          id: memberId,
          memberType,
          displayName:
            member.displayName ||
            (memberType === 0 ? 'Unavailable student' : 'Unavailable employee'),
          identifier: member.identifier || member.employeeCode,
          standardName: member.standardName,
          divisionName: member.divisionName,
          designation: member.designation || member.roleName,
          isDirect: true,
        });
      }
    });
    return [...byId.values()];
  }, [selection]);

  return (
    <CustomizableTable
      variant="embedded"
      tableId="group-direct-members"
      tableTitle="Direct members"
      headerContent={
        <AudienceHeading
          title="Direct Members"
          help="Members individually selected when the group was saved."
          count={rows.length}
        />
      }
      getRowKey={getMemberKey}
      columns={directColumns}
      data={rows}
      noDataText="No one was added directly."
      isFilter={false}
      showToolbar={rows.length > 0}
      isPagination={rows.length > 10}
      isShowedDense={false}
      searchFieldProps={{
        placeholder: 'Search by name or ID',
        inputProps: { 'aria-label': 'Search direct members' },
      }}
    />
  );
}
