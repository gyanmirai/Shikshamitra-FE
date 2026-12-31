import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  DocumentStageKey,
  AdmissionDocumentRequirement,
  ApplicationDocumentVerification,
} from 'src/redux/student/admissions/admission-document-types';

import { useMemo } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { useResponsive } from 'src/hooks/use-responsive';
import { Stack, Button, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';

import { ADMISSION_PAGE_SIZES } from '../admission-page-sizes';
import { DocumentTableActions } from './document-table-actions';
import { getDocumentTableFile, getDocumentTableFormat } from './document-table-model';
import { DocumentStatusLabel, documentStatusLabels, enrollmentDocumentStatusLabels } from './document-status';

import type { DocumentAction } from './document-action-model';
import type { useDocumentPermissions } from './use-document-permissions';

const noRequirements: AdmissionDocumentRequirement[] = [];

function PhysicalOriginalStatus({ requirement }: { requirement: AdmissionDocumentRequirement }) {
  if (requirement.physicalOriginalCheckedAt) {
    return (
      <Stack spacing={0.25} alignItems="flex-start">
        <Label color="success">Approved</Label>
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {[
            requirement.physicalOriginalCheckedByName,
            fDateTime(requirement.physicalOriginalCheckedAt),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
      </Stack>
    );
  }
  return requirement.physicalOriginalRequired ? (
    <Label color="warning">Pending review</Label>
  ) : (
    <Label>Not applicable</Label>
  );
}

function physicalCopyStatus(requirement: AdmissionDocumentRequirement) {
  if (requirement.physicalReceipt) return 'Received';
  if (
    requirement.status === 'notRequired' ||
    requirement.conditionStatus === 'undetermined' ||
    requirement.canRecordPhysicalReceipt === undefined
  )
    return '—';
  return 'Not received';
}

function PhysicalCopyStatus({
  requirement,
  status,
}: {
  requirement: AdmissionDocumentRequirement;
  status: string;
}) {
  const receipt = requirement.physicalReceipt;
  if (status === '—') return <Typography variant="body2">{status}</Typography>;
  return (
    <Stack spacing={0.25} alignItems="flex-start">
      <Label color={receipt ? 'success' : 'default'}>{status}</Label>
      {receipt && (
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {[fDateTime(receipt.receivedAt), receipt.receivedByName].filter(Boolean).join(' · ')}
        </Typography>
      )}
    </Stack>
  );
}

function enrollmentDocumentBlocker(requirement: AdmissionDocumentRequirement, blocker: string) {
  const prefix = `${requirement.name}: `;
  if (!blocker.startsWith(prefix)) return blocker;
  const reason = blocker.slice(prefix.length);
  const latest = requirement.evidence.at(-1);
  if (reason === 'provide the required evidence.') {
    if (requirement.collectionMode === 'original') return 'Record the physical original.';
    if (requirement.collectionMode === 'either') return 'Upload a copy or record the physical original.';
    if (requirement.collectionMode === 'both') return 'Upload a copy and record the physical original.';
    return 'Upload the required document.';
  }
  if (reason === 'complete the evidence collection and obtain acceptance.') {
    if (requirement.collectionMode === 'both' && !latest?.originalSeen) return 'Record the physical original before approval.';
    if (requirement.collectionMode === 'both' && !latest?.fileName) return 'Upload a copy before approval.';
    return 'Awaiting document approval.';
  }
  if (reason === 'replace the rejected evidence and request review.') return 'Provide a replacement for review.';
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}

export function DocumentRequirementTable({
  applicationId,
  stageInstanceId,
  policy = null,
  requirements = noRequirements,
  permissions,
  onView,
  onAction,
  onRecordPhysicalReceipt,
  disabled = false,
  readOnly = false,
  isLoading = false,
  isRefreshing = false,
  refreshingUploadCode = null,
  enrollment,
}: DocumentStageKey & {
  policy?: ApplicationDocumentVerification['policy'];
  requirements?: AdmissionDocumentRequirement[];
  permissions: ReturnType<typeof useDocumentPermissions>;
  onView?: (requirement: AdmissionDocumentRequirement) => void;
  onAction?: (action: DocumentAction, requirement: AdmissionDocumentRequirement) => void;
  onRecordPhysicalReceipt?: (requirement: AdmissionDocumentRequirement) => void;
  disabled?: boolean;
  readOnly?: boolean;
  isLoading?: boolean;
  isRefreshing?: boolean;
  refreshingUploadCode?: string | null;
  enrollment?: {
    onCheckOriginal?: (requirement: AdmissionDocumentRequirement) => void;
    checkingOriginalCode?: string;
    checkOriginalDisabled?: boolean;
  };
}) {
  const compact = useResponsive('down', 'sm');
  const showPhysicalOriginal = Boolean(
    enrollment && requirements.some(
      (requirement) =>
        requirement.physicalOriginalRequired ||
        requirement.physicalOriginalCheckedAt ||
        requirement.canCheckPhysicalOriginal
    )
  );
  const data = useMemo(
    () =>
      requirements.map((requirement) => {
        const format = getDocumentTableFormat(requirement, policy);
        return {
          id: requirement.code,
          name: requirement.name,
          format:
            format.actual || (requirement.collectionMode === 'original' ? format.fallback : '—'),
          status: enrollment
            ? enrollmentDocumentStatusLabels[requirement.status]
            : documentStatusLabels[requirement.status],
          physicalCopy: physicalCopyStatus(requirement),
          blockers: requirement.blockers.map((blocker) => {
            if (enrollment) return enrollmentDocumentBlocker(requirement, blocker);
            const prefix = `${requirement.name}: `;
            if (!blocker.startsWith(prefix)) return blocker;
            const message = blocker.slice(prefix.length);
            return message.charAt(0).toUpperCase() + message.slice(1);
          }),
          requirement,
          file: getDocumentTableFile(requirement),
        };
      }),
    [requirements, policy, enrollment]
  );
  const columns = useMemo<IColumn[]>(() => {
    const checkOriginal = (requirement: AdmissionDocumentRequirement) =>
      enrollment?.onCheckOriginal &&
      permissions.original &&
      requirement.canCheckPhysicalOriginal ? (
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon="mdi:check" width={16} />}
          aria-label={`Mark original checked for ${requirement.name}`}
          loading={enrollment.checkingOriginalCode === requirement.code}
          disabled={enrollment.checkOriginalDisabled}
          onClick={() => enrollment.onCheckOriginal?.(requirement)}
          sx={{ alignSelf: 'flex-start', maxWidth: 1 }}
        >
          Mark checked
        </Button>
      ) : null;
    const all: IColumn[] = [
      {
        id: 'name',
        label: 'Document Name',
        minWidth: enrollment && compact ? 144 : 220,
        isSort: true,
        filterType: 'string',
        render: (_, row) => (
          <Stack spacing={0.25} alignItems="flex-start">
            <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere', maxWidth: 1 }}>
              {row.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 1 }}>
              {row.requirement.isRequired
                ? 'Required'
                : row.requirement.requirement === 'conditional'
                  ? 'Conditional'
                  : 'Optional'}
              {row.file ? ` · Copy version ${row.file.versionNumber}` : ''}
            </Typography>
            {compact && !enrollment && <DocumentStatusLabel status={row.requirement.status} />}
            {compact && enrollment && (
              <Stack spacing={0.75} sx={{ mt: 0.25 }} alignItems="flex-start">
                <DocumentStatusLabel status={row.requirement.status} enrollment />
                <Typography variant="caption" color="text.secondary">Format: {row.format}</Typography>
                <Typography variant="caption" color="text.secondary">Physical Copy</Typography>
                <PhysicalCopyStatus requirement={row.requirement} status={row.physicalCopy} />
                {showPhysicalOriginal && (
                  <>
                    <Typography variant="caption" color="text.secondary">Physical Original</Typography>
                    <PhysicalOriginalStatus requirement={row.requirement} />
                    {checkOriginal(row.requirement)}
                  </>
                )}
              </Stack>
            )}
            {compact && !enrollment && row.physicalCopy !== '—' && (
              <Stack spacing={0.25}>
                <Typography variant="caption" color="text.secondary">
                  Physical copy
                </Typography>
                <PhysicalCopyStatus requirement={row.requirement} status={row.physicalCopy} />
              </Stack>
            )}
            {row.blockers.map((blocker: string) => (
              <Typography
                key={blocker}
                variant="caption"
                color="text.secondary"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {blocker}
              </Typography>
            ))}
          </Stack>
        ),
      },
      {
        id: 'format',
        label: 'Format',
        minWidth: 90,
        filterType: 'string',
        render: (_, row) => <Typography variant="body2">{row.format}</Typography>,
      },
      {
        id: 'physicalCopy',
        label: 'Physical Copy',
        minWidth: 140,
        isSort: false,
        isFilter: false,
        render: (_, row) => <PhysicalCopyStatus requirement={row.requirement} status={row.physicalCopy} />,
      },
      ...(showPhysicalOriginal ? [{
        id: 'physicalOriginal',
        label: 'Physical Original',
        minWidth: 140,
        isSort: false,
        isFilter: false,
        render: (_, row) => <PhysicalOriginalStatus requirement={row.requirement} />,
      } satisfies IColumn] : []),
      {
        id: 'status',
        label: 'Status',
        minWidth: 110,
        filterType: 'enum',
        enumOptions: enrollment
          ? [...new Set(Object.values(enrollmentDocumentStatusLabels))].map((label) => ({ value: label, label }))
          : Object.values(documentStatusLabels).map((label) => ({ label, value: label })),
        isSort: true,
        sticky: true,
        stickyPosition: 'right',
        stickyOnMobile: false,
        render: (_, row) =>
          <DocumentStatusLabel status={row.requirement.status} enrollment={Boolean(enrollment)} />,
      },
      {
        id: 'actions',
        label: 'Actions',
        isSort: false,
        isFilter: false,
        sticky: true,
        stickyPosition: 'right',
        minWidth: enrollment && compact ? 140 : 168,
        width: enrollment && compact ? 140 : 168,
        ...(enrollment && compact ? { cellSx: { px: 0.5 }, headerSx: { px: 0.5 } } : {}),
        align: 'left',
        excludeFromExport: true,
        render: (_, row) => (
          <Stack spacing={0.5} alignItems="flex-start">
            {!compact && checkOriginal(row.requirement)}
            <DocumentTableActions
              requirement={row.requirement}
              permissions={permissions}
              disabled={disabled || enrollment?.checkOriginalDisabled}
              uploadRefreshing={row.requirement.code === refreshingUploadCode}
              readOnly={readOnly}
              allowWaivers={!enrollment && policy?.allowWaivers === true}
              onView={onView ? () => onView(row.requirement) : undefined}
              onAction={onAction ? (action) => onAction(action, row.requirement) : undefined}
              onRecordPhysicalReceipt={
                onRecordPhysicalReceipt ? () => onRecordPhysicalReceipt(row.requirement) : undefined
              }
            />
          </Stack>
        ),
      },
    ];
    if (enrollment && compact) return all.filter((column) => ['name', 'actions'].includes(column.id));
    return compact ? all.filter((column) => column.id !== 'physicalCopy') : all;
  }, [
    permissions,
    onView,
    onAction,
    onRecordPhysicalReceipt,
    disabled,
    readOnly,
    policy?.allowWaivers,
    compact,
    refreshingUploadCode,
    enrollment,
    showPhysicalOriginal,
  ]);
  return (
    <CustomizableTable
      // A changed visible checklist must not retain an out-of-range page or stale criteria.
      key={requirements.map((item) => item.code).join('|')}
      tableId={`${enrollment ? 'student-setup-documents' : 'admission-document-requirements'}-${applicationId}-${stageInstanceId}`}
      tableTitle={enrollment ? 'Admission documents' : 'Document Requirements'}
      exportLabel="Export"
      columns={columns}
      data={data}
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      refreshIndicator={enrollment ? 'circular' : 'none'}
      isPagination
      showToolbar
      isShowedDense
      isSearch
      defaultRowsPerPage={25}
      rowsPerPageOptions={ADMISSION_PAGE_SIZES}
      isFilter
      searchFieldProps={{
        placeholder: 'Search Documents...',
        inputProps: { 'aria-label': 'Search Documents' },
      }}
      tableContainerProps={{
        'aria-label': enrollment ? 'Admission documents' : 'Admission Document Requirements',
        sx: { minWidth: 0, ...(enrollment ? {} : { height: 1 }) },
      }}
      wrapperProps={{ sx: { minWidth: 0, minHeight: 0, flex: 1 } }}
      noDataText="No Applicable Document Requirements."
    />
  );
}
