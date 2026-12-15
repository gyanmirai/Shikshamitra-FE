import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  ReviewStatus,
  ReviewQueueItem,
} from 'src/redux/student/admissions/admission-review-types';

import dayjs from 'dayjs';
import NextLink from 'next/link';
import { Chip, Stack } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';

import { reviewStatusLabels } from './review-model';
import { ADMISSION_PAGE_SIZES } from '../admission-page-sizes';
import { formatAdmissionReference } from '../admission-reference';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { getApplicationWorkspaceUrl } from '../application-detail/application-return-url';

export function ReviewQueueTable({
  items,
  loading,
  totalCount,
  page,
  rowsPerPage,
  onPage,
}: {
  items: ReviewQueueItem[];
  loading: boolean;
  totalCount: number;
  page: number;
  rowsPerPage: number;
  onPage: (page: number, rowsPerPage: number) => void;
}) {
  const columns: IColumn[] = [
    {
      id: 'applicationNumber',
      label: 'Application',
      minWidth: 165,
      isSort: false,
      render: (value, row) => (
        <NextLink href={getApplicationWorkspaceUrl(row.applicationId, null, false)}>
          {formatAdmissionReference(String(value))}
        </NextLink>
      ),
    },
    { id: 'applicantName', label: 'Applicant', minWidth: 180, isSort: false },
    { id: 'stageName', label: 'Review Stage', minWidth: 170, isSort: false },
    {
      id: 'assignedReviewerName',
      label: 'Reviewer',
      minWidth: 160,
      isSort: false,
      render: (value) => String(value || 'Unassigned'),
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 180,
      isSort: false,
      render: (value, row) => (
        <Stack direction="row" gap={0.5} flexWrap="wrap">
          <Chip size="small" label={reviewStatusLabels[value as ReviewStatus] ?? String(value)} />
          {row.isStale && <Chip size="small" color="warning" label="Evidence Changed" />}
        </Stack>
      ),
    },
    {
      id: 'dueAt',
      label: 'Deadline',
      minWidth: 200,
      isSort: false,
      render: (value, row) => (
        <Stack spacing={0.5} alignItems="flex-start">
          {value ? dayjs(String(value)).format(ADMISSION_DATE_TIME_FORMAT) : 'No Deadline'}
          {row.isOverdue && <Chip size="small" color="warning" label="Overdue" />}
        </Stack>
      ),
    },
  ];
  return (
    <CustomizableTable
      tableId="admission-review-queue"
      tableTitle="Application Reviews"
      columns={columns}
      data={items}
      isLoading={loading}
      isSearch={false}
      isPagination
      serverSidePagination
      page={page}
      rowsPerPage={rowsPerPage}
      totalCount={totalCount}
      onServerPagination={(requestedPage, size) => onPage(requestedPage - 1, size)}
      rowsPerPageOptions={ADMISSION_PAGE_SIZES}
      maxServerRowsPerPage={50}
      wrapperProps={{ sx: { height: 1 } }}
      tableContainerProps={{ sx: { height: 1 } }}
      noDataText="No Reviews Match These Filters."
    />
  );
}
