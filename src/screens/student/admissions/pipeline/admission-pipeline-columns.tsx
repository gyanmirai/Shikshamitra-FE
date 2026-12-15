import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdmissionPipelineItem } from 'src/redux/student/admissions/admission-pipeline-api';

import NextLink from 'next/link';
import { Label } from 'src/components/label';
import { Link, Checkbox } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';

import { formatAdmissionReference } from '../admission-reference';
import { PIPELINE_ACTIVE_STATUSES } from './admission-pipeline-state';
import { renderPipelineStep, renderPipelineFollowUps } from './admission-pipeline-row-content';
import { followPipelineLink, AdmissionPipelineRowActions } from './admission-pipeline-row-actions';
import {
  getAdmissionApplicationStatusColor,
  getAdmissionApplicationStatusLabel,
  ADMISSION_APPLICATION_STATUS_LABELS,
} from '../application-status';

export type PipelineRowSelection = {
  selectedIds: string[];
  eligibleIds: string[];
  disabled: boolean;
  onToggle: (row: AdmissionPipelineItem, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
};

export function buildAdmissionPipelineColumns(
  applicationUrl: (id: string) => string,
  onOpen?: (id: string) => void,
  selection?: PipelineRowSelection,
  onPrint?: (id: string) => void,
  onOpenHistory?: (id: string) => void
): IColumn[] {
  const actionWidth = onPrint && onOpenHistory ? 164 : onPrint || onOpenHistory ? 112 : 64;
  const columns: IColumn[] = [
    {
      id: 'applicantName',
      label: 'Student Name',
      rowHeader: true,
      sticky: true,
      stickyOnMobile: false,
      minWidth: 170,
      maxWidth: 240,
      isSort: true,
      render: (value, row) => {
        const name = String(value);
        const reference = formatAdmissionReference(row.applicationNumber);
        return (
          <CustomTooltip title={name} arrow>
            <Link
              component={NextLink}
              href={applicationUrl(row.id)}
              onClick={(event) => followPipelineLink(event, onOpen && (() => onOpen(row.id)))}
              aria-label={`Open ${name} (${reference})`}
              underline="hover"
              color="text.primary"
              variant="body2"
              noWrap
              sx={{ display: 'block', fontWeight: 600 }}
            >
              {name}
            </Link>
          </CustomTooltip>
        );
      },
    },
    {
      id: 'applicationNumber',
      label: 'Application',
      defaultHidden: true,
      isSort: true,
      minWidth: 140,
    },
    { id: 'inquiryNumber', label: 'Inquiry', defaultHidden: true, minWidth: 140 },
    {
      id: 'standardName',
      label: 'Class',
      minWidth: 90,
      maxWidth: 160,
      render: (_, row) => (
        <TableOverflowText variant="body2">
          {row.standardName || 'Class Unavailable'}
        </TableOverflowText>
      ),
    },
    {
      // Preserve stage-name sorting; the combined summary has no single header predicate.
      id: 'currentStageName',
      label: 'Current Step',
      minWidth: 220,
      maxWidth: 280,
      isSort: true,
      isFilter: false,
      render: (_, row) => renderPipelineStep(row as AdmissionPipelineItem),
    },
    {
      // Follow-up counts and purpose form a combined summary; no single-field filter.
      id: 'nextFollowUpAt',
      label: 'Follow-Ups',
      isFilter: false,
      minWidth: 210,
      maxWidth: 260,
      render: (_, row) => renderPipelineFollowUps(row as AdmissionPipelineItem),
    },
    {
      id: 'contactPhone',
      label: 'Phone',
      defaultHidden: true,
      minWidth: 140,
      render: (value) => value || '—',
    },
    {
      id: 'contactEmail',
      label: 'Email',
      defaultHidden: true,
      minWidth: 190,
      render: (value) => value || '—',
    },
    {
      id: 'status',
      label: 'Status',
      stickyOnMobile: false,
      minWidth: 140,
      width: 140,
      sticky: true,
      stickyPosition: 'right',
      headerSx: {
        // Keep the divider visible when the pinned header covers the previous column's edge.
        'th + &::before': {
          content: '""',
          position: 'absolute',
          top: '25%',
          left: -2,
          width: '2px',
          height: '50%',
          borderRadius: '2px',
          bgcolor: 'divider',
          pointerEvents: 'none',
        },
      },
      filterType: 'enum',
      isFilter: true,
      enumOptions: PIPELINE_ACTIVE_STATUSES.map((value) => ({
        value,
        label: ADMISSION_APPLICATION_STATUS_LABELS[value],
      })),
      render: (value) => (
        <Label color={getAdmissionApplicationStatusColor(value)}>
          {getAdmissionApplicationStatusLabel(value)}
        </Label>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: actionWidth,
      width: actionWidth,
      align: 'left',
      headerAlign: 'left',
      headerSx: { px: { xs: 1, sm: 2 } },
      cellSx: { px: { xs: 1, sm: 2 } },
      sticky: true,
      stickyPosition: 'right',
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      render: (_, row) => (
        <AdmissionPipelineRowActions
          row={row as AdmissionPipelineItem}
          applicationUrl={applicationUrl}
          onOpen={onOpen}
          onPrint={onPrint}
          onOpenHistory={onOpenHistory}
        />
      ),
    },
  ];
  if (selection) {
    const selectedCount = selection.eligibleIds.filter((id) =>
      selection.selectedIds.includes(id)
    ).length;
    columns.forEach((column) => {
      if (column.id === 'applicantName') {
        column.headerSx = { width: { xs: 140, sm: 170 }, minWidth: { xs: 140, sm: 170 } };
        column.cellSx = { width: { xs: 140, sm: 170 }, minWidth: { xs: 140, sm: 170 } };
        column.stickyOnMobile = false;
      }
      if (column.id === 'status') column.stickyOnMobile = false;
    });
    columns.unshift({
      id: 'pipeline-selection',
      label: '',
      width: 56,
      minWidth: 56,
      headerSx: { px: 1 },
      cellSx: { px: 1 },
      align: 'center',
      sticky: true,
      stickyOnMobile: false,
      stickyPosition: 'left',
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      renderColumn: () => (
        <Checkbox
          size="small"
          sx={{ width: 44, height: 44 }}
          checked={selectedCount > 0 && selectedCount === selection.eligibleIds.length}
          indeterminate={selectedCount > 0 && selectedCount < selection.eligibleIds.length}
          disabled={selection.disabled || !selection.eligibleIds.length}
          inputProps={{
            'aria-label': 'Select All Eligible Applications on This Page',
            'aria-checked':
              selectedCount > 0 && selectedCount < selection.eligibleIds.length
                ? 'mixed'
                : undefined,
          }}
          onChange={(_, checked) => selection.onToggleAll(checked)}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        />
      ),
      render: (_, row) => (
        <Checkbox
          size="small"
          sx={{ width: 44, height: 44 }}
          checked={selection.selectedIds.includes(row.id)}
          disabled={selection.disabled || !selection.eligibleIds.includes(row.id)}
          inputProps={{
            'aria-label': `Select ${row.applicantName || row.applicationNumber} For Counsellor Assignment`,
          }}
          onChange={(_event, checked) => selection.onToggle(row as AdmissionPipelineItem, checked)}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        />
      ),
    });
  }
  const scalar = new Set([
    'applicantName',
    'applicationNumber',
    'inquiryNumber',
    'standardName',
    'contactPhone',
    'contactEmail',
  ]);
  return columns.map((column): IColumn => ({
    isFilter: scalar.has(column.id),
    isSort: scalar.has(column.id),
    filterType: 'string' as const,
    filterOperators: ['contains', 'equals', 'startsWith', 'endsWith'],
    ...column,
    headerAlign: 'left',
  }));
}
