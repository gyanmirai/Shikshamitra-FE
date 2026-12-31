import type { IData } from 'src/components/customizabaleTable/types';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { Stack, Button, Tooltip, Typography } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { useSubstitutionActions } from './useSubstitutionActions';
import { TeacherDutyActions } from './components/TeacherDutyActions';
import { getAvailabilityCoverageState } from './services/availability-coverage';
import { canSendSubstitutionReminder, substitutionReminderFeedback } from './substitutionReminder';
import {
  statusOptions,
  conflictOptions,
  priorityOptions,
  sourceTypeOptions,
  acknowledgementOptions,
  availabilityStatusOptions,
} from './substitutionData';
import {
  statusColor,
  conflictColor,
  priorityColor,
  formatViewDate,
  mapApiSubstitution,
  acknowledgementColor,
  getAvailabilityStatusColor,
} from './substitution-model';

import type {
  ConflictStatus,
  SubstitutionRow,
  SubstitutionStatus,
  SubstitutionPriority,
  AcknowledgementStatus,
  TeacherAvailabilityRow,
} from './substitutionData';

export function useSubstitutionColumns() {
  const substitutionActions = useSubstitutionActions();

  const renderStatus = (status: SubstitutionStatus) => (
    <Label color={statusColor[status]} variant="soft">
      {status}
    </Label>
  );

  const renderAck = (status: AcknowledgementStatus) => (
    <Label color={acknowledgementColor[status]} variant="soft">
      {status}
    </Label>
  );

  const renderConflict = (status: ConflictStatus, reason?: string) => (
    <Tooltip title={reason || status}>
      <Label color={conflictColor[status]} variant="soft">
        {status}
      </Label>
    </Tooltip>
  );

  const closeActionMenu = () => {
    substitutionActions.setActionAnchor(null);
  };

  const substitutionColumns = [
    {
      id: 'date',
      label: 'Date',
      filterType: 'date' as const,
      minWidth: 120,
      sticky: true,
      render: (value: string) => formatViewDate(value),
    },
    { id: 'period', label: 'Period', filterType: 'string' as const, minWidth: 100 },
    { id: 'time', label: 'Time', filterType: 'string' as const, minWidth: 120 },
    {
      id: 'className',
      label: 'Class / Div',
      filterType: 'string' as const,
      minWidth: 120,
      render: (_value: unknown, row: IData) => `${row.className}-${row.divisionName}`,
    },
    { id: 'subjectName', label: 'Subject', filterType: 'string' as const, minWidth: 130 },
    {
      id: 'originalTeacherName',
      label: 'Original Teacher',
      filterType: 'string' as const,
      minWidth: 160,
    },
    {
      id: 'substituteTeacherName',
      label: 'Substitute Teacher',
      filterType: 'string' as const,
      minWidth: 170,
      render: (value: string) => value || 'Unassigned',
    },
    {
      id: 'assignedRoomName',
      label: 'Room',
      filterType: 'string' as const,
      minWidth: 120,
      render: (value: string, row: IData) => value || row.roomName,
    },
    { id: 'reason', label: 'Reason', filterType: 'string' as const, minWidth: 130 },
    {
      id: 'priority',
      label: 'Priority',
      filterType: 'enum' as const,
      enumOptions: priorityOptions,
      minWidth: 110,
      render: (value: SubstitutionPriority) => (
        <Label color={priorityColor[value]} variant="soft">
          {value}
        </Label>
      ),
    },
    {
      id: 'acknowledgementStatus',
      label: 'Acknowledgement',
      filterType: 'enum' as const,
      enumOptions: acknowledgementOptions.filter((o) => o.value !== 'all'),
      minWidth: 170,
      render: (value: AcknowledgementStatus) => renderAck(value),
    },
    { id: 'source', label: 'Source', filterType: 'string' as const, minWidth: 120 },
    {
      id: 'conflictStatus',
      label: 'Conflict',
      filterType: 'enum' as const,
      enumOptions: conflictOptions.filter((o) => o.value !== 'all'),
      minWidth: 140,
      render: (value: ConflictStatus, row: IData) => renderConflict(value, row.conflictReason),
    },
    {
      id: 'status',
      label: 'Status',
      filterType: 'enum' as const,
      enumOptions: statusOptions.filter((o) => o.value !== 'all'),
      sticky: true,
      minWidth: 140,
      render: (value: SubstitutionStatus) => renderStatus(value),
    },
    {
      id: 'actions',
      label: 'Action',
      minWidth: 160,
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right' as const,
      render: (_value: unknown, record: IData) => {
        const row = record as SubstitutionRow;
        const isClosed = ['Completed', 'Cancelled'].includes(row.status);
        const isAssignedTeacher =
          row.substituteTeacherName === substitutionActions.currentEmployee?.employeeName;
        const actions = [
          ...(substitutionActions.canManageSubstitutions
            ? [
                {
                  id: 'assign',
                  label: row.substituteTeacherName ? 'Reassign' : 'Assign',
                  icon: row.substituteTeacherName
                    ? 'mdi:swap-horizontal'
                    : 'mdi:account-plus-outline',
                  disabled: isClosed,
                  onClick: () => substitutionActions.openAssignDialog(row.id),
                },
              ]
            : []),
          {
            id: 'audit',
            label: 'View audit log',
            icon: 'mdi:history',
            onClick: () => {
              substitutionActions.setSelectedSubstitutionId(row.id);
              substitutionActions.setAuditDialogOpen(true);
            },
          },
          {
            id: 'acknowledge',
            label: 'Mark acknowledged',
            icon: GlobalIcons.tick,
            disabled:
              !row.isResponseWindowOpen ||
              !['Waiting Ack', 'Assigned'].includes(row.status) ||
              (!substitutionActions.canManageSubstitutions && !isAssignedTeacher),
            onClick: () => substitutionActions.updateSubstitutionStatus(row.id, 'Acknowledged'),
          },
          {
            id: 'complete',
            label: 'Mark completed',
            icon: 'mdi:check-decagram-outline',
            disabled:
              !['Assigned', 'Waiting Ack', 'Acknowledged'].includes(row.status) ||
              (!substitutionActions.canManageSubstitutions && !isAssignedTeacher),
            onClick: () => substitutionActions.updateSubstitutionStatus(row.id, 'Completed'),
          },
          {
            id: 'reminder',
            label: 'Send reminder',
            icon: 'mdi:bell-ring-outline',
            disabled:
              !substitutionActions.canManageSubstitutions ||
              substitutionActions.isSendingReminder ||
              !canSendSubstitutionReminder(row),
            onClick: async () => {
              try {
                const updated = await substitutionActions.sendSubstitutionReminder(row.id).unwrap();
                substitutionActions.updateSubstitution(row.id, () => mapApiSubstitution(updated));
                const { tone, message } = substitutionReminderFeedback(updated.notificationStatus);
                shikshaMitraToast[tone]({ message });
              } catch {
                shikshaMitraToast.error({
                  message:
                    'Unable to queue the reminder. Check that the duty is awaiting acknowledgement.',
                });
              }
            },
          },
          {
            id: 'change',
            label: 'Request change',
            icon: 'mdi:swap-horizontal',
            disabled: isClosed || !substitutionActions.canManageSubstitutions,
            onClick: () => substitutionActions.openAssignDialog(row.id),
          },
          {
            id: 'cancel',
            label: 'Cancel substitution',
            icon: 'mdi:cancel',
            color: 'error.main',
            disabled: isClosed || !substitutionActions.canManageSubstitutions,
            onClick: () => substitutionActions.updateSubstitutionStatus(row.id, 'Cancelled'),
          },
        ];

        return <AdaptiveThreeDotsActions actions={actions} placement="right-center" />;
      },
    },
  ];

  const availabilityColumns = [
    {
      id: 'teacherName',
      label: 'Teacher',
      filterType: 'string' as const,
      minWidth: 170,
      sticky: true,
      align: 'left' as const,
    },
    {
      id: 'departmentName',
      label: 'Department',
      filterType: 'string' as const,
      minWidth: 140,
      align: 'left' as const,
      render: (value: string) => value || '-',
    },
    {
      id: 'availabilityDate',
      label: 'Date',
      filterType: 'date' as const,
      minWidth: 120,
      align: 'left' as const,
      render: (value: string) => formatViewDate(value),
    },
    {
      id: 'startTime',
      label: 'Start Time',
      filterType: 'string' as const,
      minWidth: 100,
      align: 'center' as const,
      render: (value: string) => value || '-',
    },
    {
      id: 'endTime',
      label: 'End Time',
      filterType: 'string' as const,
      minWidth: 100,
      align: 'center' as const,
      render: (value: string) => value || '-',
    },
    {
      id: 'sourceType',
      label: 'Source',
      filterType: 'enum' as const,
      enumOptions: sourceTypeOptions,
      minWidth: 130,
      align: 'center' as const,
      render: (value: string) =>
        value ? (
          <Label color="default" variant="soft">
            {value}
          </Label>
        ) : (
          '-'
        ),
    },
    {
      id: 'reason',
      label: 'Reason',
      filterType: 'string' as const,
      minWidth: 180,
      align: 'left' as const,
      render: (value: string) => value || '-',
    },
    {
      id: 'affectedLectureCount',
      label: 'Affected Lectures',
      filterType: 'number' as const,
      minWidth: 140,
      align: 'center' as const,
      render: (_value: unknown, record: IData) => {
        const row = record as TeacherAvailabilityRow;
        const coverage = getAvailabilityCoverageState(row);
        const color =
          coverage.total <= 0 ? 'default' : coverage.uncovered <= 0 ? 'success' : 'warning';

        return (
          <Label color={color} variant="soft">
            {coverage.coverageLabel}
          </Label>
        );
      },
    },
    {
      id: 'attachmentName',
      label: 'Attachment',
      filterType: 'string' as const,
      minWidth: 140,
      align: 'left' as const,
      render: (value: string) =>
        value ? (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Iconify
              icon="solar:paperclip-bold"
              width={14}
              height={14}
              sx={{ color: 'text.secondary', flexShrink: 0 }}
            />
            <Typography variant="caption" noWrap sx={{ maxWidth: 120 }}>
              {value}
            </Typography>
          </Stack>
        ) : (
          '-'
        ),
    },
    {
      id: 'remarks',
      label: 'Remarks',
      filterType: 'string' as const,
      minWidth: 160,
      align: 'left' as const,
      render: (value: string) => value || '-',
    },
    {
      id: 'availabilityStatus',
      label: 'Status',
      filterType: 'enum' as const,
      sticky: true,
      stickyPosition: 'right' as const,
      enumOptions: availabilityStatusOptions,
      minWidth: 140,
      render: (value: string) => (
        <Label color={getAvailabilityStatusColor(value)} variant="soft">
          {value || 'Unavailable'}
        </Label>
      ),
    },
    {
      id: 'actions',
      label: 'Action',
      minWidth: 200,
      isFilter: false,
      isSort: false,
      sticky: true,
      stickyPosition: 'right' as const,
      render: (_value: unknown, record: IData) => {
        const row = record as TeacherAvailabilityRow;
        const coverage = getAvailabilityCoverageState(row);

        if (coverage.canCreate && substitutionActions.canManageSubstitutions) {
          return (
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="mdi:plus-circle-outline" width={16} />}
              onClick={() => substitutionActions.handleCreateSubstitutionFromAvailability(row)}
            >
              Create Substitution
            </Button>
          );
        }

        return (
          <Label color={coverage.actionColor} variant="soft">
            {coverage.actionLabel}
          </Label>
        );
      },
    },
  ];

  const myDutyColumns = [
    {
      id: 'date',
      label: 'Date',
      filterType: 'date' as const,
      minWidth: 130,
      sticky: true,
      render: (value: string) => formatViewDate(value),
    },
    { id: 'period', label: 'Period', filterType: 'string' as const, minWidth: 100 },
    { id: 'time', label: 'Time', filterType: 'string' as const, minWidth: 120 },
    {
      id: 'className',
      label: 'Class / Div',
      filterType: 'string' as const,
      minWidth: 120,
      render: (_value: unknown, row: IData) => `${row.className}-${row.divisionName}`,
    },
    { id: 'subjectName', label: 'Subject', filterType: 'string' as const, minWidth: 140 },
    {
      id: 'originalTeacherName',
      label: 'Covering For',
      filterType: 'string' as const,
      minWidth: 170,
    },
    {
      id: 'assignedRoomName',
      label: 'Room',
      filterType: 'string' as const,
      minWidth: 120,
      render: (value: string, row: IData) => value || row.roomName,
    },
    { id: 'reason', label: 'Reason', filterType: 'string' as const, minWidth: 140 },
    {
      id: 'priority',
      label: 'Priority',
      filterType: 'enum' as const,
      enumOptions: priorityOptions,
      minWidth: 110,
      render: (value: SubstitutionPriority) => (
        <Label color={priorityColor[value]} variant="soft">
          {value}
        </Label>
      ),
    },
    {
      id: 'acknowledgementStatus',
      label: 'Acknowledgement',
      filterType: 'enum' as const,
      enumOptions: acknowledgementOptions.filter((o) => o.value !== 'all'),
      minWidth: 160,
      render: (value: AcknowledgementStatus) => renderAck(value),
    },
    {
      id: 'status',
      label: 'Status',
      filterType: 'enum' as const,
      enumOptions: statusOptions.filter((o) => o.value !== 'all'),
      sticky: true,
      stickyPosition: 'right' as const,
      minWidth: 140,
      render: (value: SubstitutionStatus) => renderStatus(value),
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 240,
      isFilter: false,
      isSort: false,
      sticky: true,
      stickyPosition: 'right' as const,
      render: (_value: unknown, item: unknown) => (
        <TeacherDutyActions
          item={item as SubstitutionRow}
          pendingAction={substitutionActions.dutyActions.pendingAction}
          onAction={substitutionActions.dutyActions.open}
        />
      ),
    },
  ];
  return {
    ...substitutionActions,
    renderConflict,
    closeActionMenu,
    substitutionColumns,
    availabilityColumns,
    myDutyColumns,
  };
}
