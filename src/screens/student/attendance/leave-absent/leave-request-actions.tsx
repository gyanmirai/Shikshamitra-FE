import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';

import { GlobalIcons } from 'src/utils/icons';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

type LeaveRequestActionsProps = {
  studentName: string;
  onView: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onEdit?: () => void;
  editDisabled?: boolean;
};

export function LeaveRequestActions({
  studentName,
  onView,
  onApprove,
  onReject,
  onEdit,
  editDisabled = false,
}: LeaveRequestActionsProps) {
  const actions: AdaptiveThreeDotsAction[] = [
    {
      id: 'view',
      label: 'View',
      ariaLabel: `View leave details for ${studentName}`,
      icon: GlobalIcons.eye,
      onClick: onView,
    },
  ];
  if (onApprove) {
    actions.push({
      id: 'approve',
      label: `Approve leave request for ${studentName}`,
      icon: GlobalIcons.tick,
      color: 'success.main',
      onClick: onApprove,
    });
  }
  if (onReject) {
    actions.push({
      id: 'reject',
      label: `Reject leave request for ${studentName}`,
      icon: GlobalIcons.reject,
      color: 'error.main',
      onClick: onReject,
    });
  }
  if (onEdit) {
    actions.push({
      id: 'edit',
      label: 'Edit request',
      ariaLabel: `Edit leave request for ${studentName}`,
      icon: GlobalIcons.edit,
      disabled: editDisabled,
      tooltip: editDisabled ? 'Select a medium to edit a leave request.' : undefined,
      onClick: onEdit,
    });
  }
  return (
    <AdaptiveThreeDotsActions
      sx={{ justifyContent: 'flex-start' }}
      moreLabel={`More actions for ${studentName}`}
      actions={actions}
    />
  );
}
