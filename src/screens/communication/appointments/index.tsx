'use client';

import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  AppointmentRow,
  AppointmentStatus,
  AppointmentCriteria,
} from 'src/redux/communication/appointmentApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Button, TextField, Typography } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';
import {
  useDecideAppointmentMutation,
  useGetAppointmentWorklistQuery,
} from 'src/redux/communication/appointmentApi';

import {
  CommunicationStatusTabs,
  CommunicationListFilters,
  CommunicationAcademicFilters,
} from '../components/CommunicationListControls';

const statusOptions: { value: AppointmentStatus; label: string; color: LabelColor }[] = [
  { value: 'Pending', label: 'Pending', color: 'warning' },
  { value: 'Approved', label: 'Approved', color: 'success' },
  { value: 'Declined', label: 'Rejected', color: 'error' },
  { value: 'Cancelled', label: 'Cancelled', color: 'default' },
];

type Decision = 'Approved' | 'Declined';

export default function AppointmentScreen() {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canDecide = hasGrantedPermission(permissions, communicationPermissions.appointmentsApprove);
  const [criteria, setCriteria] = useState<AppointmentCriteria>({
    status: 'Pending',
    skipCount: 0,
    maxResultCount: 10,
  });
  const [selected, setSelected] = useState<{ row: AppointmentRow; decision: Decision } | null>(
    null
  );
  const [note, setNote] = useState('');
  const [decide, mutation] = useDecideAppointmentMutation();
  const query = useGetAppointmentWorklistQuery(criteria, { refetchOnMountOrArgChange: true });
  const data = query.currentData;
  const { boardId, mediumId, classId, divisionId } = criteria;
  const action = selected?.decision === 'Approved' ? 'Approve' : 'Reject';

  useEffect(() => {
    setCriteria((current) => ({
      ...current,
      boardId: undefined,
      mediumId: undefined,
      classId: undefined,
      divisionId: undefined,
      skipCount: 0,
    }));
  }, [year?.id]);

  useEffect(() => {
    if (data && criteria.skipCount > 0 && criteria.skipCount >= data.totalCount) {
      setCriteria((current) => ({
        ...current,
        skipCount:
          Math.max(0, Math.ceil(data.totalCount / current.maxResultCount) - 1) *
          current.maxResultCount,
      }));
    }
  }, [data, criteria.skipCount]);

  function openDecision(row: AppointmentRow, decision: Decision) {
    setNote('');
    setSelected({ row, decision });
  }

  async function submitDecision() {
    if (!selected || mutation.isLoading) return;
    try {
      await decide({
        id: selected.row.id,
        decision: selected.decision,
        note: note.trim(),
      }).unwrap();
      shikshaMitraToast.success({
        message: `Appointment ${selected.decision === 'Approved' ? 'approved' : 'rejected'} successfully`,
      });
      setSelected(null);
    } catch (error) {
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(error).detail || 'Unable to update appointment. Please try again.',
      });
    }
  }

  const columns: IColumn[] = [
    { id: 'studentName', label: 'Student', sticky: true, rowHeader: true, minWidth: 150 },
    { id: 'teacherName', label: 'Teacher', minWidth: 150 },
    {
      id: 'reason',
      label: 'Reason',
      minWidth: 220,
      render: (value) => (
        <Typography variant="body2" sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
          {value}
        </Typography>
      ),
    },
    {
      id: 'startAt',
      label: 'Appointment date and time',
      minWidth: 180,
      render: (value) => dayjs(value).format('DD MMM YYYY, h:mm A'),
    },
    { id: 'durationMinutes', label: 'Duration (min)', align: 'right' },
    {
      id: 'createdAt',
      label: 'Requested on',
      minWidth: 160,
      render: (value) => dayjs(value).format('DD MMM YYYY, h:mm A'),
    },
    {
      id: 'status',
      label: 'Status',
      exportValue: (value) =>
        statusOptions.find((option) => option.value === value)?.label ?? String(value),
      render: (value) => {
        const status = statusOptions.find((option) => option.value === value);
        return <Label color={status?.color ?? 'default'}>{status?.label ?? value}</Label>;
      },
    },
    { id: 'note', label: 'Note', minWidth: 160, render: (value) => value || '—' },
    ...(canDecide && criteria.status === 'Pending'
      ? [
          {
            id: 'action',
            label: 'Actions',
            sticky: true,
            stickyPosition: 'right' as const,
            excludeFromExport: true,
            disableRowAction: true,
            isSort: false,
            isFilter: false,
            minWidth: 112,
            render: (_: unknown, row: IData) => (
              <AdaptiveThreeDotsActions
                actions={[
                  {
                    id: 'approve',
                    label: 'Approve',
                    ariaLabel: 'Approve appointment for ' + row.studentName,
                    icon: GlobalIcons.approvedIcon,
                    color: 'success.main',
                    onClick: () => openDecision(row as AppointmentRow, 'Approved'),
                  },
                  {
                    id: 'reject',
                    label: 'Reject',
                    ariaLabel: 'Reject appointment for ' + row.studentName,
                    icon: GlobalIcons.rejectDecision,
                    color: 'error.main',
                    onClick: () => openDecision(row as AppointmentRow, 'Declined'),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <Box
      sx={{
        height: 1,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        heading="Appointments"
        description="Review and decide family appointment requests."
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Appointments' },
        ]}
        sx={{ px: 1, flexShrink: 0 }}
      />
      <CommunicationListFilters label="Appointment filters">
        <CommunicationAcademicFilters
          academicYearId={year?.id}
          scope={{ boardId, mediumId, classId, divisionId }}
          onChange={(scope) =>
            setCriteria((current) => ({
              ...current,
              boardId: undefined,
              mediumId: undefined,
              classId: undefined,
              divisionId: undefined,
              ...scope,
              skipCount: 0,
            }))
          }
        />
      </CommunicationListFilters>
      <CommunicationStatusTabs
        label="Appointment status"
        value={criteria.status}
        options={statusOptions.map((option) => ({
          ...option,
          count: data ? (data.counts[option.value] ?? 0) : undefined,
        }))}
        loadingCounts={query.isFetching && !data}
        onChange={(status) => setCriteria((current) => ({ ...current, status, skipCount: 0 }))}
      />
      <CustomizableTable
        tableId="communication-appointments"
        tableTitle="Appointments"
        searchFieldProps={{
          placeholder: 'Search',
          inputProps: { 'aria-label': 'Search appointments' },
        }}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
        columns={columns}
        data={data?.items ?? []}
        getRowKey={(row) => row.id}
        isLoading={query.isFetching && !data}
        isRefreshing={query.isFetching && Boolean(data)}
        error={query.isFetching ? undefined : query.error}
        onRetry={query.refetch}
        noDataText={`No ${(statusOptions.find((option) => option.value === criteria.status)?.label ?? '').toLowerCase()} appointments`}
        externalFiltersActive={Boolean(boardId)}
        onClearCriteria={() =>
          setCriteria((current) => ({
            ...current,
            boardId: undefined,
            mediumId: undefined,
            classId: undefined,
            divisionId: undefined,
            search: undefined,
            skipCount: 0,
          }))
        }
        serverSidePagination
        serverSideSearch
        totalCount={data?.totalCount ?? query.data?.totalCount ?? 0}
        page={Math.floor(criteria.skipCount / criteria.maxResultCount)}
        rowsPerPage={criteria.maxResultCount}
        rowsPerPageOptions={[10, 25, 50, 100]}
        defaultSearchTerm={criteria.search}
        onServerPagination={(page, maxResultCount) =>
          setCriteria((current) => ({
            ...current,
            maxResultCount,
            skipCount: (page - 1) * maxResultCount,
          }))
        }
        onServerSearch={(value) => {
          const search = value.trim() || undefined;
          setCriteria((current) =>
            search === current.search ? current : { ...current, search, skipCount: 0 }
          );
        }}
      />
      <ConfirmDialog
        open={Boolean(selected)}
        title={`${action} Appointment`}
        icon={selected?.decision === 'Approved' ? 'success' : 'warning'}
        onClose={() => setSelected(null)}
        disableCancel={mutation.isLoading}
        content={
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2">
              {action} the appointment for {selected?.row.studentName} with{' '}
              {selected?.row.teacherName}?
            </Typography>
            <TextField
              label="Note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              multiline
              minRows={3}
              fullWidth
              size="small"
              inputProps={{ maxLength: 1000 }}
              disabled={mutation.isLoading}
            />
          </Box>
        }
        action={
          <Button
            variant="contained"
            size="small"
            color={selected?.decision === 'Approved' ? 'success' : 'error'}
            loading={mutation.isLoading}
            onClick={() => submitDecision()}
          >
            {action}
          </Button>
        }
      />
    </Box>
  );
}
