interface AccountSettingUsage {
  canDelete: boolean;
  isActive: boolean;
  isDefault?: boolean;
  isUsedInDownstream: boolean;
  deletionBlockedReason?: string | null;
  deactivationBlockers?: string[];
}

const defaultBlocker = 'Set another active bank account as the default first.';

export function accountDeactivationBlocker(record: AccountSettingUsage | null) {
  const instructions = [];
  if (record?.isDefault) instructions.push(defaultBlocker);
  if (record?.deactivationBlockers?.length) {
    instructions.push('Resolve the open items or reassign the active references listed below.');
  }
  return instructions.join(' ') || undefined;
}

export function accountDeletionBlocker(record: AccountSettingUsage | null) {
  if (!record || record.canDelete) return undefined;
  const instructions = [];
  if (record.isDefault) instructions.push(defaultBlocker);
  if (record.isActive) instructions.push('Deactivate this record before deleting it.');
  if (record.isUsedInDownstream) {
    instructions.push(
      'Remove or reassign editable references before deleting this record. Saved financial history must be retained.'
    );
  }
  return (
    instructions.join(' ') ||
    record.deletionBlockedReason ||
    'Refresh the list to check whether this record can be deleted.'
  );
}
