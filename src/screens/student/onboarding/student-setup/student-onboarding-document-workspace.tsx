'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type { DocumentAction } from 'src/screens/student/admissions/document-verification/document-action-model';
import type { useDocumentPermissions } from 'src/screens/student/admissions/document-verification/use-document-permissions';
import type {
  AdmissionDocumentRequirement,
  ApplicationDocumentVerification,
} from 'src/redux/student/admissions/admission-document-types';

import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useResponsive } from 'src/hooks/use-responsive';
import { shikshaMitraToast } from 'src/components/toast';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { Stack, Button, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { getDocumentTableFile } from 'src/screens/student/admissions/document-verification/document-table-model';
import { useDownloadAdmissionDocumentMutation } from 'src/redux/student/admissions/admission-document-download-api';
import { DocumentEvidenceHistory } from 'src/screens/student/admissions/document-verification/document-evidence-history';
import {
  DocumentStatusLabel,
  documentStatusLabels,
} from 'src/screens/student/admissions/document-verification/document-status';

import { getOnboardingErrorMessage } from './student-onboarding-messages';
import { StudentOnboardingDocumentPreview } from './student-onboarding-document-preview';

type Permissions = ReturnType<typeof useDocumentPermissions>;
type WriteAction = Exclude<DocumentAction, 'waive'>;
function writeActions(
  requirement: AdmissionDocumentRequirement,
  permissions: Permissions,
  readOnly: boolean
): WriteAction[] {
  if (readOnly) return [];
  const actions: WriteAction[] = [];
  if (requirement.canUpload && permissions.upload) actions.push('upload');
  if (requirement.canRecordOriginal && permissions.original) actions.push('original');
  if ((requirement.canAccept ?? requirement.canReview) && permissions.review)
    actions.push('accept');
  if (requirement.canReview && permissions.review) actions.push('reject');
  return actions;
}

function getPreviewReviewActions(
  requirement: AdmissionDocumentRequirement,
  permissions: Permissions,
  readOnly: boolean
) {
  const file = getDocumentTableFile(requirement);
  if (
    !permissions.view ||
    !permissions.download ||
    !file?.canDownload ||
    file.status !== 'pendingReview' ||
    requirement.evidence.at(-1)?.id !== file.id
  ) return [];

  return writeActions(requirement, permissions, readOnly).filter(
    (action) => action === 'accept' || action === 'reject'
  );
}

const actionIcons: Record<WriteAction, string> = {
  upload: 'mdi:upload',
  original: 'mdi:file-check-outline',
  accept: 'mdi:check',
  reject: 'mdi:undo-variant',
};
const actionLabels: Record<WriteAction, string> = {
  upload: 'Upload document',
  original: 'Record physical original',
  accept: 'Accept document',
  reject: 'Request replacement',
};

function getOnlineCopyStatus(requirement: AdmissionDocumentRequirement) {
  if (requirement.status === 'notRequired') return 'notRequired';
  return getDocumentTableFile(requirement)?.status ??
    (requirement.status === 'waived' ? 'waived' : 'missing');
}

function OnlineCopyStatus({ requirement }: { requirement: AdmissionDocumentRequirement }) {
  if (requirement.collectionMode === 'original' && !getDocumentTableFile(requirement)) {
    return <Label>Not required</Label>;
  }
  return <DocumentStatusLabel status={getOnlineCopyStatus(requirement)} />;
}

function PhysicalOriginalStatus({ requirement }: { requirement: AdmissionDocumentRequirement }) {
  if (requirement.physicalOriginalCheckedAt) {
    const when = fDateTime(requirement.physicalOriginalCheckedAt, formatStr.split.dateTime);
    return (
      <Stack alignItems="flex-start" spacing={0.25}>
        <Label color="success">Checked</Label>
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'normal' }}>
          {[requirement.physicalOriginalCheckedByName, when].filter(Boolean).join(' · ')}
        </Typography>
      </Stack>
    );
  }
  return requirement.physicalOriginalRequired ? <Label color="warning">Pending check</Label> : (
    <Label>Not required</Label>
  );
}

function DocumentWorkspaceActions({
  requirement,
  permissions,
  disabled,
  readOnly,
  onAction,
  onView,
  onHistory,
}: {
  requirement: AdmissionDocumentRequirement;
  permissions: Permissions;
  disabled: boolean;
  readOnly: boolean;
  onAction: (action: DocumentAction, requirement: AdmissionDocumentRequirement) => void;
  onView: () => void;
  onHistory: () => void;
}) {
  const [download, { isLoading: downloading }] = useDownloadAdmissionDocumentMutation();
  const file = getDocumentTableFile(requirement);
  const allowed = !!file?.canDownload && permissions.view && permissions.download;
  const writes = writeActions(requirement, permissions, readOnly);
  const canOpenReview = getPreviewReviewActions(requirement, permissions, readOnly).length > 0;
  const downloadFile = async () => {
    if (!allowed || !file?.fileName || downloading) return;
    try {
      await download({ evidenceId: file.id, fileName: file.fileName }).unwrap();
    } catch (failure) {
      shikshaMitraToast.error({
        message: getOnboardingErrorMessage(
          failure,
          'The document could not be downloaded. Try again.'
        ),
      });
    }
  };
  const actions: AdaptiveThreeDotsAction[] = [];
  if (allowed) {
    actions.push(
      {
        id: 'view',
        icon: 'mdi:eye-outline',
        label: `View ${requirement.name}`,
        tooltip: `View ${requirement.name}`,
        onClick: onView,
      },
      {
        id: 'download',
        icon: 'mdi:download',
        label: `Download ${requirement.name}`,
        tooltip: `Download ${requirement.name}`,
        loading: downloading,
        onClick: downloadFile,
      }
    );
  }
  if (writes.includes('upload')) {
    actions.push({
      id: 'upload',
      icon: actionIcons.upload,
      label: actionLabels.upload,
      disabled,
      tooltip: disabled ? 'Wait for the current operation to finish.' : undefined,
      onClick: () => onAction('upload', requirement),
    });
  }
  if (permissions.view && requirement.evidence.length > 0) {
    actions.push({
      id: 'history',
      icon: 'mdi:history',
      label: 'Document History',
      tooltip: 'Document History',
      onClick: onHistory,
    });
  }
  actions.push(
    ...writes
      .filter((action) => action !== 'upload')
      .map((action) => ({
        id: action,
        icon: actionIcons[action],
        label: actionLabels[action],
        disabled,
        tooltip: disabled ? 'Wait for the current operation to finish.' : undefined,
        onClick: () => onAction(action, requirement),
      }))
  );
  const moreActions = (
    <AdaptiveThreeDotsActions
      directActionLimit={canOpenReview ? 0 : 3}
      mobileDirectActionLimit={canOpenReview ? 0 : 3}
      collapseOnOverflow={false}
      actions={actions}
      moreLabel={`More actions for ${requirement.name}`}
      sx={{ justifyContent: 'flex-start', gap: 0.5 }}
    />
  );
  if (!canOpenReview) return moreActions;

  return (
    <Stack direction="row" spacing={0.5} alignItems="center">
      <Button
        size="small"
        variant="contained"
        color="inherit"
        aria-label={`Review ${requirement.name}`}
        disabled={disabled}
        onClick={onView}
      >
        Review
      </Button>
      {moreActions}
    </Stack>
  );
}

export function StudentOnboardingDocumentWorkspace({
  summary,
  permissions,
  disabled,
  readOnly,
  onAction,
  onCheckOriginal,
  checkingOriginalCode,
  checkOriginalDisabled = false,
}: {
  summary: ApplicationDocumentVerification;
  permissions: Permissions;
  disabled: boolean;
  readOnly: boolean;
  onAction: (action: DocumentAction, requirement: AdmissionDocumentRequirement) => void;
  onCheckOriginal?: (requirement: AdmissionDocumentRequirement) => void;
  checkingOriginalCode?: string;
  checkOriginalDisabled?: boolean;
}) {
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const compact = useResponsive('down', 'sm');
  const [historyCode, setHistoryCode] = useState<string | null>(null);
  const showNotApplicable = useBoolean();
  const visible = useMemo(
    () =>
      summary.requirements.filter(
        (item) => item.status !== 'notRequired' || showNotApplicable.value
      ),
    [summary.requirements, showNotApplicable.value]
  );
  const notApplicable = summary.requirements.filter((item) => item.status === 'notRequired').length;
  const closePreview = () => {
    setPreviewCode(null);
  };
  const selected = visible.find((item) => item.code === previewCode);
  const file = selected && getDocumentTableFile(selected);
  const showPreview = selected && file?.canDownload && permissions.view && permissions.download;
  const reviewActions = selected ? getPreviewReviewActions(selected, permissions, readOnly) : [];
  const history = visible.find((item) => item.code === historyCode);
  const originals = summary.requirements.filter((item) => item.physicalOriginalRequired);
  const originalsChecked = originals.filter((item) => item.physicalOriginalCheckedAt).length;
  const locked =
    readOnly ||
    !summary.requirements.some((item) => writeActions(item, permissions, false).length > 0);
  const visibleRowBlockers = new Set(visible.flatMap((item) => item.blockers));
  const blockers = summary.blockers.filter(
    (blocker) =>
      !visibleRowBlockers.has(blocker) &&
      !(locked && !summary.isActive && blocker === 'This document verification stage is read-only.')
  );
  const rows = useMemo(
    () =>
      visible.map((requirement) => ({
        id: requirement.code,
        name: requirement.name,
        status: getOnlineCopyStatus(requirement),
        requirement,
      })),
    [visible]
  );
  const columns = useMemo<IColumn[]>(() => {
    const checkAction = (requirement: AdmissionDocumentRequirement) => {
      if (!onCheckOriginal || !permissions.original || !requirement.canCheckPhysicalOriginal)
        return null;
      return (
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon="mdi:check" width={16} />}
          aria-label={`Mark original checked for ${requirement.name}`}
          loading={checkingOriginalCode === requirement.code}
          disabled={checkOriginalDisabled}
          onClick={() => onCheckOriginal(requirement)}
          sx={{ alignSelf: 'flex-start', maxWidth: 1, whiteSpace: 'normal' }}
        >
          Mark original checked
        </Button>
      );
    };
    const all: IColumn[] = [
      {
        id: 'name',
        label: 'Document',
        filterType: 'string',
        minWidth: compact ? 144 : 180,
        render: (_, row) => (
          <Stack spacing={0.25}>
            <Typography component="span" variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
              {row.name}
            </Typography>
            {compact && (
              <Stack spacing={0.75} sx={{ mt: 0.25 }} alignItems="flex-start">
                <Typography variant="caption" color="text.secondary">Online Copy</Typography>
                <OnlineCopyStatus requirement={row.requirement} />
                <Typography variant="caption" color="text.secondary">Physical Original</Typography>
                <PhysicalOriginalStatus requirement={row.requirement} />
                {checkAction(row.requirement)}
              </Stack>
            )}
            {row.requirement.blockers.map((blocker: string) => (
              <Typography key={blocker} variant="caption" color="text.secondary">
                {blocker}
              </Typography>
            ))}
          </Stack>
        ),
      },
      {
        id: 'status',
        label: 'Online Copy',
        filterType: 'enum',
        enumOptions: Object.entries(documentStatusLabels).map(([value, label]) => ({
          value,
          label,
        })),
        minWidth: 120,
        render: (_, row) => <OnlineCopyStatus requirement={row.requirement} />,
      },
      {
        id: 'physicalOriginal',
        label: 'Physical Original',
        minWidth: 130,
        isSort: false,
        isFilter: false,
        render: (_, row) => <PhysicalOriginalStatus requirement={row.requirement} />,
      },
      {
        id: 'actions',
        label: 'Actions',
        isSort: false,
        isFilter: false,
        excludeFromExport: true,
        sticky: true,
        stickyPosition: 'right',
        width: compact ? 140 : 176,
        minWidth: compact ? 140 : 176,
        cellSx: { px: 0.5 },
        headerSx: { px: 0.5 },
        align: 'left',
        render: (_, row) => (
          <Stack spacing={0.5} alignItems="flex-start">
            {!compact && checkAction(row.requirement)}
            <DocumentWorkspaceActions
              requirement={row.requirement}
              permissions={permissions}
              disabled={disabled || checkOriginalDisabled}
              readOnly={readOnly}
              onAction={onAction}
              onView={() => setPreviewCode(row.requirement.code)}
              onHistory={() => setHistoryCode(row.requirement.code)}
            />
          </Stack>
        ),
      },
    ];
    return all.filter((column) => !compact || ['name', 'actions'].includes(column.id));
  }, [permissions, disabled, readOnly, onAction, compact, onCheckOriginal, checkingOriginalCode, checkOriginalDisabled]);
  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      {originals.length > 0 && (
        <Stack direction="row" justifyContent="flex-end" gap={1} useFlexGap flexWrap="wrap">
          <Typography variant="caption" color="text.secondary">
            {originalsChecked} of {originals.length} originals checked
          </Typography>
        </Stack>
      )}
      {summary.policy?.requireIndependentReview && (
        <Typography variant="caption" color="text.secondary">
          A different authorized reviewer must check collected evidence.
        </Typography>
      )}
      {blockers.length > 0 && !readOnly && (
        <StudentFeedback notificationKey="STU-0990" presentation="persistent" severity="warning">
          {blockers.join(' ')}
        </StudentFeedback>
      )}
      <CustomizableTable
        tableId={`student-setup-documents-${summary.applicationId}-${summary.stageInstanceId}`}
        tableTitle="Admission documents"
        columns={columns}
        data={rows}
        showToolbar={false}
        isPagination={false}
        isShowedDense={false}
        isSearch={false}
        isFilter={false}
        wrapperProps={{ sx: { minWidth: 0 } }}
        tableContainerProps={{ 'aria-label': 'Admission documents', sx: { minWidth: 0 } }}
        noDataText="No document requirements for this admission."
      />
      {showPreview && (
        <StudentOnboardingDocumentPreview
          key={file.id}
          evidence={file}
          name={selected.name}
          onClose={closePreview}
          reviewActions={
            reviewActions.length > 0 &&
            reviewActions.map((action) => (
              <Button
                key={action}
                size="small"
                variant={action === 'accept' ? 'contained' : 'outlined'}
                color="inherit"
                startIcon={<Iconify icon={actionIcons[action]} width={16} />}
                disabled={disabled || checkOriginalDisabled}
                onClick={() => {
                  closePreview();
                  onAction(action, selected);
                }}
              >
                {actionLabels[action]}
              </Button>
            ))
          }
        />
      )}
      {notApplicable > 0 && (
        <Button
          size="small"
          sx={{ alignSelf: 'flex-start' }}
          aria-expanded={showNotApplicable.value}
          onClick={() => {
            setPreviewCode(null);
            setHistoryCode(null);
            showNotApplicable.onToggle();
          }}
        >
          {showNotApplicable.value ? 'Hide' : 'Show'} not applicable ({notApplicable})
        </Button>
      )}
      {history && permissions.view && (
        <CustomDialog
          open
          title={`${history.name} · Document History`}
          titleInfo="Review recorded evidence versions and decisions for this admission requirement. Download only the copies you are authorized to access."
          handleClose={() => setHistoryCode(null)}
          maxWidth="sm"
          hasForm={false}
          guardUnsavedChanges={false}
        >
          <DialogScrollContent>
            <FormSectionCard
              title="Document History"
              icon={GlobalIcons.history}
              descriptionTooltip="The latest version appears first. Previous uploads, original checks and review decisions remain in this history."
            >
              <Stack spacing={1.5}>
                <DocumentStatusLabel status={history.status} />
                {history.description && (
                  <Typography variant="body2">{history.description}</Typography>
                )}
                <DocumentEvidenceHistory
                  dateTimeFormat={formatStr.split.dateTime}
                  evidence={history.evidence}
                  allowDownload={permissions.download}
                />
              </Stack>
            </FormSectionCard>
          </DialogScrollContent>
          <DialogActions>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              onClick={() => setHistoryCode(null)}
            >
              Close
            </Button>
          </DialogActions>
        </CustomDialog>
      )}
    </Stack>
  );
}
