'use client';

import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { LoadingButton } from '@mui/lab';
import Tooltip from '@mui/material/Tooltip';
import { Iconify } from 'src/components/iconify';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import CustomizableTable from 'src/components/customizabaleTable';

import { ApprovalStatusChip, ConflictSeverityChip } from './RoomStatusChip';
import { type ReservationDecision, ReservationDecisionDialog } from './ReservationDecisionDialog';

import type { RoomReservation } from '../types';

type PendingAction = { id: string; type: 'approve' | 'reject' | 'cancel' } | null;

interface RoomApprovalQueueProps {
  tableProps?: Partial<ICustomizableTableProps>;
  reservations: RoomReservation[];
  isLoading?: boolean;
  pendingAction?: PendingAction;
  onApprove?: (id: string, remarks?: string) => Promise<boolean> | void;
  onReject?: (id: string, reason: string) => Promise<boolean> | void;
}

export const RoomApprovalQueue = ({
  tableProps,
  reservations,
  isLoading = false,
  pendingAction,
  onApprove,
  onReject,
}: RoomApprovalQueueProps) => {
  const pending = reservations.filter((r) => r.approvalStatus === 'pending');
  const [decision, setDecision] = useState<ReservationDecision | null>(null);

  // True only for the specific row + action currently in flight; drives the
  // active action's loading spinner. Sibling/other-row buttons are gated by
  // `isAnyActionPending` to prevent concurrent requests.
  const isBusy = (id: string, type: 'approve' | 'reject') =>
    pendingAction?.id === id && pendingAction?.type === type;
  const isAnyActionPending = pendingAction !== null;

  return (
    <>
      <Stack sx={{ height: '100%' }}>
        <CustomizableTable
          {...tableProps}
          tableContainerProps={{ sx: { height: '100%' } }}
          tableId="room-approval-queue"
          tableTitle="Pending Approvals"
          data={pending}
          isLoading={isLoading}
          noDataText="No pending room approval requests"
          columns={[
            {
              id: 'requestedBy',
              label: 'Requested By',
              minWidth: 140,
              render: (v) => v || '—',
            },
            {
              id: 'roomName',
              label: 'Room',
              minWidth: 140,
              render: (_v, row) => (
                <Box>
                  <Typography variant="body2" fontWeight={600}>
                    {row.roomName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {row.buildingName}
                  </Typography>
                </Box>
              ),
            },
            {
              id: 'purpose',
              label: 'Purpose',
              minWidth: 200,
              render: (v) => (
                <Typography variant="body2" noWrap sx={{ maxWidth: 190 }}>
                  {v}
                </Typography>
              ),
            },
            {
              id: 'date',
              label: 'Date / Time',
              minWidth: 180,
              render: (_v, row) => (
                <Box>
                  <Typography variant="body2">
                    {row.date ? dayjs(row.date).format('DD-MM-YYYY') : ''}
                    {row.isRecurring &&
                      row.recurringUntilDate &&
                      ` to ${dayjs(row.recurringUntilDate).format('DD-MM-YYYY')}`}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {row.startTime} – {row.endTime}
                    {row.isRecurring && ' (Recurring)'}
                  </Typography>
                </Box>
              ),
            },
            {
              id: 'reservationType',
              label: 'Type',
              minWidth: 110,
              filterType: 'enum',
              enumOptions: [
                { label: 'Class', value: 'class' },
                { label: 'Exam', value: 'exam' },
                { label: 'Event', value: 'event' },
                { label: 'Maintenance', value: 'maintenance' },
                { label: 'Meeting', value: 'meeting' },
                { label: 'Other', value: 'other' },
              ],
              render: (v) => <Box sx={{ textTransform: 'capitalize', fontSize: 13 }}>{v}</Box>,
            },
            {
              id: 'conflictStatus',
              label: 'Conflict',
              minWidth: 120,
              filterType: 'enum',
              enumOptions: [
                { label: 'None', value: 'none' },
                { label: 'Low', value: 'low' },
                { label: 'Medium', value: 'medium' },
                { label: 'High', value: 'high' },
                { label: 'Critical', value: 'critical' },
              ],
              render: (_v, row) =>
                row.conflictStatus && row.conflictStatus !== 'none' ? (
                  <Tooltip title={row.conflictReason || ''} arrow>
                    <ConflictSeverityChip severity={row.conflictStatus} />
                  </Tooltip>
                ) : (
                  <Typography variant="caption" color="success.main">
                    None
                  </Typography>
                ),
            },
            {
              id: 'createdAt',
              label: 'Requested On',
              minWidth: 120,
              render: (v) => (
                <Typography variant="caption" color="text.secondary">
                  {v ? dayjs(v).format('DD-MM-YYYY, hh:mm A') : '—'}
                </Typography>
              ),
            },
            {
              id: 'approvalStatus',
              label: 'Status',
              minWidth: 120,
              filterType: 'enum',
              sticky: true,
              stickyPosition: 'right',
              enumOptions: [
                { label: 'Pending', value: 'pending' },
                { label: 'Approved', value: 'approved' },
                { label: 'Rejected', value: 'rejected' },
                { label: 'Auto Approved', value: 'autoApproved' },
              ],
              render: (_v, row) =>
                row.approvalStatus ? <ApprovalStatusChip status={row.approvalStatus} /> : null,
            },
            {
              id: 'actions',
              label: 'Actions',
              minWidth: 50,
              width: 50,
              isSort: false,
              isFilter: false,
              sticky: true,
              stickyPosition: 'right',
              render: (_v, row) => {
                if (!row.canReview) {
                  return (
                    <Typography variant="caption" color="text.disabled">
                      —
                    </Typography>
                  );
                }
                return (
                  <Stack direction="row" spacing={1} justifyContent="center" alignItems="center">
                    <Tooltip title="Approve">
                      <span>
                        <LoadingButton
                          size="small"
                          color="success"
                          variant="text"
                          loading={isBusy(row.id, 'approve')}
                          disabled={isAnyActionPending && !isBusy(row.id, 'approve')}
                          onClick={() => setDecision({ id: row.id, type: 'approve' })}
                          aria-label={`Approve ${row.roomName} reservation requested by ${row.requestedBy || 'requester'}`}
                          sx={{
                            minWidth: 32,
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                          }}
                        >
                          <Iconify icon="mdi:check" width={20} />
                        </LoadingButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Reject">
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={isAnyActionPending}
                          onClick={() => setDecision({ id: row.id, type: 'reject' })}
                          aria-label={`Reject ${row.roomName} reservation requested by ${row.requestedBy || 'requester'}`}
                        >
                          <Iconify icon="mdi:close" width={20} />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                );
              },
            },
          ]}
        />
      </Stack>

      {decision && (
        <ReservationDecisionDialog
          decision={decision}
          approving={isBusy(decision.id, 'approve')}
          onApprove={onApprove}
          onReject={onReject}
          onClose={() => setDecision(null)}
        />
      )}
    </>
  );
};
