import type { ScheduleListItem } from 'src/redux/communication/schoolScheduleApi';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import { GlobalIcons } from 'src/utils/icons';

export type ScheduleRowAction = 'edit' | 'cancel' | 'photos';

export type ScheduleActionItem = Pick<
  ScheduleListItem,
  'id' | 'title' | 'kind' | 'state' | 'canManage' | 'date' | 'recurring'
>;

export type ScheduleActionHandler = (
  item: ScheduleActionItem,
  action: ScheduleRowAction,
  occurrenceKey?: string
) => void;

export function canEditSchedule(item: ScheduleActionItem) {
  return item.canManage && (item.state === 'Draft' || item.state === 'Scheduled');
}

export function canUploadEventPhotos(item: ScheduleActionItem) {
  return (
    item.canManage && item.kind === 'Event' && item.state === 'Completed' && Boolean(item.date)
  );
}

export function scheduleActions(
  item: ScheduleActionItem,
  onRecordAction: ScheduleActionHandler,
  loadingPhotoId?: string,
  occurrenceKey?: string
) {
  const action = (id: ScheduleRowAction, label: string, icon: string): AdaptiveThreeDotsAction => ({
    id,
    label,
    ariaLabel: `${label} ${item.title}`,
    icon,
    disabled: Boolean(loadingPhotoId),
    loading: id === 'photos' && loadingPhotoId === item.id,
    onClick: () => onRecordAction(item, id, id === 'edit' ? undefined : occurrenceKey),
  });

  const actions: AdaptiveThreeDotsAction[] = [];
  if (canEditSchedule(item)) {
    actions.push(action('edit', 'Edit', GlobalIcons.edit), {
      ...action(
        'cancel',
        item.state === 'Draft' ? 'Delete draft' : 'Cancel schedule',
        GlobalIcons.delete
      ),
      color: 'error.main',
    });
  }
  if (canUploadEventPhotos(item)) {
    actions.push(action('photos', 'Upload event photos', GlobalIcons.image));
  }
  return actions;
}
