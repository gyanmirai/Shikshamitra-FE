import type { StudentNotificationCatalogueState } from 'src/redux/student/notifications/api';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import CustomSelect from 'src/components/custom-select';
import { Box, Alert, Stack, Button, Skeleton } from '@mui/material';

import { studentNotificationEvent } from './notification-events';
import { useStudentNotificationScope } from './use-notification-scope';
import { NotificationTemplateList } from './notification-template-list';

import type { StudentNotificationAccess } from './use-notification-access';

export function StudentNotificationTemplates({ access, catalogue }: {
  access: StudentNotificationAccess;
  catalogue: StudentNotificationCatalogueState;
}) {
  const params = useSearchParams();
  const scope = useStudentNotificationScope(access.identity, catalogue.currentData?.canAccessWholeSchoolScope);
  const [eventKey, setEventKey] = useState(params.get('templateEvent') ?? '');
  const [filter, setFilter] = useState(params.get('templateScope') ?? '');
  const events = (catalogue.currentData?.events ?? []).flatMap((event) => {
    const details = studentNotificationEvent(event.definition.eventKey);
    return details ? [{ event, details }] : [];
  });
  const selection = events.find(({ details }) => details.key === eventKey) ?? events[0];
  const schoolAccess = scope.options.some((option) => option.value === 'school');
  const medium = filter === 'school' ? undefined : scope.mediums.find(({ value }) => value === filter) ?? scope.mediums[0];
  const academicMediumId = medium?.value;

  if (catalogue.isError || scope.error) return (
    <Alert severity="error" sx={{ mx: 1 }} action={<Button size="small" onClick={() => {
      if (catalogue.isError) catalogue.refetch();
      if (scope.error) scope.retry();
    }}>Retry</Button>}>Template events or academic scope could not be loaded.</Alert>
  );
  if (scope.isLoading || (catalogue.isFetching && !catalogue.currentData)) {
    return <Skeleton role="status" aria-label="Loading template events and scope" height={56} sx={{ mx: 1 }} />;
  }
  if (!scope.options.length) return (
    <Alert severity="info" sx={{ mx: 1 }}>Select an academic year, board, and medium you can access.</Alert>
  );
  if (!selection) return <Alert severity="info" sx={{ mx: 1 }}>No notification events are available.</Alert>;
  const { event } = selection;
  const options = events
    .map(({ details: { key, label, category } }) => ({ value: key, label, category }))
    .sort((a, b) => a.category.localeCompare(b.category));

  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ px: 1 }}>
        <Box sx={{ width: { xs: 1, sm: 250 } }}>
          <CustomSelect label="Notification event" size="small" value={event.definition.eventKey}
            options={options} groupKey="category"
            onChange={(value) => setEventKey(String(value))} />
        </Box>
        {scope.mediums.length > 0 && (
          <Box sx={{ width: { xs: 1, sm: 250 } }}>
            <CustomSelect label="Template scope" size="small" value={academicMediumId ?? 'school'}
              options={[...scope.mediums.map(({ value, label }) => ({ value, label })), { value: 'school', label: 'Whole school' }]}
              onChange={(value) => setFilter(String(value))} />
          </Box>
        )}
      </Stack>
      <NotificationTemplateList
        key={JSON.stringify([event.definition.eventKey, academicMediumId])}
        access={access} event={event} academicMediumId={academicMediumId}
        mediumLabel={medium?.label ?? 'Current medium'} schoolAccess={schoolAccess} mediumAccess={medium?.canManage ?? false}
      />
    </>
  );
}
