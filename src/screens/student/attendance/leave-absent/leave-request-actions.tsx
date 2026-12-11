import { GlobalIcons } from 'src/utils/icons';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

type LeaveRequestActionsProps = {
  studentName: string;
  onApprove: () => void;
  onReject: () => void;
  onEdit: () => void;
  editDisabled?: boolean;
};

export function LeaveRequestActions({
  studentName,
  onApprove,
  onReject,
  onEdit,
  editDisabled = false,
}: LeaveRequestActionsProps) {
  return (
    <AdaptiveThreeDotsActions
      sx={{ justifyContent: 'flex-start' }}
      moreLabel={`More actions for ${studentName}`}
      actions={[
        {
          id: 'approve',
          label: `Approve leave request for ${studentName}`,
          icon: GlobalIcons.tick,
          color: 'success.main',
          onClick: onApprove,
        },
        {
          id: 'reject',
          label: `Reject leave request for ${studentName}`,
          icon: GlobalIcons.reject,
          color: 'error.main',
          onClick: onReject,
        },
        {
          id: 'edit',
          label: 'Edit request',
          ariaLabel: `Edit leave request for ${studentName}`,
          icon: GlobalIcons.edit,
          disabled: editDisabled,
          tooltip: editDisabled ? 'Select a medium to edit a leave request.' : undefined,
          onClick: onEdit,
        },
      ]}
    />
  );
}
