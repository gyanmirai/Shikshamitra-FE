import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { GroupAudienceRosterMember } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import { formatNumber } from 'src/utils/formate_number';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionHeader } from 'src/components/form-section-card';
import { Box, Alert, Stack, Avatar, Button, Typography } from '@mui/material';
import { useGetGroupAudienceRosterQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import type { INameBased } from './type';

type AudienceType = 'all' | 'students' | 'employees';
export type AudienceRuleLabels = Partial<Record<0 | 1, string>>;

const MEMBER_TYPES = { all: undefined, students: 0, employees: 1 } as const;
const TYPE_OPTIONS = [
  { value: 'all', label: 'All types' },
  { value: 'students', label: 'Students' },
  { value: 'employees', label: 'Employees' },
];

const getMemberKey = (row: IData) => [row.memberType, row.id].join(':');

function getColumns(ruleLabels?: AudienceRuleLabels): IColumn[] {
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
              <Typography variant="caption" color="text.secondary" component="div">
                {row.memberType === 0 ? 'Student' : 'Employee'}
                {row.identifier && [' · ', row.identifier].join('')}
              </Typography>
            </Box>
          </Stack>
        );
      },
    },
    {
      id: 'placement',
      label: 'Class / division or designation',
      minWidth: 160,
      cellSx: { overflowWrap: 'anywhere' },
      render: (_, row) =>
        (row.memberType === 0
          ? [row.standardName, row.divisionName].filter(Boolean).join(' / ')
          : row.designation) || '—',
    },
    {
      id: 'isDirect',
      label: 'Included by',
      minWidth: 116,
      render: (isDirect, row) => (
        <Label
          color={isDirect ? 'default' : 'success'}
          variant="soft"
          sx={{ height: 'auto', minHeight: 22, whiteSpace: 'normal', py: 0.25 }}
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
              {formatNumber(count)} {count === 1 ? 'person' : 'people'}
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
  const columns = useMemo(() => getColumns(ruleLabels), [ruleLabels]);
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
                <Button color="inherit" size="small" onClick={refetch}>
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
        sx: { flex: 1, minWidth: { sm: 180 } },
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
          sx={{ minWidth: 144 }}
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
          help="People individually selected when the group was saved."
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
