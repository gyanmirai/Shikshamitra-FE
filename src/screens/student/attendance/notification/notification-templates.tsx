import type { StudentNotificationCatalogueState } from 'src/redux/student/notifications/api';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { useRouter, useSearchParams } from 'next/navigation';
import { Box, Alert, Stack, Button, Skeleton } from '@mui/material';

import { useStudentNotificationScope } from './use-notification-scope';
import { NotificationTemplateList } from './notification-template-list';
import { NotificationTemplateDialog } from './notification-template-dialog';
import { NotificationTemplateStarters } from './notification-template-starters';
import { NotificationTemplateVersionsDialog } from './notification-template-preview';
import { studentNotificationHref, studentNotificationEvent } from './notification-events';
import { notificationFilterFieldSx, StudentNotificationFilters } from './notification-filters';

import type { StudentNotificationAccess } from './use-notification-access';

export function StudentNotificationTemplates({ access, catalogue, actionsContainer }: {
  access: StudentNotificationAccess;
  catalogue: StudentNotificationCatalogueState;
  actionsContainer: HTMLDivElement | null;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const scope = useStudentNotificationScope(access.identity, catalogue.currentData?.canAccessWholeSchoolScope);
  const [editor, setEditor] = useState<{ contextKey: string; template?: AcademicNotificationTemplate; showVersions?: boolean }>();
  const eventKey = params.get('templateEvent');
  const filter = params.get('templateScope');
  const events = (catalogue.currentData?.events ?? []).flatMap((event) => {
    const details = studentNotificationEvent(event.definition.eventKey);
    return details ? [{ event, details }] : [];
  });
  const selection = events.find(({ details }) => details.key === eventKey) ?? events[0];
  const schoolAccess = scope.options.some((option) => option.value === 'school');
  const medium = filter === 'school' ? undefined : scope.mediums.find(({ value }) => value === filter) ?? scope.mediums[0];
  const academicMediumId = medium?.value;

  if (catalogue.isError || scope.error) return (
    <Alert severity="error" sx={{ mx: 1 }} action={<Button size="small" variant="outlined" color="inherit" onClick={() => {
      if (catalogue.isError) catalogue.refetch();
      if (scope.error) scope.retry();
    }}>Retry</Button>}>Template events or academic scope could not be loaded.</Alert>
  );
  if (scope.isLoading || (catalogue.isFetching && !catalogue.currentData)) {
    return (<>
      <StudentNotificationFilters label="Template filters">
        <Skeleton role="status" aria-label="Loading template events and scope" variant="rounded" height={38} sx={notificationFilterFieldSx} />
        <Skeleton variant="rounded" height={38} sx={notificationFilterFieldSx} />
      </StudentNotificationFilters>
      <NotificationTemplateList identity={access.identity} onOpen={() => {}} />
    </>);
  }
  if (!scope.options.length) return (
    <Alert severity="info" sx={{ mx: 1 }}>Select an academic year, board, and medium you can access.</Alert>
  );
  if (!selection) return <Alert severity="info" sx={{ mx: 1 }}>No notification events are available.</Alert>;
  const { event } = selection;
  const selectedKey = event.definition.eventKey;
  const contextKey = JSON.stringify([selectedKey, academicMediumId]);
  const currentEditor = editor?.contextKey === contextKey ? editor : undefined;
  const selectedMedium = currentEditor?.template ? currentEditor.template.academicMediumId : academicMediumId ?? null;
  const selectedAccess = selectedMedium ? Boolean(medium?.canManage && selectedMedium === academicMediumId) : schoolAccess;
  const canCreate = access.canManage && (academicMediumId ? medium?.canManage : schoolAccess);
  const canInitialize = access.canManage && schoolAccess;
  const options = events
    .map(({ details: { key, label, category } }) => ({ value: key, label, category }))
    .sort((a, b) => a.category.localeCompare(b.category));
  const creatableScopeOptions = [
    ...(schoolAccess ? [{ value: 'school', label: 'Whole school' }] : []),
    ...scope.mediums.filter(({ canManage }) => canManage).map(({ value, label }) => ({ value, label })),
  ];

  function changeFilters(nextEvent: string, nextScope: string) {
    const next = Object.fromEntries(params.entries());
    router.push(studentNotificationHref('templates', { ...next, templateEvent: nextEvent, templateScope: nextScope }), { scroll: false });
  }

  return (
    <>
      <StudentNotificationFilters label="Template filters">
        <Box sx={notificationFilterFieldSx}>
          <CustomSelect label="Notification event" size="small" fullWidth value={selectedKey}
            options={options} groupKey="category"
            onChange={(value) => changeFilters(String(value), academicMediumId ?? 'school')} />
        </Box>
        {scope.mediums.length > 0 && (
          <Box sx={notificationFilterFieldSx}>
            <CustomSelect label="Template scope" size="small" fullWidth value={academicMediumId ?? 'school'}
              options={[...scope.mediums.map(({ value, label }) => ({ value, label })), { value: 'school', label: 'Whole school' }]}
              onChange={(value) => changeFilters(selectedKey, String(value))} />
          </Box>
        )}
      </StudentNotificationFilters>
      <NotificationTemplateList
        key={contextKey} identity={access.identity} eventKey={selectedKey} academicMediumId={academicMediumId}
        mediumLabel={medium?.label} canEdit={(template) => access.canManage && template.isCurrent && !template.isRetired &&
          Boolean(template.academicMediumId ? medium?.canManage && template.academicMediumId === academicMediumId : schoolAccess)}
        onOpen={(template, showVersions) => setEditor({ contextKey, template, showVersions })}
      />
      {currentEditor?.showVersions && currentEditor.template ? (
        <NotificationTemplateVersionsDialog identity={access.identity} template={currentEditor.template}
          onClose={() => setEditor(undefined)} />
      ) : currentEditor && (
        <NotificationTemplateDialog identity={access.identity} event={event}
          events={events.map(({ event: option, details }) => ({ event: option, label: details.label, category: details.category }))}
          scopeOptions={creatableScopeOptions} initialTemplate={currentEditor.template}
          academicMediumId={selectedMedium} scopeLabel={selectedMedium ? medium?.label ?? 'Current medium' : 'Whole school'}
          canManage={access.canManage && selectedAccess} canRemove={access.canRemove && selectedAccess}
          onClose={(createdContext) => {
            if (createdContext) changeFilters(createdContext.eventKey, createdContext.academicMediumId ?? 'school');
            setEditor(undefined);
          }} />
      )}
      {actionsContainer && (canInitialize || canCreate) && createPortal(
        <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="flex-end" sx={{ ml: 'auto', p: 1, minWidth: 0 }}>
          {canInitialize && <NotificationTemplateStarters key={selectedKey} identity={access.identity} eventKey={selectedKey}
            onAdded={() => { if (academicMediumId) changeFilters(selectedKey, 'school'); }} />}
          {canCreate && (
            <Button size="small" variant="contained" color="inherit" onClick={() => setEditor({ contextKey })}
              startIcon={<Iconify icon={GlobalIcons.addIcon} width={16} />}>New template</Button>
          )}
        </Stack>,
        actionsContainer
      )}
    </>
  );
}
