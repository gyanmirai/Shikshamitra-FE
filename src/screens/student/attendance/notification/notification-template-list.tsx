import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { Box } from '@mui/material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useStudentNotificationTemplatesQuery } from 'src/redux/student/notifications/template-api';
import { notificationTemplateColumns } from 'src/screens/academic/AcademicNotification/Components/notification-template-columns';

import { studentNotificationRecipientLabel } from './notification-events';
import { revisionTone, revisionStatus } from './notification-template-model';

export function NotificationTemplateList({ identity, eventKey, academicMediumId, mediumLabel, canEdit, onOpen }: {
  identity: StudentNotificationOwner;
  eventKey?: string;
  academicMediumId?: string;
  mediumLabel?: string;
  canEdit?: (template: AcademicNotificationTemplate) => boolean;
  onOpen: (template: AcademicNotificationTemplate, showVersions?: boolean) => void;
}) {
  const [pagination, setPagination] = useState({ page: 1, size: 10 });
  const query = useStudentNotificationTemplatesQuery({
    ...identity, eventKey: eventKey ?? '', academicMediumId,
    skipCount: (pagination.page - 1) * pagination.size, maxResultCount: pagination.size,
  }, { skip: !eventKey, refetchOnMountOrArgChange: true, refetchOnFocus: true });
  const columns = notificationTemplateColumns(onOpen, query.isFetching).map((column) => {
    if (column.id === 'revisionState') return {
      ...column, render: (_: unknown, row: { template?: AcademicNotificationTemplate }) => row.template &&
        <Label color={revisionTone(row.template)}>{revisionStatus(row.template)} · V{row.template.revision}</Label>,
    };
    if (column.id !== 'actions') return { ...column, isFilter: false };
    return {
      ...column, width: 116,
      render: (_: unknown, row: { template?: AcademicNotificationTemplate }) => {
        const { template } = row;
        if (!template) return null;
        const editable = canEdit?.(template);
        return <AdaptiveThreeDotsActions sx={{ justifyContent: 'flex-end' }} actions={[
          { id: 'open', label: `${editable ? 'Edit' : 'View'} ${template.templateName}`,
            icon: editable ? GlobalIcons.edit : GlobalIcons.eye, disabled: query.isFetching || query.isError,
            onClick: () => onOpen(template) },
          { id: 'versions', label: `View version history for ${template.templateName}`,
            icon: GlobalIcons.history, disabled: query.isFetching || query.isError, onClick: () => onOpen(template, true) },
        ]} />;
      },
    };
  });

  return (
    <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <CustomizableTable
        tableId="student-notification-templates" tableTitle="Student notification templates"
        columns={columns}
        data={(query.currentData?.items ?? []).map((template) => ({
          ...template, id: template.revisionId, template,
          recipient: studentNotificationRecipientLabel(template.recipientKind), channelLabel: 'In-app',
          scope: template.academicMediumId ? mediumLabel ?? 'Current medium' : 'Whole school',
        }))}
        isLoading={!eventKey || (!query.currentData && query.isFetching)}
        isRefreshing={Boolean(query.currentData) && query.isFetching}
        error={query.error} onRetry={query.refetch}
        isSearch={false} showExport={false}
        noDataText="No templates have been saved for this event and scope."
        isPagination={query.currentData?.totalCount !== 0} serverSidePagination totalCount={query.currentData?.totalCount} maxServerRowsPerPage={100}
        page={pagination.page - 1} rowsPerPage={pagination.size}
        onServerPagination={(page, size) => setPagination({ page, size })}
        wrapperProps={{ sx: { height: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
      />
    </Box>
  );
}
