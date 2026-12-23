import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  StudentDirectoryItem,
  StudentDirectoryInput,
} from 'src/redux/student/records/student-records-types';

import { GlobalIcons } from 'src/utils/icons';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Paper, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetStudentRecordsDirectoryQuery,
  useGetStudentRecordsDirectoryOptionsQuery,
} from 'src/redux/student/records/student-records-api';

import { directoryStudentName } from './student-directory-columns';
import { recordsQueryUrl, positivePageValue } from './records-url-state';
import { useStudentDirectoryExport } from './use-student-directory-export';
import { directoryScope, UNFILTERED_PLACEMENT } from './student-directory-scope';
import StudentDirectoryAcademicFilters from './student-directory-academic-filters';
import {
  directoryTableFilters,
  directoryColumnFilters,
  serializeDirectoryFilters,
} from './student-directory-column-filters';

type Props = {
  academicYearId: string;
  canGenerateForStudent: (row: StudentDirectoryItem) => boolean;
  onGenerate: (row: StudentDirectoryItem) => void;
  historyHref: (studentId: string) => string;
};

const rosterTitle = 'Certificate student roster';

export default function CertificateStudentRoster({
  academicYearId,
  canGenerateForStudent,
  onGenerate,
  historyHref,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const options = useGetStudentRecordsDirectoryOptionsQuery({ academicYearId });
  const academicOptions = options.currentData;
  const scope = directoryScope(new URLSearchParams(params.toString()), academicOptions, true);
  const ready = scope.ready && !options.isError;
  const page = positivePageValue(params.get('page'), 0, 100000);
  const pageSize = Math.max(10, positivePageValue(params.get('pageSize'), 25, 100));
  const search = params.get('search') ?? '';
  const sort = params.get('sort');
  const sorting =
    sort && ['name asc', 'name desc', 'grNumber asc', 'grNumber desc'].includes(sort)
      ? sort
      : undefined;
  const columnFilters = directoryColumnFilters(params.get('columnFilters')).filter(
    ({ column }) => column !== 'status'
  );
  const input: StudentDirectoryInput = {
    academicYearId,
    boardId: scope.board || undefined,
    mediumId: scope.medium || undefined,
    standardId: scope.classes[0],
    divisionId: scope.divisions[0],
    population: 'All',
    includeActiveStudentList: true,
    skipCount: page * pageSize,
    maxResultCount: pageSize,
    search: search.trim() || undefined,
    sorting,
    columnFilters: columnFilters.length ? columnFilters : undefined,
  };
  const query = useGetStudentRecordsDirectoryQuery(input, { skip: !ready });
  const exportRoster = useStudentDirectoryExport(
    input,
    [
      [
        'Academic year',
        academicOptions?.academicYears?.find((item) => item.id === academicYearId)?.name,
      ],
      ['Board', academicOptions?.boards.find((item) => item.id === scope.board)?.name],
      ['Medium', academicOptions?.mediums.find((item) => item.id === scope.medium)?.name],
      ['Class', academicOptions?.standards.find((item) => item.id === input.standardId)?.name],
      ['Division', academicOptions?.divisions.find((item) => item.id === input.divisionId)?.name],
    ].flatMap(([label, name]) => (name ? [`${label}: ${name}`] : [])),
    rosterTitle
  );
  const update = (changes: Record<string, string | number | undefined>) => {
    const current = params.toString();
    const target = recordsQueryUrl(pathname, current, {
      ...changes,
      student: undefined,
      year: undefined,
      type: undefined,
      certificate: undefined,
    });
    if (target !== `${pathname}${current ? `?${current}` : ''}`) {
      router.push(target, { scroll: false });
    }
  };
  const resetScope = () =>
    update({
      board: scope.board,
      medium: scope.medium,
      class: UNFILTERED_PLACEMENT,
      division: undefined,
      page: undefined,
    });
  const requestFailed = options.isError || query.isError;
  const updateAcademicFilters = (changes: Record<string, string | undefined>) => {
    const next = { ...changes };
    if (
      Object.hasOwn(changes, 'class') &&
      !Object.hasOwn(changes, 'board') &&
      !Object.hasOwn(changes, 'medium')
    ) {
      next.class ??= UNFILTERED_PLACEMENT;
    }
    if (Object.hasOwn(changes, 'division') && !Object.hasOwn(changes, 'class')) {
      next.division ??= UNFILTERED_PLACEMENT;
    }
    update({ ...next, page: undefined });
  };
  const result = ready && !requestFailed ? query.currentData : undefined;
  const rows = result?.items ?? [];
  const loadingOptions = options.isLoading || (options.isFetching && !options.currentData);
  const isLoading = loadingOptions || (ready && (query.isLoading || (query.isFetching && !result)));
  const hasClassFilters = scope.classes.length > 0 || scope.divisions.length > 0;
  const pageUnavailable =
    !!result && page > 0 && rows.length === 0 && page * pageSize >= result.totalCount;
  const totalCount = pageUnavailable ? undefined : result?.totalCount;
  const resetAcademicFilters = (
    <Button size="small" variant="outlined" color="inherit" onClick={resetScope}>
      Clear filters
    </Button>
  );
  let recoveryContent;
  if (!isLoading && options.currentData && !scope.ready) {
    const canReset = Boolean(scope.board && scope.medium);
    recoveryContent = (
      <EmptyContent
        title={
          canReset
            ? 'Some academic filters are unavailable in this year.'
            : scope.board
              ? 'No mediums are available for this board.'
              : 'No boards are available for this academic year.'
        }
        action={canReset ? resetAcademicFilters : undefined}
        slotProps={{ img: { maxWidth: { xs: 88, sm: 192 } } }}
      />
    );
  } else if (pageUnavailable) {
    recoveryContent = (
      <EmptyContent
        title="There are no students on this page."
        slotProps={{ img: { maxWidth: { xs: 88, sm: 192 } } }}
        action={
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => update({ page: undefined })}
          >
            First page
          </Button>
        }
      />
    );
  }
  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Student',
      align: 'left',
      minWidth: 180,
      width: 180,
      rowHeader: true,
      sticky: true,
      stickyPosition: 'left',
      filterType: 'string',
      isFilter: true,
      isSort: true,
      render: (_, row) => (
        <Typography
          component="span"
          variant="body2"
          sx={{ fontWeight: 'fontWeightSemiBold', overflowWrap: 'anywhere' }}
        >
          {directoryStudentName(row as StudentDirectoryItem)}
        </Typography>
      ),
    },
    {
      id: 'grNumber',
      label: 'GR number',
      align: 'left',
      minWidth: 115,
      filterType: 'string',
      isFilter: true,
      isSort: true,
      render: (_, row) => row.grNumber || (row.grNo ?? '—'),
      exportValue: (_, row) => row.grNumber || (row.grNo ?? null),
    },
    {
      id: 'classDivision',
      label: 'Class / Division',
      align: 'left',
      minWidth: 150,
      filterType: 'string',
      isFilter: true,
      isSort: false,
      render: (_, row) => [row.standardName, row.divisionName].filter(Boolean).join(' / ') || '—',
    },
    {
      id: 'rollNo',
      label: 'Roll number',
      align: 'left',
      filterType: 'number',
      isFilter: true,
      isSort: false,
      render: (_, row) => row.rollNo ?? '—',
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'left',
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      width: 112,
      minWidth: 112,
      cellSx: { px: { xs: 1, sm: 2 } },
      headerSx: { px: { xs: 1, sm: 2 } },
      excludeFromExport: true,
      render: (_, row) => {
        const student = row as StudentDirectoryItem;
        if (student.maskedFields.includes('Identity')) return '—';
        const name = directoryStudentName(student);
        return (
          <AdaptiveThreeDotsActions
            directActionLimit={3}
            collapseOnOverflow={false}
            placement="right-top"
            sx={{
              justifyContent: 'flex-end',
              gap: { xs: 0.5, sm: 1 },
              '& .MuiIconButton-root': {
                width: { xs: 44, sm: 30 },
                height: { xs: 44, sm: 30 },
              },
            }}
            actions={[
              ...(canGenerateForStudent(student)
                ? [
                    {
                      id: 'generate-certificate',
                      label: 'Generate certificate',
                      ariaLabel: `Generate certificate for ${name}`,
                      icon: 'mdi:certificate-outline',
                      onClick: () => onGenerate(student),
                    },
                  ]
                : []),
              {
                id: 'certificate-history',
                label: 'View certificate history',
                ariaLabel: `View certificate history for ${name}`,
                icon: GlobalIcons.history,
                href: historyHref(student.studentId),
              },
            ]}
          />
        );
      },
    },
  ];

  return (
    <>
      <Paper variant="outlined" sx={{ p: 1, borderRadius: 2, flexShrink: 0 }}>
        <StudentDirectoryAcademicFilters
          scope={scope}
          options={options.currentData}
          isLoading={loadingOptions}
          disabled={options.isError || loadingOptions}
          includeAllClasses={false}
          includeAllDivisions={false}
          onChange={updateAcademicFilters}
        />
      </Paper>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <CustomizableTable
          tableId="student-certificate-roster"
          tableTitle={rosterTitle}
          columns={columns}
          data={rows}
          isSearch
          serverSideSearch
          searchTerm={search}
          searchFieldProps={{
            placeholder: 'Search name, GR or admission number',
            inputProps: { 'aria-label': 'Search certificate students', maxLength: 150 },
          }}
          onServerSearch={(value) => {
            if (value !== search) update({ search: value || undefined, page: undefined });
          }}
          isFilter={false}
          showColumns
          showExport
          exportScope="all"
          onExport={exportRoster}
          exportDisabled={!result?.totalCount || pageUnavailable}
          showFullScreen
          isPagination
          serverSidePagination
          serverSideSort
          serverSideFilter
          filters={directoryTableFilters(columnFilters)}
          onServerFilter={(filters) =>
            update({ columnFilters: serializeDirectoryFilters(filters), page: undefined })
          }
          onClearCriteria={() =>
            update({ search: undefined, columnFilters: undefined, page: undefined })
          }
          serverSideSortMode="single"
          page={page}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          totalCount={totalCount}
          paginationMode={totalCount === undefined ? 'unknown' : 'known'}
          paginationDisabled={totalCount === undefined}
          sorts={
            sorting
              ? [
                  {
                    column: sorting.startsWith('grNumber') ? 'grNumber' : 'name',
                    direction: sorting.endsWith('desc') ? 'desc' : 'asc',
                  },
                ]
              : []
          }
          onServerSort={(_column, sorts) =>
            update({
              sort: sorts.length ? `${sorts[0].column} ${sorts[0].direction}` : undefined,
              page: undefined,
            })
          }
          onServerPagination={(nextPage, nextSize) =>
            update({
              page: nextSize === pageSize ? Math.max(0, nextPage - 1) : undefined,
              pageSize: nextSize,
            })
          }
          isLoading={isLoading}
          isRefreshing={query.isFetching && !!result}
          errorContent={
            requestFailed ? (
              <StudentFeedback
                notificationKey={
                  options.isError
                    ? 'certificate-roster-options-failed'
                    : 'certificate-roster-read-failed'
                }
                presentation="persistent"
                severity="error"
                role="alert"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => (options.isError ? options.refetch() : query.refetch())}
                  >
                    {options.isError ? 'Retry filters' : 'Retry students'}
                  </Button>
                }
              >
                {options.isError
                  ? 'Academic filters could not be loaded.'
                  : 'The student roster could not be loaded.'}
              </StudentFeedback>
            ) : (
              recoveryContent
            )
          }
          noDataText="No students match the selected academic filters."
          emptyAction={hasClassFilters ? resetAcademicFilters : undefined}
          wrapperProps={{ sx: { height: 1 } }}
          tableContainerProps={{ sx: { height: 1 }, 'aria-label': 'Certificate student roster' }}
        />
      </Box>
    </>
  );
}
