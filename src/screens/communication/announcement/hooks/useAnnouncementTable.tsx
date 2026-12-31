import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';
import type { AnnouncementDeliveryStatus } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import dayjs from 'dayjs';
import { useCallback } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Button, Typography } from '@mui/material';
import { SubjectColorIndicator } from 'src/components/subject-color/SubejctColor';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  AnnouncementStatus,
  AnnouncementStatusColor,
  AnnouncementStatusOptions,
} from 'src/enums/communication_announcement_status_type';

import { formatAnnouncementDateTime } from '../announcementDateTime';

import type { ISchoolWiseAnnouncement } from '../type';

interface UseAnnouncementTableProps {
  status?: string;
  showCompletedSending?: boolean;
  onViewDelivery?: (
    announcement: ISchoolWiseAnnouncement,
    status: AnnouncementDeliveryStatus
  ) => void;

  canEdit: boolean;
  canPublish: boolean;
  canDelete: boolean;
  onRemove: (row: ISchoolWiseAnnouncement) => void;
  onEdit: (row: ISchoolWiseAnnouncement) => void;
  onDelete: (row: ISchoolWiseAnnouncement) => void;
  onPublish: (row: ISchoolWiseAnnouncement) => void;
}

export const useAnnouncementTable = ({
  status,
  showCompletedSending,
  onViewDelivery,
  canEdit,
  canPublish,
  canDelete,
  onRemove,
  onEdit,
  onDelete,
  onPublish,
}: UseAnnouncementTableProps) => {
  // Memoization Justification: Complex column definition object creation
  const getColumns = useCallback(
    (): IColumn[] => {
      // Shared column definitions to avoid duplication
      const baseColumns: IColumn[] = [
        {
          id: 'title',
          label: 'Announcement',
          align: 'left',
          sticky: true,
          stickyOnMobile: false,
          rowHeader: true,
          isFilter: true,
          filterType: 'string',
        },
        {
          id: 'type',
          isFilter: true,
          filterType: 'string',
          label: 'Type',
          align: 'left',
          render: (value, row) => (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {row.type?.map((aud: any, index: number) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <SubjectColorIndicator color={aud.color} />
                  <Typography variant="caption" fontSize="13px">
                    {aud.announcementType}
                  </Typography>
                </Box>
              ))}
            </Box>
          ),
        },
        {
          id: 'audience',
          isFilter: true,
          filterType: 'string',
          label: 'Audience',
          align: 'left',
          render: (_, row) => row.autoGroup ? 'Auto group' : row.audience?.length ? (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {row.audience?.map((aud: any) => (
                <Box key={aud.value} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <SubjectColorIndicator color={aud.color} />
                  <Typography variant="caption" fontSize="13px">
                    {aud.name}
                  </Typography>
                </Box>
              ))}
            </Box>
          ) : '—',
        },
        {
          id: 'startDate',
          label: 'Publish date and time',
          filterType: 'dateTime',
          isFilter: true,
          align: 'left',
          minWidth: 150,
          render: (value) => (
            <Typography variant="caption" fontSize="13px">
              {formatAnnouncementDateTime(value ?? null)}
            </Typography>
          ),
        },
        {
          id: 'endDate',
          label: 'Due date and time',
          filterType: 'dateTime',
          isFilter: true,
          align: 'left',
          minWidth: 150,
          render: (value) => (
            <Typography variant="caption" fontSize="13px">
              {formatAnnouncementDateTime(value ?? null)}
            </Typography>
          ),
        },
        {
          id: 'createdBy',
          label: 'Created By',
          isFilter: true,
          filterType: 'string',
          align: 'left',
          minWidth: 120,
        },
        {
          id: 'createdOn',
          label: 'Created On',
          filterType: 'dateTime',
          isFilter: true,
          align: 'left',
          minWidth: 120,
          render: (value) => (
            <Typography fontSize="13px">{formatAnnouncementDateTime(value ?? null)}</Typography>
          ),
        },
      ];

      if (status === 'Delivered' || status === 'Completed') {
        const deliveryColumns: {
          id: string;
          label: AnnouncementDeliveryStatus;
          color: 'warning' | 'success' | 'error';
        }[] = [
          ...(status === 'Delivered' || showCompletedSending
            ? [{ id: 'sendingCount', label: 'Sending' as const, color: 'warning' as const }]
            : []),
          { id: 'sentCount', label: 'Sent', color: 'success' },
          { id: 'failedCount', label: 'Failed', color: 'error' },
        ];
        baseColumns.push(
          ...deliveryColumns.map(({ id, label, color }): IColumn => ({
            id,
            label,
            align: 'right',
            valueType: 'number',
            minWidth: 85,
            isFilter: false,
            disableRowAction: true,
            render: (value, row) => (
              <Button
                type="button"
                size="small"
                color={color}
                disabled={!value || row.canManage === false}
                aria-label={`View ${value ?? 0} ${label.toLowerCase()} deliveries for ${row.title}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onViewDelivery?.(row as ISchoolWiseAnnouncement, label);
                }}
                sx={{ minWidth: 32, px: 0.5, fontWeight: 600 }}
              >
                {value ?? 0}
              </Button>
            ),
          }))
        );
      }

      baseColumns.push({
        id: 'status',
        label: 'Status',
        align: 'left',
        isFilter: true,
        filterType: 'enum',
        minWidth: 100,
        enumOptions: AnnouncementStatusOptions,
        sticky: true,
        stickyPosition: 'right',
        render: (value) => (
          <Label
            variant="soft"
            color={AnnouncementStatusColor[value as AnnouncementStatus] ?? 'default'}
          >
            {AnnouncementStatus[value as AnnouncementStatus] ?? 'Unknown'}
          </Label>
        ),
      });

      if (!canEdit && !canPublish && !canDelete) return baseColumns;

      baseColumns.push({
        id: 'action',
        label: 'Actions',
        isSort: false,
        isFilter: false,
        align: 'left',
        minWidth: 112,
        disableRowAction: true,
        excludeFromExport: true,
        sticky: true,
        stickyPosition: 'right',
        render: (_, row) => {
          const announcement = row as ISchoolWiseAnnouncement;
          const rowActions: AdaptiveThreeDotsAction[] = [];
          if (announcement.canManage === false) return null;
          const isDraft = announcement.status === AnnouncementStatus.Draft;
          if (canEdit && (announcement.canEdit ?? isDraft)) {
            rowActions.push({
              id: 'edit',
              label: 'Edit',
              ariaLabel: `Edit ${announcement.title}`,
              icon: GlobalIcons.edit,
              onClick: () => onEdit(announcement),
            });
          }
          if (isDraft && canPublish) {
            rowActions.push({
              id: 'publish',
              label: 'Publish now',
              ariaLabel: `Publish ${announcement.title} now`,
              icon: GlobalIcons.tick,
              disabled: Boolean(announcement.endDate && !dayjs(announcement.endDate).isAfter(dayjs())),
              onClick: () => onPublish(announcement),
            });
          }
          if (isDraft && canDelete) {
            rowActions.push({
              id: 'delete',
              label: 'Delete',
              ariaLabel: `Delete ${announcement.title}`,
              icon: GlobalIcons.delete,
              color: 'error.main',
              onClick: () => onDelete(announcement),
            });
          }
          if (
            canDelete &&
            (announcement.status === AnnouncementStatus.Scheduled ||
              announcement.status === AnnouncementStatus.Sending ||
              announcement.status === AnnouncementStatus.Failed ||
              announcement.status === AnnouncementStatus.Delivered ||
              announcement.status === AnnouncementStatus.Completed)
          ) {
            rowActions.push({
              id: 'remove',
              label: 'Remove',
              ariaLabel: `Remove ${announcement.title}`,
              icon: GlobalIcons.delete,
              color: 'error.main',
              onClick: () => onRemove(announcement),
            });
          }
          return (
            <AdaptiveThreeDotsActions
              actions={rowActions}
              moreLabel={`More actions for ${announcement.title}`}
            />
          );
        },
      });

      return baseColumns;
    },
    [status, showCompletedSending, onViewDelivery, canEdit, canPublish, canDelete, onRemove, onEdit, onDelete, onPublish]
  );

  return {
    getColumns,
  };
};
