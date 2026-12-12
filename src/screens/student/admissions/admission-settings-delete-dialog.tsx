'use client';

import type { DeletionReviewItem } from 'src/types/deletion-review';
import type { AdmissionSettingsDeleteTarget } from 'src/redux/student/admissions/admission-settings-deletion-api';

import { useRef, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { DependencyDeletionDialog } from 'src/components/change-review/dependency-deletion-dialog';
import {
  invalidateAdmissionSettingLists,
  useDeleteAdmissionSettingMutation,
  useGetAdmissionSettingsDeletionReviewQuery,
} from 'src/redux/student/admissions/admission-settings-deletion-api';

export type { AdmissionSettingsDeleteTarget } from 'src/redux/student/admissions/admission-settings-deletion-api';

const labels = {
  cycle: { resource: 'Admission Period', review: 'Admission Period' },
  form: { resource: 'Admission Form', review: 'Form' },
  workflow: { resource: 'Admission Stage', review: 'Admission Stage' },
  offering: { resource: 'Admission Offering', review: 'Offering' },
  'public-link': { resource: 'Public Inquiry Link', review: 'Public Inquiry Link' },
  'assessment-slot': { resource: 'Assessment Slot', review: 'Assessment Slot' },
} satisfies Record<AdmissionSettingsDeleteTarget['kind'], { resource: string; review: string }>;

type DialogActions = { onClose: () => void; onDeleted?: () => void };

function isKnownKind(kind: string): kind is AdmissionSettingsDeleteTarget['kind'] {
  return Object.prototype.hasOwnProperty.call(labels, kind);
}

function getResourceLabel({ kind, label }: DeletionReviewItem) {
  return isKnownKind(kind) ? labels[kind].resource : label;
}

function getStatus(error: unknown) {
  return (error as { status?: unknown } | undefined)?.status;
}

function notifyUnavailable(kind: AdmissionSettingsDeleteTarget['kind']) {
  shikshaMitraToast.warning({
    message: `This ${labels[kind].resource.toLowerCase()} is no longer available. Refreshing the list.`,
  });
}

function getLoadError(error: unknown) {
  if (!error) return undefined;
  const status = getStatus(error);
  if (status === 401 || status === 403) {
    return { message: 'You do not have permission to delete this setting.', canRetry: false };
  }
  return { message: 'Unable to check whether this setting can be deleted.', canRetry: true };
}

function SettingsDeletionReview({
  target,
  onClose,
  onDeleted,
}: DialogActions & { target: AdmissionSettingsDeleteTarget }) {
  const { currentData, error, isFetching, isLoading, refetch } =
    useGetAdmissionSettingsDeletionReviewQuery(target, { refetchOnMountOrArgChange: true });
  const [remove] = useDeleteAdmissionSettingMutation();
  const dispatch = useDispatch();
  const { kind: targetKind } = target;
  const reviewMissing = getStatus(error) === 404;
  const reconciled = useRef(false);

  useEffect(() => {
    if (!reviewMissing || isFetching || reconciled.current) return;
    reconciled.current = true;
    dispatch(invalidateAdmissionSettingLists(targetKind));
    notifyUnavailable(targetKind);
    onClose();
  }, [dispatch, isFetching, onClose, reviewMissing, targetKind]);

  const removeSetting = async ({ id, kind, name, concurrencyStamp }: DeletionReviewItem) => {
    if (!isKnownKind(kind)) {
      throw new Error('This setting does not support deletion.');
    }
    try {
      await remove({ id, kind, concurrencyStamp }).unwrap();
    } catch (failure) {
      if (getStatus(failure) === 404) {
        dispatch(invalidateAdmissionSettingLists(kind));
        notifyUnavailable(kind);
        return;
      }
      throw new Error(parseApiProblemDetail(failure).detail || 'Unable to delete this setting.');
    }
    shikshaMitraToast.success({ message: `Deleted ${name}.` });
  };

  if (reviewMissing) return null;

  return (
    <DependencyDeletionDialog
      reviewLabel={labels[targetKind].review}
      review={currentData}
      isLoading={isLoading || isFetching}
      loadError={getLoadError(error)}
      getResourceLabel={getResourceLabel}
      contextIcon={GlobalIcons.calendar}
      closeOnBlocked={targetKind === 'form'}
      pendingConfirmationLabel={targetKind === 'form' ? labels.form.resource : undefined}
      confirmationContext={
        (targetKind === 'workflow' || targetKind === 'cycle') && currentData?.canDelete
          ? 'Offerings: 0 · Applications: 0'
          : undefined
      }
      onRefresh={refetch}
      onDelete={removeSetting}
      onClose={onClose}
      onDeleted={onDeleted}
    />
  );
}

export function AdmissionSettingsDeleteDialog({
  target,
  ...actions
}: DialogActions & { target: AdmissionSettingsDeleteTarget | null }) {
  if (!target) return null;

  return (
    <SettingsDeletionReview key={`${target.kind}-${target.id}`} target={target} {...actions} />
  );
}
