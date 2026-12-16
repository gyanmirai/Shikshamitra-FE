import type { ReportCardTemplate } from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';
import type { ISubjectFormValues } from 'src/screens/academic/curriculum-management/subjectAssignment/component/type';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { RouterLink } from 'src/routes/components';
import { academicPaths } from 'src/constants/academic-menu';
import { useRef, useMemo, useState, useEffect } from 'react';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Alert, Stack, Button, Typography } from '@mui/material';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';

import { TemplateGroupDialog } from './TemplateGroupDialog';
import { TemplateTableWorkspace } from './TemplateTableWorkspace';
import { type FormStatus, useTemplateDraft } from './use-template-draft';
import { MAX_GROUPS, toDraftValues, type DraftGroup, getGroupStatuses } from './template-draft';

import type { TemplateStatus } from './TemplateGroupsTable';

type Props = {
  initialTemplate: ReportCardTemplate;
  className: string;
  canManage: boolean;
  canOpenSubjectAllocation: boolean;
  newDraftGroup: DraftGroup | null;
  onCloseAddGroup: () => void;
  reloadTemplate: () => Promise<ReportCardTemplate>;
  onFormStatus: (status: FormStatus) => void;
  requestNavigation: (proceed: () => void) => void;
};

export function TemplateEditor({
  initialTemplate,
  className,
  canManage,
  canOpenSubjectAllocation,
  newDraftGroup,
  onCloseAddGroup,
  reloadTemplate,
  onFormStatus,
  requestNavigation,
}: Props) {
  const draft = useTemplateDraft(initialTemplate, reloadTemplate);
  const editorBody = useRef<HTMLDivElement>(null);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [removeIndex, setRemoveIndex] = useState<number | null>(null);
  const [groupDirty, setGroupDirty] = useState(false);
  const [showPublishConfirmation, setShowPublishConfirmation] = useState(false);
  const { template, busy, issue } = draft;
  const { activeRevision, availableSubjects, concurrencyStamp, draftGroups } = template;
  const editable = canManage && template.canManage;
  const groups = useMemo(() => toDraftValues(draftGroups).groups, [draftGroups]);
  const displayedGroups = editable ? groups : (activeRevision?.groups ?? groups);
  const subjectNames = new Map(availableSubjects.map(({ id, name }) => [id, name]));
  const displayedSubjectIds = new Set(displayedGroups.flatMap(({ subjectIds }) => subjectIds));
  const needsSubjectColors = availableSubjects.some(
    ({ id, color }) => displayedSubjectIds.has(id) && !color?.trim()
  );
  const { currentData } = useGetSubjectAssignmentsQuery(
    needsSubjectColors
      ? { standardId: template.standardId, status: 'all', pageSize: 100 }
      : skipToken
  );
  const subjectColors = new Map<string, string>();
  const classAssignments: ISubjectFormValues[] = currentData?.data?.items ?? [];
  classAssignments.forEach(({ subjects }) => {
    subjects?.forEach((subject) => {
      const color = subject.color?.trim() || subject.subject?.color?.trim();
      if (subject.subjectId && displayedSubjectIds.has(subject.subjectId) && color) {
        subjectColors.set(subject.subjectId, color);
      }
    });
  });
  const displaySubjects = availableSubjects.map((subject) => ({
    ...subject,
    color: subject.color?.trim() || subjectColors.get(subject.id),
  }));
  const isAdding = newDraftGroup !== null;
  const group = newDraftGroup ?? (editIndex === null ? null : groups[editIndex]);
  const removal = removeIndex === null ? null : groups[removeIndex];
  const addRestriction = !isAdding
    ? undefined
    : availableSubjects.length < 2
      ? 'Assign at least two subjects to this class to add a group.'
      : groups.length >= MAX_GROUPS
        ? `This template already has ${MAX_GROUPS} groups.`
        : undefined;
  const canPublishEmptyTemplate = !concurrencyStamp && groups.length === 0;
  const canPublish = template.hasUnactivatedChanges || canPublishEmptyTemplate;
  const hasVisibleDraft = template.hasUnactivatedChanges && (editable || !activeRevision);
  let emptyStatus: TemplateStatus = 'default';
  if (activeRevision) emptyStatus = hasVisibleDraft ? 'pending' : 'published';
  else if (hasVisibleDraft) emptyStatus = 'draft';
  const groupStatuses = getGroupStatuses(displayedGroups, activeRevision?.groups ?? []);

  useEffect(() => {
    onFormStatus({ dirty: groupDirty, busy, canManage: editable });
  }, [groupDirty, busy, editable, onFormStatus]);

  const closeGroupEditor = () => {
    setGroupDirty(false);
    draft.clearIssue();
    if (isAdding) onCloseAddGroup();
    else setEditIndex(null);
  };

  const closeRemoval = () => {
    setRemoveIndex(null);
    draft.clearIssue();
  };

  const reloadAction = issue?.conflict && (
    <Button
      type="button"
      size="small"
      variant="outlined"
      color="inherit"
      startIcon={<Iconify icon={GlobalIcons.refresh} />}
      loading={draft.isReloading}
      disabled={busy}
      onClick={() =>
        requestNavigation(async () => {
          if (await draft.reload()) {
            closeGroupEditor();
            closeRemoval();
            setShowPublishConfirmation(false);
          }
        })
      }
    >
      Reload template
    </Button>
  );
  const errorAlert = issue && (
    <Alert severity={issue.conflict && !draft.reloadError ? 'warning' : 'error'}>
      {draft.reloadError || issue.message}
    </Alert>
  );

  return (
    <>
      <TemplateTableWorkspace
        region={editorBody}
        groups={displayedGroups}
        groupStatuses={groupStatuses}
        subjects={displaySubjects}
        editable={editable}
        busy={busy}
        emptyStatus={emptyStatus}
        onEdit={setEditIndex}
        onRemove={setRemoveIndex}
        onPublish={
          canPublish
            ? () => {
                draft.clearIssue();
                setShowPublishConfirmation(true);
              }
            : undefined
        }
      />
      {editable && group && (
        <TemplateGroupDialog
          title={isAdding ? 'Add Subject Group' : 'Edit Subject Group'}
          group={group}
          siblings={groups.filter((_, index) => index !== editIndex)}
          subjects={availableSubjects}
          subjectNames={subjectNames}
          onDirtyChange={setGroupDirty}
          onClose={closeGroupEditor}
          busy={busy}
          formDisabled={Boolean(addRestriction) || Boolean(issue?.conflict)}
          restriction={addRestriction}
          feedback={
            <>
              {errorAlert}
              {reloadAction}
              {addRestriction && canOpenSubjectAllocation && availableSubjects.length < 2 && (
                <Button
                  component={RouterLink}
                  href={academicPaths.curriculum.subjectsAssignment}
                  size="small"
                  color="inherit"
                >
                  Open Subject Allocation
                </Button>
              )}
            </>
          }
          onApply={async (values) => {
            const updated = [...groups];
            updated.splice(editIndex ?? groups.length, editIndex === null ? 0 : 1, values);
            if (await draft.save(updated)) closeGroupEditor();
          }}
          requestNavigation={requestNavigation}
        />
      )}
      <ConfirmDialog
        open={editable && Boolean(removal)}
        disableCancel={busy}
        onClose={closeRemoval}
        title="Remove Subject Group?"
        icon="warning"
        content={
          removal && (
            <Stack spacing={1.5}>
              <Typography variant="body2">
                Remove <strong>{removal.label}</strong> from this class’s draft? The published
                template stays active until you publish the changes.
              </Typography>
              {errorAlert}
              {reloadAction}
            </Stack>
          )
        }
        action={
          <Button
            type="button"
            size="small"
            variant="contained"
            color="error"
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            loading={draft.saving}
            disabled={busy || Boolean(issue?.conflict)}
            onClick={async () => {
              if (await draft.save(groups.filter((_, index) => index !== removeIndex))) {
                closeRemoval();
                requestAnimationFrame(() => editorBody.current?.focus({ preventScroll: true }));
              }
            }}
          >
            Remove group
          </Button>
        }
      />
      <ConfirmDialog
        open={editable && showPublishConfirmation}
        disableCancel={busy}
        onClose={() => setShowPublishConfirmation(false)}
        title="Publish Template?"
        icon="info"
        content={
          <Stack spacing={1.5}>
            <Typography variant="body2">
              Publish the saved template for <strong>{className}</strong>. It applies to future
              report cards for this class.
            </Typography>
            {groups.length === 0 && (
              <Typography variant="body2">Each subject will appear on its own row.</Typography>
            )}
            {errorAlert}
            {reloadAction}
          </Stack>
        }
        action={
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.publish} />}
            loading={draft.activating || draft.saving}
            disabled={busy || Boolean(issue?.conflict)}
            onClick={async () => {
              const stamp = concurrencyStamp ?? (await draft.save([], false))?.concurrencyStamp;
              if (stamp && (await draft.activate(stamp))) {
                setShowPublishConfirmation(false);
                requestAnimationFrame(() => editorBody.current?.focus({ preventScroll: true }));
              }
            }}
          >
            Publish template
          </Button>
        }
      />
    </>
  );
}
