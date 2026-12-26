import type { DeletionReviewItem } from 'src/types/deletion-review';
import type { TransportSettingDeletionTarget } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { useRef, useEffect, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { DependencyDeletionDialog } from 'src/components/change-review/dependency-deletion-dialog';
import { useGetTransportSettingDeletionReviewQuery } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { settingErrorMessage } from './vehicle-settings-model';

type Props = {
  target: TransportSettingDeletionTarget;
  label: string;
  onDelete: (concurrencyStamp: string) => Promise<unknown>;
  onListRefresh: () => unknown;
  onClose: () => void;
};

const getStatus = (error: unknown) => (error as { status?: unknown } | undefined)?.status;

function getLoadError(error: unknown) {
  if (!error) return undefined;
  if (getStatus(error) === 401 || getStatus(error) === 403) {
    return { message: 'You do not have permission to delete this setting.', canRetry: false };
  }
  return { message: 'Unable to check whether this setting can be deleted.', canRetry: true };
}

function SettingsDeletionReview({ label, target, onDelete, onListRefresh, onClose }: Props) {
  const { currentData, error, isFetching, isLoading, refetch } =
    useGetTransportSettingDeletionReviewQuery(target, { refetchOnMountOrArgChange: true });
  const reviewMissing = getStatus(error) === 404;
  const reconciled = useRef(false);

  const notifyUnavailable = useCallback(() => {
    onListRefresh();
    shikshaMitraToast.warning({
      message: `This ${label.toLowerCase()} is no longer available. Refreshing the list.`,
    });
  }, [label, onListRefresh]);

  useEffect(() => {
    if (!reviewMissing || isFetching || reconciled.current) return;
    reconciled.current = true;
    notifyUnavailable();
    onClose();
  }, [isFetching, notifyUnavailable, onClose, reviewMissing]);

  const removeSetting = async (item: DeletionReviewItem) => {
    if (item.id !== target.id || item.kind !== target.kind) {
      throw new Error('This setting does not support deletion.');
    }
    try {
      await onDelete(item.concurrencyStamp);
    } catch (failure) {
      if (getStatus(failure) === 404) {
        notifyUnavailable();
        return;
      }
      throw new Error(
        settingErrorMessage(failure, `Could not delete this ${label.toLowerCase()}. Try again.`)
      );
    }
    shikshaMitraToast.success({ message: `${label} deleted.` });
  };

  if (reviewMissing) return null;

  return (
    <DependencyDeletionDialog
      reviewLabel={label}
      review={currentData}
      isLoading={isLoading || isFetching}
      loadError={getLoadError(error)}
      contextIcon="mdi:bus"
      onRefresh={() => refetch().unwrap()}
      onDelete={removeSetting}
      onClose={onClose}
    />
  );
}

export default function SettingDeleteDialog({ target, ...props }: Props) {
  return (
    <SettingsDeletionReview
      key={`${target.kind}-${target.id}-${target.academicYearId}`}
      target={target}
      {...props}
    />
  );
}
