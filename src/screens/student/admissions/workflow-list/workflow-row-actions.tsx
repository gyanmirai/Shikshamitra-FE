import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type { AdmissionWorkflow } from 'src/redux/student/admissions/admission-workflows-api';

import { GlobalIcons } from 'src/utils/icons';
import { useResponsive } from 'src/hooks/use-responsive';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { isAdmissionWorkflowPublishable } from '../workflow-access';

export type WorkflowActionPermissions = {
  canEdit: boolean;
  canDelete: boolean;
  canCreateVersion: boolean;
  canArchive: boolean;
  canReopen: boolean;
  canPublish?: boolean;
};

type Props = WorkflowActionPermissions & {
  workflow: AdmissionWorkflow;
  onEdit: () => void;
  onCreateVersion: () => void;
  onArchive: () => void;
  onReopen: () => void;
  onDelete: () => void;
  onPublish?: () => void;
  publishing?: boolean;
  creatingVersion?: boolean;
  busy?: boolean;
};

export function WorkflowRowActions({
  workflow,
  canEdit,
  canDelete,
  canCreateVersion,
  canArchive,
  canReopen,
  canPublish,
  publishing = false,
  creatingVersion = false,
  busy = false,
  onEdit,
  onCreateVersion,
  onArchive,
  onReopen,
  onDelete,
  onPublish,
}: Props) {
  const isMobile = useResponsive('down', 'sm');
  const directActionLimit = 2;
  const actions: AdaptiveThreeDotsAction[] = [];
  const showPublish = Boolean(canPublish && isAdmissionWorkflowPublishable(workflow.status));
  const deleteAction: AdaptiveThreeDotsAction = {
    id: 'delete',
    label: 'Delete',
    ariaLabel: `Delete ${workflow.name}`,
    icon: GlobalIcons.delete,
    color: workflow.status === 0 ? 'error.main' : 'text.disabled',
    disabled: workflow.status !== 0,
    onClick: onDelete,
  };
  if (showPublish)
    actions.push({
      id: 'publish',
      label: workflow.version > 1 ? 'Review changes' : 'Publish',
      icon: 'mdi:publish',
      loading: publishing,
      onClick: onPublish,
    });
  if (canReopen && workflow.status === 2)
    actions.push({
      id: 'reopen',
      label: 'Re-Open',
      icon: 'mdi:archive-arrow-up-outline',
      onClick: onReopen,
    });
  if (canEdit && !(canCreateVersion && workflow.status === 1))
    actions.push({
      id: 'edit',
      label: 'Edit',
      ariaLabel: `Edit ${workflow.name}`,
      icon: GlobalIcons.edit,
      disabled: ![0, 3].includes(workflow.status),
      tooltip: [0, 3].includes(workflow.status)
        ? undefined
        : 'Only Draft and Validated Workflows Can Be Edited.',
      onClick: onEdit,
    });
  if (canDelete && !showPublish) actions.push(deleteAction);
  if (canDelete && showPublish) actions.push(deleteAction);
  if (canCreateVersion && [1, 2, 7].includes(workflow.status))
    actions.push({
      id: 'new-version',
      label: workflow.status === 1 ? 'Edit stages' : 'Create New Version',
      icon: 'mdi:file-plus-outline',
      loading: creatingVersion,
      onClick: onCreateVersion,
    });
  if (canArchive && [1, 7].includes(workflow.status))
    actions.push({
      id: 'archive',
      label: 'Archive',
      icon: 'mdi:archive-outline',
      color: 'warning.main',
      onClick: onArchive,
    });

  return (
    <AdaptiveThreeDotsActions
      placement="right-top"
      moreLabel="More actions"
      directActionLimit={directActionLimit}
      collapseOnOverflow={false}
      sx={{
        justifyContent: 'flex-start',
        gap: 1,
        '& .MuiIconButton-root': { width: { xs: 44, sm: 30 }, height: { xs: 44, sm: 30 } },
      }}
      actions={actions.map((action) => ({ ...action, disabled: busy || action.disabled }))}
    />
  );
}
