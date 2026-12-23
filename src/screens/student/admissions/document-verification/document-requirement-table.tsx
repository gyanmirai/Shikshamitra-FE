import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  DocumentStageKey,
  AdmissionDocumentRequirement,
  ApplicationDocumentVerification,
} from 'src/redux/student/admissions/admission-document-types';

import { useMemo } from 'react';
import { Label } from 'src/components/label';
import { fDateTime } from 'src/utils/format-time';
import { Stack, Typography } from '@mui/material';
import { useResponsive } from 'src/hooks/use-responsive';
import CustomizableTable from 'src/components/customizabaleTable';

import { ADMISSION_PAGE_SIZES } from '../admission-page-sizes';
import { DocumentTableActions } from './document-table-actions';
import { DocumentStatusLabel, documentStatusLabels } from './document-status';
import { getDocumentTableFile, getDocumentTableFormat } from './document-table-model';

import type { DocumentAction } from './document-action-model';
import type { useDocumentPermissions } from './use-document-permissions';

const noRequirements: AdmissionDocumentRequirement[] = [];

function physicalCopyStatus(requirement: AdmissionDocumentRequirement) {
  if (requirement.physicalReceipt) return 'Received';
  if (
    requirement.status === 'notRequired' ||
    requirement.conditionStatus === 'undetermined' ||
    requirement.canRecordPhysicalReceipt === undefined
  ) return '—';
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
}) {
  const compact = useResponsive('down', 'sm');
  const data = useMemo(
    () =>
      requirements.map((requirement) => {
        const format = getDocumentTableFormat(requirement, policy);
        return {
          id: requirement.code,
          name: requirement.name,
          format:
            format.actual || (requirement.collectionMode === 'original' ? format.fallback : '—'),
          status: documentStatusLabels[requirement.status],
          physicalCopy: physicalCopyStatus(requirement),
          blockers: requirement.blockers.map((blocker) => {
            const prefix = `${requirement.name}: `;
            if (!blocker.startsWith(prefix)) return blocker;
            const message = blocker.slice(prefix.length);
            return message.charAt(0).toUpperCase() + message.slice(1);
          }),
          requirement,
          file: getDocumentTableFile(requirement),
        };
      }),
    [requirements, policy]
  );
  const columns = useMemo<IColumn[]>(() => {
    const all: IColumn[] = [
      {
        id: 'name',
        label: 'Document Name',
        minWidth: 220,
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
            {compact && <DocumentStatusLabel status={row.requirement.status} />}
            {compact && row.physicalCopy !== '—' && (
              <Stack spacing={0.25}>
                <Typography variant="caption" color="text.secondary">Physical copy</Typography>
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
        render: (_, row) => (
          <PhysicalCopyStatus requirement={row.requirement} status={row.physicalCopy} />
        ),
      },
      {
        id: 'status',
        label: 'Status',
        minWidth: 110,
        filterType: 'enum',
        enumOptions: Object.values(documentStatusLabels).map((label) => ({ label, value: label })),
        isSort: true,
        sticky: true,
        stickyPosition: 'right',
        stickyOnMobile: false,
        render: (_, row) => <DocumentStatusLabel status={row.requirement.status} />,
      },
      {
        id: 'actions',
        label: 'Actions',
        isSort: false,
        isFilter: false,
        sticky: true,
        stickyPosition: 'right',
        minWidth: 168,
        width: 168,
        align: 'left',
        excludeFromExport: true,
        render: (_, row) => (
          <DocumentTableActions
            requirement={row.requirement}
            permissions={permissions}
            disabled={disabled}
            uploadRefreshing={row.requirement.code === refreshingUploadCode}
            readOnly={readOnly}
            allowWaivers={policy?.allowWaivers === true}
            onView={onView ? () => onView(row.requirement) : undefined}
            onAction={onAction ? (action) => onAction(action, row.requirement) : undefined}
            onRecordPhysicalReceipt={
              onRecordPhysicalReceipt ? () => onRecordPhysicalReceipt(row.requirement) : undefined
            }
          />
        ),
      },
    ];
    return compact ? all.filter((column) => column.id !== 'physicalCopy') : all;
  }, [
    permissions, onView, onAction, onRecordPhysicalReceipt, disabled, readOnly,
    policy?.allowWaivers, compact, refreshingUploadCode,
  ]);
  return (
    <CustomizableTable
      // A changed visible checklist must not retain an out-of-range page or stale criteria.
      key={requirements.map((item) => item.code).join('|')}
      tableId={`admission-document-requirements-${applicationId}-${stageInstanceId}`}
      tableTitle="Document Requirements"
      exportLabel="Export"
      columns={columns}
      data={data}
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      refreshIndicator="none"
      isPagination
      defaultRowsPerPage={25}
      rowsPerPageOptions={ADMISSION_PAGE_SIZES}
      isFilter
      searchFieldProps={{
        placeholder: 'Search Documents...',
        inputProps: { 'aria-label': 'Search Documents' },
      }}
      tableContainerProps={{
        'aria-label': 'Admission Document Requirements',
        sx: { minWidth: 0, height: 1 },
      }}
      wrapperProps={{ sx: { minWidth: 0, minHeight: 0, flex: 1 } }}
      noDataText="No Applicable Document Requirements."
    />
  );
}
