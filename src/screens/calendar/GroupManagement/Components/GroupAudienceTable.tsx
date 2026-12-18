import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { GroupAudienceInput, GroupAudienceRosterMember } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { useMemo, useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import { useBoolean } from 'src/hooks/use-boolean';
import { formatNumber } from 'src/utils/formate_number';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionHeader } from 'src/components/form-section-card';
import { Box, Alert, Stack, Avatar, Button, Typography, Checkbox, Tooltip, IconButton } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import {
  useGetGroupAudienceRosterQuery,
  usePreviewGroupAudienceRosterQuery,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import GroupExtraMemberDialog from './GroupExtraMemberDialog';

import type { INameBased, ISelectedMember } from './type';

type AudienceType = 'all' | 'students' | 'employees';
export type AudienceRuleLabels = Partial<Record<0 | 1, string>>;

const MEMBER_TYPES = { all: undefined, students: 0, employees: 1 } as const;
const TYPE_OPTIONS = [
  { value: 'all', label: 'All types' },
  { value: 'students', label: 'Students' },
  { value: 'employees', label: 'Employees' },
];

const getMemberKey = (row: IData) => [row.memberType, row.id].join(':');

const memberDetailColumns: IColumn[] = [
  {
    id: 'memberType',
    label: 'Type',
    minWidth: 90,
    render: (type: number) => (type === 0 ? 'Student' : 'Employee'),
  },
  ...[
    { id: 'identifier', label: 'ID', minWidth: 76 },
    { id: 'standardName', label: 'Class', minWidth: 76 },
    { id: 'divisionName', label: 'Division', minWidth: 76 },
    { id: 'designation', label: 'Designation', minWidth: 112 },
    { id: 'mobileNumber', label: 'Mobile number', minWidth: 128 },
    { id: 'email', label: 'Email', minWidth: 160 },
  ].map((column): IColumn => ({
    ...column,
    cellSx: { overflowWrap: 'anywhere' },
    render: (value: string | null | undefined) => value?.trim() || '—',
  })),
];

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

function getColumns(ruleLabels?: AudienceRuleLabels, showMemberDetails = false): IColumn[] {
  return [
    {
      id: 'displayName',
      label: 'Name',
      rowHeader: true,
      minWidth: 184,
      searchValue: (name, row) => [name, row.identifier].filter(Boolean).join(' '),
      render: (name: string, row) => {
        const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
        const initials =
          parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.[0];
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
              {!showMemberDetails && (
                <Typography variant="caption" color="text.secondary" component="div">
                  {row.memberType === 0 ? 'Student' : 'Employee'}
                  {row.identifier && [' · ', row.identifier].join('')}
                </Typography>
              )}
            </Box>
          </Stack>
        );
      },
    },
    ...(showMemberDetails ? memberDetailColumns : [placementColumn]),
    {
      id: 'isDirect',
      label: 'Included by',
      minWidth: 132,
      render: (isDirect, row) => (
        <Label
          color={isDirect ? 'default' : 'success'}
          variant="soft"
          sx={{ height: 'auto', minHeight: 22, lineHeight: 1.3, whiteSpace: 'normal', py: 0.25 }}
        >
          {isDirect ? 'Direct member' : ruleLabels?.[row.memberType === 0 ? 0 : 1] || 'Rule match'}
        </Label>
      ),
    },
  ];
}

function AudienceHeading({
  title,
  help,
  count,
}: {
  title: string;
  help: string;
  count?: number;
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
          count === undefined ? undefined : (
            <Typography role="status" variant="caption" color="text.secondary">
              {formatNumber(count)} {count === 1 ? 'member' : 'members'}
            </Typography>
          )
        }
      />
    </Box>
  );
}

export function GroupAudienceTable({
  groupId,
  ruleLabels,
  active,
}: {
  groupId: string;
  ruleLabels: AudienceRuleLabels;
  active: boolean;
}) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [audienceType, setAudienceType] = useState<AudienceType>('all');
  const columns = useMemo(() => getColumns(ruleLabels, true), [ruleLabels]);
  const searchPending = searchInput.trim() !== search;
  const { currentData, isFetching, error, refetch } = useGetGroupAudienceRosterQuery(
    {
      id: groupId,
      skipCount: page * rowsPerPage,
      maxResultCount: rowsPerPage,
      search: search || undefined,
      memberType: MEMBER_TYPES[audienceType],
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
      columns={columns}
      getRowKey={getMemberKey}
      isLoading={searchPending || (isFetching && !currentData)}
      isRefreshing={isFetching && Boolean(currentData)}
      errorContent={
        audienceError && (
          <Alert
            severity={isForbidden ? 'warning' : 'error'}
            action={
              isForbidden ? undefined : (
                <Button color="inherit" size="small" startIcon={<Iconify icon={GlobalIcons.refresh} />} onClick={refetch}>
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
      isFilter={false}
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
  ruleBased,
  hasRules,
  hasIncompleteRules,
  excludedStudentIds,
  excludedEmployeeIds,
  directMembers,
  isSelectingStudents,
  onChangeMembership,
  onSelectStudents,
  onAddMembers,
  onRemoveMember,
}: {
  academicYearId: string;
  ruleBased: GroupAudienceInput['ruleBased'];
  hasRules: boolean;
  hasIncompleteRules: boolean;
  excludedStudentIds: string[];
  excludedEmployeeIds: string[];
  directMembers: ISelectedMember[];
  isSelectingStudents: boolean;
  onChangeMembership: (id: string, memberType: 0 | 1, included: boolean) => void;
  onSelectStudents: (included: boolean) => void;
  onAddMembers: (members: GroupAudienceRosterMember[]) => void;
  onRemoveMember: (id: string, memberType: 0 | 1, isDirect: boolean) => void;
}) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [ready, setReady] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const extraMember = useBoolean();

  const directRows: GroupAudienceRosterMember[] = directMembers.map((member) => ({
    id: member.memberId,
    memberType: member.memberType === 0 ? 0 : 1,
    displayName: member.displayName || (member.memberType === 0 ? 'Unavailable student' : 'Unavailable employee'),
    identifier: member.identifier || member.employeeCode,
    rollNumber: member.rollNumber,
    standardName: member.standardName,
    divisionName: member.divisionName,
    designation: member.designation || member.roleName,
    isDirect: true,
  }));
  const searchTerms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const filteredDirect = directRows.filter((row) => {
    const text = [row.displayName, row.identifier, row.rollNumber].filter(Boolean).join(' ').toLowerCase();
    return searchTerms.every((term) => text.includes(term));
  });

  // Direct members appear first. Request only the rule matches needed to fill the rest of the page.
  const offset = page * rowsPerPage;
  const directPage = filteredDirect.slice(offset, offset + rowsPerPage);
  const remaining = rowsPerPage - directPage.length;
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
      skipCount: Math.max(0, offset - filteredDirect.length),
      maxResultCount: Math.max(1, remaining),
      search: search || undefined,
      // The roster displays excluded rule matches so their checkboxes can be reselected.
      // Exclude direct IDs here only to prevent duplicate rows in the combined table.
      excludedStudentIds: directRows.filter((row) => row.memberType === 0).map(({ id }) => id),
      excludedEmployeeIds: directRows.filter((row) => row.memberType === 1).map(({ id }) => id),
    },
    { skip: !canPreview || !ready || searchPending }
  );
  const result = canPreview && !error && !searchPending ? currentData : undefined;
  const total = canPreview && !result ? undefined : filteredDirect.length + (result?.totalCount ?? 0);
  const rows = searchPending ? [] : [...directPage, ...(result?.items.slice(0, remaining) ?? [])];
  const forbidden = error && 'status' in error && error.status === 403;
  const canSelectStudents = !hasIncompleteRules && Boolean(
    ruleBased.divisionIds.length || ruleBased.studentFilters.length ||
    directRows.some((member) => member.memberType === 0)
  );

  return (
    <>
      <CustomizableTable
        variant="embedded"
        tableId="group-matching-members"
        tableTitle="Matching members"
        headerContent={
          <AudienceHeading
            title="Matching Members"
            help="Checked members are included when you save. Select all students and Clear students apply across every page."
            count={total}
          />
        }
        data={rows}
        columns={[
          {
            id: 'include',
            label: 'Include',
            width: 76,
            isSort: false,
            isFilter: false,
            render: (_, row) => {
              const excluded = row.memberType === 0 ? excludedStudentIds : excludedEmployeeIds;
              return (
                <Checkbox
                  size="small"
                  checked={!excluded.includes(row.id)}
                  disabled={isSelectingStudents}
                  inputProps={{ 'aria-label': `Include ${row.displayName}` }}
                  onChange={(_, included) => onChangeMembership(row.id, row.memberType, included)}
                />
              );
            },
          },
          ...directColumns,
          {
            id: 'action',
            label: 'Actions',
            align: 'right',
            width: 76,
            isSort: false,
            isFilter: false,
            sticky: true,
            stickyPosition: 'right',
            render: (_, row) => {
              const excluded = row.memberType === 0 ? excludedStudentIds : excludedEmployeeIds;
              if (!row.isDirect && excluded.includes(row.id)) return null;

              return (
                <Tooltip title="Remove from group">
                  <span>
                    <IconButton
                      size="small"
                      color="error"
                      aria-label={`Remove ${row.displayName} from group`}
                      disabled={isSelectingStudents}
                      sx={{ width: 32, height: 32 }}
                      onClick={() => {
                        onRemoveMember(row.id, row.memberType, row.isDirect);
                        if (row.isDirect) setPage(0);
                      }}
                    >
                      <Iconify icon={GlobalIcons.delete} width={18} />
                    </IconButton>
                  </span>
                </Tooltip>
              );
            },
          },
        ]}
        getRowKey={getMemberKey}
        isLoading={rows.length === 0 && (searchPending || (canPreview && (!ready || (isFetching && !currentData))))}
        isRefreshing={canPreview && isFetching && rows.length > 0}
        errorContent={
          error && (
            <Alert
              severity={forbidden ? 'warning' : 'error'}
              action={forbidden ? undefined : (
                <Button color="inherit" size="small" startIcon={<Iconify icon={GlobalIcons.refresh} />} onClick={refetch}>
                  Retry
                </Button>
              )}
            >
              {forbidden ? 'You do not have access to these audience results.' : 'Unable to load matching members.'}
            </Alert>
          )
        }
        noDataText={hasIncompleteRules
          ? 'Complete or remove unfinished rules to see matching members.'
          : search ? 'No members match your search.'
            : canPreview ? 'No members match the current filters.'
              : 'Choose a filter or add an extra member.'}
        showColumns={false}
        showExport={false}
        showFullScreen={false}
        isFilter={false}
        isSearch
        searchFieldProps={{
          placeholder: 'Search by name or ID',
          disabled: !canPreview && !directRows.length,
          inputProps: { 'aria-label': 'Search matching members', maxLength: 150 },
        }}
        toolbarFilters={
          <Stack direction="row" spacing={1} justifyContent="flex-end" useFlexGap flexWrap="wrap" sx={{ flex: '1 0 auto', maxWidth: '100%' }}>
            <Button size="small" color="inherit" variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.approvedIcon} />}
              disabled={!canSelectStudents || isSelectingStudents} onClick={() => onSelectStudents(true)}>
              Select all students
            </Button>
            <Button size="small" color="inherit" variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              disabled={!canSelectStudents || isSelectingStudents} onClick={() => onSelectStudents(false)}>
              Clear students
            </Button>
            <Button size="small" color="inherit" variant="outlined" onClick={extraMember.onTrue}
              disabled={isSelectingStudents} startIcon={<Iconify icon={GlobalIcons.addIcon} />}>
              Extra member
            </Button>
          </Stack>
        }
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
        isPagination={canPreview || filteredDirect.length > rowsPerPage}
        serverSidePagination
        page={page}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[10, 25, 50]}
        maxServerRowsPerPage={50}
        totalCount={total}
        onServerPagination={(nextPage, nextRowsPerPage) => {
          setPage(nextPage - 1);
          setRowsPerPage(nextRowsPerPage);
        }}
      />
      {extraMember.value && (
        <GroupExtraMemberDialog
          academicYearId={academicYearId}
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
      ...(selection?.students ?? []).map(
        (student): GroupAudienceRosterMember => ({
          id: student.id,
          memberType: 0,
          displayName: student.studentName || [student.firstName, student.lastName].filter(Boolean).join(' '),
          identifier: student.grNo == null ? undefined : String(student.grNo),
          standardName: student.standardName,
          divisionName: student.divisionName,
          isDirect: true,
        })
      ),
      ...(selection?.employees ?? []).map(
        (employee): GroupAudienceRosterMember => ({
          id: employee.id,
          memberType: 1,
          displayName: employee.employeeName || [employee.firstName, employee.lastName].filter(Boolean).join(' '),
          identifier: employee.employeeCode,
          designation: employee.designation || employee.roleName,
          isDirect: true,
        })
      ),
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
          displayName: member.displayName || (memberType === 0 ? 'Unavailable student' : 'Unavailable employee'),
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
