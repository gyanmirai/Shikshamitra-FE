'use client';

import type { RootState } from 'src/redux/store';
import type { Year, Review } from 'src/redux/hr/appraisals-api';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { hrPaths, hrAppraisalPermissions } from 'src/constants/hr-menus';
import { useAppraisalYearsQuery, useAppraisalReviewsQuery } from 'src/redux/hr/appraisals-api';
import {
  Box,
  Chip,
  Stack,
  Alert,
  Button,
  MenuItem,
  TextField,
  LinearProgress,
} from '@mui/material';

import { AppraisalInsights } from './insights';
import { statuses, statusLabel } from './fields';
import { useLinkedRecord } from '../../hooks/use-linked-record';
import { useStaffSessionOwner } from '../../staff-self-service/use-staff-session-owner';
import { firstPilotPage, PilotQueryError, freshPilotQuery } from '../pilot/teacher-pilot-ui';

const loading = () => <LinearProgress aria-label="Loading appraisal" />;
const CycleDialog = dynamic(() => import('./cycle-dialog'), { loading });
const ReviewDialog = dynamic(() => import('./review-dialog'), { loading });

const columns: IColumn[] = [
  {
    id: 'employeeName',
    label: 'Staff member',
    filterType: 'string',
    rowHeader: true,
    render: (name: string, row) => (row.isHistorical ? `${name} (read-only)` : name),
  },
  { id: 'cycleName', label: 'Cycle', filterType: 'string' },
  { id: 'reviewerName', label: 'Reviewer', filterType: 'string' },
  {
    id: 'endsOn',
    label: 'End date',
    filterType: 'date',
    render: (value: string) => dayjs(value).format('DD MMM YYYY'),
  },
  {
    id: 'status',
    label: 'Status',
    filterType: 'enum',
    enumOptions: statuses.map((value) => ({ value, label: statusLabel(value) })),
    render: (value: string) => (
      <Chip
        size="small"
        label={statusLabel(value)}
        color={value === 'Disputed' ? 'warning' : 'default'}
      />
    ),
  },
];

function Reviews({ owner, year }: { owner: string; year?: Year }) {
  const [page, setPage] = useState(firstPilotPage);
  const [filters, setFilters] = useState<IParams['filters']>([]);
  const [sorts, setSorts] = useState<IParams['sorts']>([]);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState('');
  const [linkedId, clearLinked] = useLinkedRecord('review');
  const openId = selected || linkedId;
  useDebounceEffect(
    () => {
      if (search !== input.trim()) {
        setSearch(input.trim());
        setPage({ ...page, skipCount: 0 });
      }
    },
    300,
    [input]
  );
  const records = useAppraisalReviewsQuery(
    year
      ? {
          owner,
          academicYearId: year.id,
          search: search || undefined,
          status: status || undefined,
          sortBy: sorts[0]?.column,
          descending: sorts[0]?.direction === 'desc',
          filters: filters.map(({ column, type, value }) => ({ column, type, value })),
          ...page,
        }
      : skipToken,
    freshPilotQuery
  );
  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
        <TextField
          size="small"
          label="Search staff or cycle"
          fullWidth
          value={input}
          slotProps={{ htmlInput: { maxLength: 160 } }}
          onChange={(e) => setInput(e.target.value)}
        />
        <TextField
          size="small"
          select
          label="Status"
          value={status || 'all'}
          sx={{ minWidth: 220 }}
          onChange={(e) => {
            setStatus(e.target.value === 'all' ? '' : e.target.value);
            setPage({ ...page, skipCount: 0 });
          }}
        >
          <MenuItem value="all">All statuses</MenuItem>
          {statuses.map((item) => (
            <MenuItem value={item} key={item}>
              {statusLabel(item)}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <Box sx={{ minHeight: 0, flex: 1, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="hr-staff-appraisals"
          tableTitle="Staff Appraisals"
          columns={columns}
          data={records.isError ? [] : (records.currentData?.items ?? [])}
          errorContent={
            records.isError ? (
              <PilotQueryError error={records.error} retry={records.refetch} />
            ) : undefined
          }
          isLoading={!year || (records.isFetching && !records.currentData)}
          isRefreshing={records.isFetching && Boolean(records.currentData)}
          refreshIndicator="none"
          paginationDisabled={!year || records.isFetching}
          isPagination
          serverSidePagination
          isSearch={false}
          serverSideSort
          serverSideSortMode="single"
          serverSideFilter
          filters={filters}
          sorts={sorts}
          onServerSort={(_, next) => {
            setSorts(next);
            setPage({ ...page, skipCount: 0 });
          }}
          onServerFilter={(next) => {
            setFilters(next);
            setPage({ ...page, skipCount: 0 });
          }}
          showExport={false}
          noDataText={
            search || status || filters.length
              ? 'No appraisals match these filters.'
              : 'No appraisals are available for this academic year.'
          }
          page={page.skipCount / page.maxResultCount}
          rowsPerPage={page.maxResultCount}
          rowsPerPageOptions={[10, 25, 50]}
          totalCount={records.isError ? 0 : (records.currentData?.totalCount ?? 0)}
          onServerPagination={(number, size) =>
            setPage({ skipCount: (number - 1) * size, maxResultCount: size })
          }
          getRowAction={(row) => ({
            label: 'Open appraisal',
            onClick: () => setSelected((row as Review).id),
          })}
        />
        {year && openId && !records.isError && (
          <ReviewDialog
            key={openId}
            owner={owner}
            year={year}
            id={openId}
            close={() => {
              setSelected('');
              clearLinked();
            }}
          />
        )}
      </Box>
    </>
  );
}

function Appraisals({ owner }: { owner: string }) {
  const manage = useSelector((s: RootState) =>
    hasGrantedPermission(s.auth.permissions, hrAppraisalPermissions.manage)
  );
  const years = useAppraisalYearsQuery(owner, freshPilotQuery);
  const [yearId, setYearId] = useState(() =>
    typeof window === 'undefined'
      ? ''
      : (new URLSearchParams(window.location.search).get('academicYearId') ?? '')
  );
  const [create, setCreate] = useState(false);
  const today = dayjs().format('YYYY-MM-DD');
  const year =
    years.currentData?.find((item) => item.id === yearId) ??
    years.currentData?.find((item) => item.startsOn <= today && today <= item.endsOn) ??
    years.currentData?.[0];
  return (
    <Stack spacing={2} sx={{ minHeight: 0, height: 1, flex: 1 }}>
      <CustomBreadcrumbs
        heading="Staff Appraisals"
        description="Open a review to see the criteria, next action and history."
        links={[
          { name: 'Performance Management', href: hrPaths.professionalManagement.root },
          { name: 'Staff Appraisals' },
        ]}
        action={
          manage && year && !years.isError ? (
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => setCreate(true)}
            >
              New cycle
            </Button>
          ) : undefined
        }
      />
      {years.isError ? (
        <PilotQueryError error={years.error} retry={years.refetch} />
      ) : years.currentData && !year ? (
        <Alert severity="info">No academic year is available.</Alert>
      ) : (
        <>
          <Stack direction="row" alignItems="center" gap={1.5}>
            <TextField
              fullWidth
              select
              size="small"
              label="Academic year"
              value={year?.id ?? ''}
              disabled={!year}
              onChange={(e) => setYearId(e.target.value)}
              sx={{ maxWidth: 320, minWidth: 0 }}
            >
              {!year && (
                <MenuItem value="" disabled>
                  Loading academic years…
                </MenuItem>
              )}
              {years.currentData?.map((item) => (
                <MenuItem value={item.id} key={item.id}>
                  {item.name}
                </MenuItem>
              ))}
            </TextField>
            {manage && year && <AppraisalInsights academicYearId={year.id} />}
          </Stack>
          <Reviews key={yearId} owner={owner} year={year} />
          {manage && year && create && (
            <CycleDialog
              key={`cycle-${year.id}`}
              owner={owner}
              year={year}
              close={() => setCreate(false)}
            />
          )}
        </>
      )}
    </Stack>
  );
}

export default function Workspace() {
  const owner = useStaffSessionOwner();
  return owner ? <Appraisals key={owner} owner={owner} /> : loading();
}
