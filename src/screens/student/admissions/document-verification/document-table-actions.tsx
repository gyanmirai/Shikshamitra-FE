import type { AdmissionDocumentRequirement } from 'src/redux/student/admissions/admission-document-types';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Button, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { useDocumentDownload } from './use-document-download';
import { getDocumentTableFile } from './document-table-model';
import { DocumentEvidenceHistory } from './document-evidence-history';
import {
  getDocumentReviewActions,
  documentReviewActionIcons,
  documentReviewActionLabels,
} from './document-review-model';

import type { DocumentAction } from './document-action-model';
import type { useDocumentPermissions } from './use-document-permissions';

export function DocumentTableActions({
  requirement,
  permissions,
  onView,
  onAction,
  onRecordPhysicalReceipt,
  disabled = false,
  uploadRefreshing = false,
  readOnly = false,
  allowWaivers = false,
}: {
  requirement: AdmissionDocumentRequirement;
  permissions: ReturnType<typeof useDocumentPermissions>;
  onView?: () => void;
  onAction?: (action: DocumentAction) => void;
  onRecordPhysicalReceipt?: () => void;
  disabled?: boolean;
  uploadRefreshing?: boolean;
  readOnly?: boolean;
  allowWaivers?: boolean;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const { downloading, run: download } = useDocumentDownload();
  const hasEvidence = requirement.evidence.length > 0;
  const file = getDocumentTableFile(requirement);
  const fileName = file?.fileName;
  const canReadHistory = permissions.view && (hasEvidence || Boolean(requirement.physicalReceipt));
  const canDownload = permissions.view && permissions.download && file?.canDownload;
  const canCollect = permissions.view && !readOnly;
  const canUpload = canCollect && requirement.canUpload && permissions.upload;
  const canRecordReceipt =
    canCollect &&
    permissions.original &&
    requirement.canRecordPhysicalReceipt === true &&
    !requirement.physicalReceipt &&
    Boolean(onRecordPhysicalReceipt);
  const uploadLabel = requirement.evidence.some((item) => item.fileName)
    ? 'Upload replacement'
    : 'Upload document';
  const collectionActions = canCollect
    ? getDocumentReviewActions(requirement, permissions, readOnly, allowWaivers).filter(
        (action) => action === 'original' || action === 'waive'
      )
    : [];
  return (
    <>
      <AdaptiveThreeDotsActions
        directActionLimit={3}
        placement="top-right"
        moreLabel={`More Actions For ${requirement.name}`}
        moreTooltip="More actions"
        sx={{ justifyContent: 'flex-start' }}
        actions={[
          {
            id: 'view',
            label: 'View document',
            ariaLabel: `View Document For ${requirement.name}`,
            icon: GlobalIcons.eye,
            disabled: !permissions.view || !onView,
            tooltip: !hasEvidence ? 'View document requirement' : undefined,
            onClick: onView,
          },
          ...(canUpload
            ? [
                {
                  id: 'upload',
                  label: uploadLabel,
                  ariaLabel: `${uploadLabel} for ${requirement.name}`,
                  icon: GlobalIcons.upload,
                  disabled: disabled || !onAction,
                  loading: uploadRefreshing,
                  tooltip: disabled ? 'Wait for the current update to finish.' : uploadLabel,
                  onClick: () => {
                    if (!disabled) onAction?.('upload');
                  },
                },
              ]
            : []),
          ...(canRecordReceipt
            ? [
                {
                  id: 'record-physical-copy',
                  label: 'Mark physical copy received',
                  icon: 'mdi:clipboard-check-outline',
                  disabled,
                  onClick: onRecordPhysicalReceipt,
                },
              ]
            : []),
          ...(canDownload && file && fileName
            ? [
                {
                  id: 'download',
                  label: 'Download',
                  ariaLabel: `Download ${requirement.name}`,
                  icon: 'mdi:download',
                  disabled,
                  loading: downloading,
                  closeOnSuccess: true as const,
                  onClick: () => download({ evidenceId: file.id, fileName }),
                },
              ]
            : []),
          ...(canReadHistory
            ? [
                {
                  id: 'history',
                  label: 'History',
                  ariaLabel: `History for ${requirement.name}`,
                  icon: 'mdi:history',
                  onClick: () => setHistoryOpen(true),
                },
              ]
            : []),
          ...collectionActions.map((action) => ({
            id: action,
            label: documentReviewActionLabels[action],
            icon: documentReviewActionIcons[action],
            disabled: disabled || !onAction,
            onClick: () => onAction?.(action),
          })),
        ]}
      />
      {historyOpen && canReadHistory && (
        <CustomDialog
          open
          title={`${requirement.name} · History`}
          titleInfo="Review uploaded versions, decisions and rejection reasons."
          titleInfoPlacement="right"
          handleClose={() => setHistoryOpen(false)}
          hasForm={false}
          guardUnsavedChanges={false}
          maxWidth="sm"
        >
          <DialogScrollContent>
            <DocumentEvidenceHistory
              evidence={requirement.evidence}
              physicalReceipt={requirement.physicalReceipt}
              allowDownload={permissions.download}
            />
          </DialogScrollContent>
          <DialogActions sx={{ px: 2, py: 1 }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setHistoryOpen(false)}
              startIcon={<Iconify icon="mdi:close" />}
            >
              Close
            </Button>
          </DialogActions>
        </CustomDialog>
      )}
    </>
  );
}
