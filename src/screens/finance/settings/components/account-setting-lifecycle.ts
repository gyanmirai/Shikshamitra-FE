interface AccountSettingUsage {
  canDelete: boolean;
  isActive: boolean;
  isUsedInDownstream: boolean;
  deletionBlockedReason?: string | null;
}

export function accountDeletionBlocker(record: AccountSettingUsage | null) {
  if (!record || record.canDelete) return undefined;
  const instructions = [];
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
