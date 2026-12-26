import type {
  AnnouncementWorklist,
  AnnouncementWorklistQuery,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { Box } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import {
  AnnouncementStatusColor,
  AnnouncementStatusOptions,
} from 'src/enums/communication_announcement_status_type';

import {
  CommunicationAcademicFilters,
  CommunicationCreateButton,
  CommunicationListFilters,
  CommunicationStatusTabs,
} from '../../components/CommunicationListControls';
import type { ISchoolWiseAnnouncement } from '../type';

import { useAnnouncementTable } from '../hooks/useAnnouncementTable';

type Criteria = Omit<AnnouncementWorklistQuery, 'academicYearId'>;
type Props = Parameters<typeof useAnnouncementTable>[0] & {
  onView: (row: ISchoolWiseAnnouncement) => void;
  academicYearId?: string;
  data?: AnnouncementWorklist;
  paginationTotal?: number;
  criteria: Criteria;
  onCriteriaChange: (changes: Partial<Criteria>) => void;
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  onCreate?: () => void;
};

const AnnouncementTable = ({
  academicYearId,
  data,
  paginationTotal,
  criteria,
  onCriteriaChange,
  isLoading,
  error,
  onRetry,
  onCreate,
  onView,
  ...actions
}: Props) => {
  const { getColumns } = useAnnouncementTable({
    ...actions,
    status: criteria.status,
    showCompletedSending: Boolean(
      data?.hasCompletedSending || data?.items.some((row) => row.sendingCount)
    ),
  });

  const statusOptions = AnnouncementStatusOptions.map((option) => ({
    value: option.label,
    label: option.label,
    color: AnnouncementStatusColor[option.value],
  }));
  const createAction = onCreate && (
    <CommunicationCreateButton label="Announcement" onClick={onCreate} />
  );
  const page = Math.floor(criteria.skipCount / criteria.maxResultCount);
  const lastPage = Math.max(0, Math.ceil((data?.totalCount ?? 0) / criteria.maxResultCount) - 1);

  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, gap: 1 }}
    >
      <CommunicationListFilters label="Announcement filters" action={createAction}>
        <CommunicationAcademicFilters
          academicYearId={academicYearId}
          scope={criteria.scope}
          onChange={(scope) => onCriteriaChange({ scope, skipCount: 0 })}
        />
      </CommunicationListFilters>
      <CommunicationStatusTabs
        label="Announcement status"
        loadingCounts={isLoading && !data}
        value={criteria.status}
        options={statusOptions.map((option) => ({
          ...option,
          count: data ? (data.counts[option.value] ?? 0) : undefined,
        }))}
        onChange={(status) => onCriteriaChange({ status, skipCount: 0 })}
      />

      <CustomizableTable
        tableId="school-wise-announcement-table"
        tableTitle="Announcements"
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
        searchFieldProps={{
          placeholder: 'Search',
          inputProps: { 'aria-label': 'Search announcements' },
        }}
        isLoading={isLoading && !data}
        isRefreshing={isLoading && Boolean(data)}
        error={isLoading ? undefined : error}
        onRetry={onRetry}
        noDataText={
          academicYearId
            ? `No ${criteria.status.toLowerCase()} announcements`
            : 'Select an academic year'
        }
        emptyAction={createAction}
        externalFiltersActive={Boolean(criteria.scope.boardId)}
        onClearCriteria={() =>
          onCriteriaChange({
            scope: {},
            search: undefined,
            skipCount: 0,
          })
        }
        columns={getColumns()}
        data={data?.items ?? []}
        getRowKey={(row) => row.id}
        getRowAction={(row) => ({
          label: `View ${row.title}`,
          onClick: () => onView(row as ISchoolWiseAnnouncement),
        })}
        serverSidePagination
        serverSideFilter
        filters={criteria.columnFilters ?? []}
        onServerFilter={(columnFilters) => onCriteriaChange({ columnFilters, skipCount: 0 })}
        serverSideSearch
        totalCount={data?.totalCount ?? paginationTotal ?? 0}
        page={data ? Math.min(page, lastPage) : page}
        rowsPerPage={criteria.maxResultCount}
        rowsPerPageOptions={[10, 25, 50, 100]}
        defaultSearchTerm={criteria.search}
        onServerPagination={(nextPage, pageSize) =>
          onCriteriaChange({ maxResultCount: pageSize, skipCount: (nextPage - 1) * pageSize })
        }
        onServerSearch={(value) => {
          const search = value.trim() || undefined;
          if (search !== criteria.search) onCriteriaChange({ search, skipCount: 0 });
        }}
      />
    </Box>
  );
};

export default AnnouncementTable;
