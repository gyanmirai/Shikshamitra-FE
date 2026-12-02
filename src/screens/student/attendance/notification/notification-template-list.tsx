import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import { useStudentNotificationTemplatesQuery } from 'src/redux/student/notifications/template-api';
import { notificationTemplateColumns } from 'src/screens/academic/AcademicNotification/Components/notification-template-columns';

import { revisionStatus } from './notification-template-model';
import { studentNotificationRecipientLabel } from './notification-events';
import { NotificationTemplateDialog } from './notification-template-dialog';
import { NotificationTemplateStarters } from './notification-template-starters';

import type { StudentNotificationAccess } from './use-notification-access';

export function NotificationTemplateList({ access, event, academicMediumId, mediumLabel, schoolAccess, mediumAccess }: {
  access: StudentNotificationAccess;
  event: AcademicNotificationEvent;
  academicMediumId?: string;
  mediumLabel: string;
  schoolAccess: boolean;
  mediumAccess: boolean;
}) {
  const [pagination, setPagination] = useState({ page: 1, size: 10 });
  const [editor, setEditor] = useState<{ template?: AcademicNotificationTemplate }>();
  const {eventKey} = event.definition;
  const query = useStudentNotificationTemplatesQuery({
    ...access.identity, eventKey, academicMediumId,
    skipCount: (pagination.page - 1) * pagination.size, maxResultCount: pagination.size,
  }, { refetchOnMountOrArgChange: true, refetchOnFocus: true });
  const selectedMedium = editor?.template ? editor.template.academicMediumId : academicMediumId ?? null;
  const selectedAccess = selectedMedium ? mediumAccess && selectedMedium === academicMediumId : schoolAccess;
  const canCreate = access.canManage && (academicMediumId ? mediumAccess : schoolAccess);
  const canInitialize = access.canManage && schoolAccess;

  return (
    <>
      {(canInitialize || canCreate) && (
        <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="flex-end" sx={{ px: 1 }}>
          {canInitialize && <NotificationTemplateStarters identity={access.identity} eventKey={eventKey} />}
          {canCreate && (
            <Button size="small" variant="contained" onClick={() => setEditor({})}
              startIcon={<Iconify icon={GlobalIcons.addIcon} width={16} />}>New template</Button>
          )}
        </Stack>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="student-notification-templates" tableTitle="Student notification templates"
          columns={notificationTemplateColumns((template) => setEditor({ template }), query.isFetching)
            .map((column) => ({ ...column, isFilter: false }))}
          data={(query.currentData?.items ?? []).map((template) => ({
            ...template, id: template.revisionId, template,
            recipient: studentNotificationRecipientLabel(template.recipientKind), channelLabel: 'In-app',
            scope: template.academicMediumId ? mediumLabel : 'Whole school',
            revisionState: `V${template.revision} · ${revisionStatus(template)}`,
          }))}
          isLoading={!query.currentData && query.isFetching}
          isRefreshing={Boolean(query.currentData) && query.isFetching}
          error={query.error} onRetry={query.refetch}
          isSearch={false} showExport={false}
          noDataText="No templates have been saved for this event and scope."
          serverSidePagination totalCount={query.currentData?.totalCount ?? 0} maxServerRowsPerPage={100}
          page={pagination.page - 1} rowsPerPage={pagination.size}
          onServerPagination={(page, size) => setPagination({ page, size })}
          wrapperProps={{ sx: { height: 1, minHeight: 0 } }}
          tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
        />
      </Box>
      {editor && (
        <NotificationTemplateDialog
          identity={access.identity} event={event} initialTemplate={editor.template}
          academicMediumId={selectedMedium} scopeLabel={selectedMedium ? mediumLabel : 'Whole school'}
          canManage={access.canManage && selectedAccess} canRemove={access.canRemove && selectedAccess}
          onClose={() => setEditor(undefined)}
        />
      )}
    </>
  );
}
