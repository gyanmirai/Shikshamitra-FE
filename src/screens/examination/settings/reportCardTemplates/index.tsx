'use client';

import type { RootState } from 'src/redux/store';
import type { Board, Medium, AcademicYear } from 'src/types/school';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { Card, Alert, Stack, Button } from '@mui/material';
import { EmptyContent } from 'src/components/empty-content';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { academicPaths, academicPermissions } from 'src/constants/academic-menu';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';

import { TemplateEditor } from './TemplateEditor';
import { useClassTemplate } from './use-class-template';
import { TemplateGroupsTable } from './TemplateGroupsTable';
import { newGroup, getClassOptions, type DraftGroup } from './template-draft';

import type { FormStatus } from './use-template-draft';

const { reportCardTemplates } = academicPermissions.examination.settings;

function TemplateClassWorkspace({
  medium,
  canManage,
  canOpenSubjectAllocation,
}: {
  medium: Partial<Medium>;
  canManage: boolean;
  canOpenSubjectAllocation: boolean;
}) {
  const { push } = useRouter();
  const [formStatus, setFormStatus] = useState<FormStatus | null>(null);
  const [newDraftGroup, setNewDraftGroup] = useState<DraftGroup | null>(null);
  const options = getClassOptions(medium);
  const defaultClassId = medium.id ? options[0]?.value : undefined;
  const { selection, openTemplate, reloadTemplate } = useClassTemplate(defaultClassId);
  const selected = options.find(({ value }) => value === (selection?.classId ?? defaultClassId));
  const { requestNavigation, confirmation } = useUnsavedNavigation(Boolean(formStatus?.dirty), {
    push,
    guardContextChanges: true,
    blockNavigation: formStatus?.busy,
    description: 'Discard your unsaved changes to this template?',
  });

  const hasClasses = Boolean(medium.id && options.length);
  const canAdd =
    canManage &&
    selection?.status === 'loaded' &&
    (formStatus?.canManage ?? selection.template.canManage);
  const isLoading = Boolean(selected && (!selection || selection.status === 'loading'));
  const loadError = selection?.status === 'error' && selection;

  return (
    <Stack spacing={1} sx={{ height: 1, minHeight: 0, minWidth: 0, pb: 1 }}>
      <CustomBreadcrumbs
        heading="Report Card Templates"
        headingComponent="h1"
        showDivider
        description="Choose a class to manage its report card subject groups. Publish the saved template from the Actions column."
        links={[
          { name: 'Academics', href: academicPaths.dashboard },
          { name: 'Examination' },
          { name: 'Settings' },
          { name: 'Report Card Templates' },
        ]}
      />
      {hasClasses && (
        <Card
          component="section"
          aria-label="Class filter"
          sx={{
            p: 1,
            boxShadow: 4,
            flexShrink: 0,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
          }}
        >
          <CustomSelect
            id="report-card-template-class"
            name="report-card-template-class"
            label="Class"
            size="small"
            fullWidth
            formControlProps={{ sx: { width: { xs: 1, sm: 248 }, maxWidth: 1 } }}
            options={options}
            value={selected?.value ?? ''}
            disabled={formStatus?.busy}
            onChange={(value) => {
              if (value === selected?.value) return;
              requestNavigation(() => {
                setFormStatus(null);
                setNewDraftGroup(null);
                openTemplate(String(value));
              });
            }}
          />
          {canAdd && (
            <Button
              type="button"
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              disabled={!formStatus || formStatus.busy}
              onClick={() => setNewDraftGroup(newGroup())}
              sx={{ ml: 'auto' }}
            >
              Add group
            </Button>
          )}
        </Card>
      )}
      {confirmation}
      {!hasClasses ? (
        <EmptyContent
          filled
          title={medium.id ? 'No classes available' : 'Select an academic context'}
          description={
            medium.id
              ? 'Choose a different academic context to access its classes.'
              : 'Select an academic year, board and medium to find a class.'
          }
          sx={{ minHeight: 0, overflowY: 'auto', py: 2 }}
        />
      ) : selected && selection?.status === 'loaded' ? (
        <TemplateEditor
          key={selected.value}
          initialTemplate={selection.template}
          className={selected.label}
          canManage={canManage}
          canOpenSubjectAllocation={canOpenSubjectAllocation}
          newDraftGroup={newDraftGroup}
          onCloseAddGroup={() => setNewDraftGroup(null)}
          reloadTemplate={() => reloadTemplate(selected.value)}
          onFormStatus={setFormStatus}
          requestNavigation={requestNavigation}
        />
      ) : (
        <Stack
          sx={{ flex: 1, minHeight: 0 }}
          aria-label={isLoading ? 'Loading report card template' : undefined}
          role={isLoading ? 'status' : undefined}
        >
          <TemplateGroupsTable
            isLoading={isLoading}
            errorContent={
              loadError && selected ? (
                <Alert
                  severity={loadError.forbidden ? 'warning' : 'error'}
                  action={
                    !loadError.forbidden && (
                      <Button
                        size="small"
                        color="inherit"
                        onClick={() => openTemplate(selected.value)}
                      >
                        Retry
                      </Button>
                    )
                  }
                >
                  {loadError.forbidden
                    ? 'You need access to the whole class to view its report card template.'
                    : 'Unable to load this class’s report card template.'}
                </Alert>
              ) : undefined
            }
          />
        </Stack>
      )}
    </Stack>
  );
}

export default function ReportCardTemplates() {
  const { currentYear, currentBoard, currentMedium } = useSelector(
    (state: RootState) => state.globalState
  );
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canManage = hasGrantedPermission(permissions, `${reportCardTemplates}.Manage`);
  const canOpenSubjectAllocation = hasNavigationPermission(
    permissions,
    academicPermissions.curriculum.subjectsAssignment
  );
  const medium: Partial<Medium> = currentMedium;
  const contextKey = [
    (currentYear as Partial<AcademicYear>).id,
    (currentBoard as Partial<Board>).id,
    medium.id,
  ].join('/');

  return (
    <TemplateClassWorkspace
      key={contextKey}
      medium={medium}
      canManage={canManage}
      canOpenSubjectAllocation={canOpenSubjectAllocation}
    />
  );
}
